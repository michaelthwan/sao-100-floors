// 草原灰狼。原點在四腳之間，+Z 朝前。傾身、撲擊及抬爪都由本層的同一個時鐘驅動。
// AI 協作，human_reviewed: false。
import { mul, put, turn, limb, sub, len, smooth, clamp, mix, spring, pull } from './foe-rig.js?v=1';
const { sin, cos, atan2, PI, abs, min, max, exp, sqrt } = Math;
export const B = { hip:0, back:1, chest:2, neck:3, head:4, jaw:5, ear:6, tail:8, legs:[12, 16, 20, 24] };
export const BONES = 28;
const front = [[.160,.756,.416],[.168,.514,.277],[.157,.207,.355],[.157,.081,.386]];
const hind = [[.136,.767,-.394],[.170,.512,-.229],[.166,.294,-.508],[.156,.084,-.449]];
const other = leg => leg.map(([x,y,z]) => [-x,y,z]);
export const FEET = [front, other(front), hind, other(hind)].map(l => [l[3][0], l[3][2]]);
export const RAW = [[0,.78,-.39],[0,.79,-.03],[0,.81,.34],[0,.88,.52],[0,.99,.694],[0,.89,.822],
  [.110,1.094,.734],[-.110,1.094,.734],[0,.862,-.556],[0,.778,-.778],[0,.561,-.965],[0,.425,-1.17],
  ...front, ...other(front), ...hind, ...other(hind)];
// 距離場在雕完後把肩胛與腰提高，骨心也要做同樣的校正。
export const J = RAW.map(([x,y,z]) => [
  x,
  y + smooth(.09,.68,y) * (.13 + .048 * smooth(.04,.3,z)) * (1 - smooth(.31,.79,z)) - .026 * smooth(.41,.71,z) - .231 * smooth(-.54,-1.17,z),
  z + .085 * smooth(.46,.86,z) + .162 * smooth(-.54,-1.17,z),
]);

export function wolfBody(a) {
  const out = new Float32Array((BONES + 1) * 12), bone = [], foot = FEET.map(([x,z]) => [x,0,z]), air = [0,0,0,0];
  const S = Object.fromEntries('y z pitch twist roll arch neck look tilt muzzle jaw ears mane tail fore hind'.split(' ').map(n => [n, spring()]));
  const v = n => S[n].v, hit = { n:0, x:0, z:0 };
  let clock = a.seed, rush = 0, turnRate = 0, oldYaw = a.yaw, was = 'idle', fast = 0;
  a.top = 1.54;
  function step(dt) {
    const f = a.foe, s = f?.state ?? 'idle', L = f?.look, t = f?.t ?? 0, warn = s === 'warn', leap = s === 'charge', down = s === 'dead', fight = s !== 'idle' && s !== 'back';
    if (s !== was) {
      if (was === 'dead') for (const p of Object.values(S)) p.v = p.u = 0;
      if (leap) a.cue?.('kick', a.x, a.y, a.z, .8);
      if (s === 'rest') { a.cue?.('skid', a.x, a.y, a.z, .45); fast = rush; }
      was = s;
    }
    clock += dt; const speed = abs(a.speed), run = smooth(3,6,speed), move = smooth(.05,1.25,speed), phase = a.clock * 2 * PI;
    const sn = sin(a.yaw), cs = cos(a.yaw), delta = a.yaw - oldYaw;
    turnRate += (clamp(atan2(sin(delta),cos(delta)) / dt,-6,6) - turnRate) * (1 - exp(-dt * 10)); oldYaw = a.yaw;
    const breathe = sin(clock * (fight ? 4.8 : 2.5)), listen = sin(clock * 3.6) ** 30;
    if (L?.hit && L.hit.n !== hit.n) {
      const k = L.hit.power;
      hit.n = L.hit.n; hit.x = -sin(L.hit.angle); hit.z = -cos(L.hit.angle);
      S.roll.u -= hit.x*7*k; S.twist.u += hit.x*7*k; S.pitch.u += hit.z*5*k; S.z.u += hit.z*2*k;
      S.look.u += hit.x*16*k; S.tilt.u -= hit.x*11*k; S.neck.u -= 11*k; S.jaw.u += 12*k;
    }
    // 伏低潛行。慢速步態左右換重心，跑起來脊柱隨前後腿收放。
    const pace = sin(phase), sneak = (1 - run) * move, hunt = fight ? 1 : 0;
    let y = -.05*sneak - .046*run, z = 0, pitch = run*.08*cos(phase) + .04*sneak;
    let arch = -.15*run*sin(phase-.7), tilt = 0, roll = -.009*turnRate*speed + .04*sneak*pace;
    let look = a.look, neck = .10*move + .12*hunt + .84*max(0,a.head)*(1-hunt), muzzle = -.065*move - .07*hunt;
    let jaw = .06 + .13*move + .055*(breathe+1)*hunt, ears = .22*move + .25*hunt, mane = .03*hunt;
    let tail = .37*run + .35*hunt, fore = 0, hind = 0, stiffness = 14;
    if (s === 'notice') {
      neck = -.31; muzzle = .12; ears = -.36; jaw = .34; pitch = -.065; tail = .52;
    } else if (warn) {
      // 短嚎亮牙，接著壓低肩胛、耳貼向後、重心退到後腳。亮起的領毛仍高過草。
      const k = smooth(.16,.54,t/(f.span?.warn??f.stats.warn));
      y = .03 - .195*k; z = -.184*k; pitch = -.11 + .31*k;
      neck = -.48 + .61*k; muzzle = .21 - .46*k; jaw = .75 - .32*k + .21*smooth(.8,1,t/(f.span?.warn??f.stats.warn));
      ears = .87; mane = .97; arch = .075; tail = .56; stiffness = 23; look = .09*sin(t*17)*(1-k);
      tilt = .115*sin(t*15)*(1-k); roll = .044*sin(t*12);
    } else if (leap) {
      const u = clamp(t/(f.span?.charge??f.stats.charge)), rise = sin(PI*u);
      rush = 1; y = .205*rise - .09; pitch = -.34 + .56*u; z = .127; arch = -.081;
      neck = -.08 + .25*u; muzzle = -.18; look = 0; jaw = .99 - .95*smooth(.55,.88,u); tail = .74;
      fore = smooth(0,.20,u)*(1-smooth(.63,.97,u)); hind = smooth(.09,.36,u)*(1-smooth(.69,1,u));
      ears = .98; mane = .78*(1-u); stiffness = 39;
    } else if (s === 'rest') {
      const k = (1-smooth(.07,.38,t))*fast;
      pitch = .135*k; y = -.145*k; z = .055*k; ears = .44; jaw = .04 + .20*(1-k);
      muzzle = .14*k; neck = -.13*k+.16; look *= smooth(.05,.52,t); tilt = k*.24;
      stiffness = 24;
    } else if (s === 'stagger') {
      const k = 1-smooth(.21,.58,t);
      y = -.205*k; roll = -hit.x*.33*k; pitch = .153*k; z = -.101*k; ears = .87;
      look = hit.x*.51*k; tilt = -hit.x*.53*k; neck = -.45 + .89*smooth(.04,.22,t)*k; jaw = .6*k; tail = .02;
      stiffness = 19;
    } else if (down) {
      const k = smooth(.015,.30,t);
      y = -.59*k; roll = -.96*k*(abs(hit.x)>.15?Math.sign(hit.x):1); neck = -.40+.65*k; pitch = .16*k;
      look = -.25*k; jaw = .45; tail = .48*k; ears = 1; stiffness = 24;
    }
    if (!leap) rush = 0;
    const pose = { y,z,pitch,twist:sneak*.09*pace,roll,arch,neck,look,tilt,muzzle,jaw,ears,mane,tail,fore,hind };
    for (const key in pose) pull(S[key], pose[key], key === 'jaw' || key === 'fore' || key === 'hind' ? 41 : stiffness, key === 'tail' || key === 'mane' ? .63 : .81, dt);
    const base = turn(J[B.back], a.pitch+v('pitch'), v('twist'), a.roll+v('roll'));
    base[7] += v('y') + .008*breathe + a.bob*(leap||down?0:.82); base[11] += v('z');
    bone[0] = mul(base, turn(J[1], -v('arch'))); bone[1] = base; bone[2] = mul(base, turn(J[1], v('arch'), 0, 0, 1+.014*breathe));
    bone[3] = mul(bone[2], turn(J[3], v('neck')*.66, v('look')*.35, v('tilt')*.35));
    bone[4] = mul(bone[3], turn(J[4], v('neck')*.34+v('muzzle'), v('look')*.65, v('tilt')*.65));
    bone[5] = mul(bone[4], turn(J[5], max(0,v('jaw'))));
    for (let i = 6; i <= 7; i++) {
      const side = i===6 ? 1 : -1, e = v('ears') + (i===6?.21:-.08)*listen;
      bone[i] = mul(bone[4], turn(J[i], -.90*e, side*.31*e, -side*.58*e));
    }
    for (let i=8;i<=11;i++) {
      const swing = .102*sin(clock*2.45-(i-8)*.72)+.052*turnRate;
      bone[i] = mul(i===8?bone[0]:bone[i-1], turn(J[i], (.032*sin(clock*4-i)+v('tail')*(i===8?.7:.17)), swing, swing*.6));
    }
    for (let i=0;i<4;i++) {
      const p = a.feet[i], dx = (p.x-a.x)/a.size, dz = (p.z-a.z)/a.size;
      foot[i][0] = dx*cs-dz*sn; foot[i][1] = (p.y-a.y)/a.size; foot[i][2] = dx*sn+dz*cs;
      air[i] += ((p.down?0:sin(PI*p.s))-air[i])*(1-exp(-dt*33));
      leg(i, i<2 ? bone[2] : bone[0], [base[0],base[4],base[8]]);
    }
    for (let i=0;i<BONES;i++) out.set(bone[i], i*12);
    out.set([L?.flash??0,L?.burst??0,L?.rage??0,v('mane'),-.009*turnRate,-.016*S.y.u,-.004*speed,0,hit.x,hit.z,0,0],BONES*12);
    const top = max(put(bone[2],[0,1.41,.32])[1]+.11*v('mane'),put(bone[4],[0,1.29,.85])[1],put(bone[4],[0,1.01,1.23])[1])+.13;
    a.top += (top-a.top)*(1-exp(-dt*(top>a.top?38:6)));
  }
  // 一隻腳：爪固定在地，前腿屈腕，後腿屈飛節。撲起時前腳向前伸、後腳向後蹬
  let worst = 1;
  function leg(i, trunk, side) {
    const n = B.legs[i], fore = i < 2, r0 = J[n], r1 = J[n+1], r2 = J[n+2], r3 = J[n+3], home = FEET[i], F = foot[i];
    const up = clamp(fore ? v('fore') : v('hind'),0,1);
    let x = F[0], y = F[1], z = F[2], fold = air[i];
    if (up > .01) { x = mix(x,home[0]*.86,up); y = mix(y,max(y,v('y')+(fore?.34:.20)),up); z = mix(z,home[1]+(fore?.36:-.30),up); fold = max(fold,up*(fore?.35:.55)); }
    let start = put(trunk,r0);
    const lean = home[1]-z, tip = clamp(max(0,lean-.06)*2.4+fold*(fore?.85:.6),0,1.25), ct = cos(tip), st = sin(tip);
    const hy = r3[1], hz = r3[2]-home[1]-.05, ankle = [x, y+hy*ct-hz*st, z+.05+hy*st+hz*ct];
    const a0 = atan2(start[2]-ankle[2],start[1]-ankle[1]), l3 = len(sub(r2,r3)), rest = atan2(r2[2]-r3[2],r2[1]-r3[1]), was0 = atan2(r0[2]-r3[2],r0[1]-r3[1]);
    const phi = rest+(a0-was0)*(fore?.85:.8)+fold*(fore?.95:-.45), wrist = [mix(ankle[0],start[0],.3), ankle[1]+cos(phi)*l3, ankle[2]+sin(phi)*l3];
    const l1 = len(sub(r1,r0)), l2 = len(sub(r2,r1)); let d = sub(wrist,start), D = len(d);
    const slide = D-(l1+l2)*.985;
    if (slide > 0) { const k = min(slide,fore?.10:.07)/D; start = start.map((e,j) => e+d[j]*k); d = sub(wrist,start); D = len(d); }
    const far = D-(l1+l2)*1.08;
    if (far > 0) { for (let j=0;j<3;j++) { const e = d[j]/D*far; wrist[j] -= e; ankle[j] -= e; } d = sub(wrist,start); D = len(d); }
    const k = max(1,D/((l1+l2)*.995)); if (k > worst) worst = k;
    const p = l1*k, q = l2*k, dir = d.map(e => e/D), h = clamp((p*p-q*q+D*D)/(2*D),-p,p), w = sqrt(max(0,p*p-h*h)), way = fore?-1:1;
    const nn = [-dir[0]*dir[2]*way,-dir[1]*dir[2]*way,(1-dir[2]*dir[2])*way], nl = len(nn), elbow = [0,1,2].map(j => start[j]+dir[j]*h+nn[j]/nl*w);
    bone[n] = limb(r0,r1,start,elbow,side); bone[n+1] = limb(r1,r2,elbow,wrist,side); bone[n+2] = limb(r2,r3,wrist,ankle,side);
    const m = turn(r3,tip); m[3] += ankle[0]-r3[0]; m[7] += ankle[1]-r3[1]; m[11] += ankle[2]-r3[2]; bone[n+3] = m;
  }
  step(1/60);
  return { step, out, bone, S, get reach() { const r = worst; worst = 1; return r; } };
}
