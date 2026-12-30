// 野豬戰鬥時的姿勢，加在走路之上。beasts-fight.js 只交代狀態和被打中，動作的形狀和快慢都在這裡。
// 各量由 0 平滑變化：rear 仰身，low 低頭抬臀，paw 刨地的前後，pawUp 提蹄，rage 眼和背鬃的紅光，reel 踉蹌，side 被打的一側，
// flash 受擊閃白，burst 死亡時的發光（到 1 時換成光片）。最後三項交給 beasts-skin.js。
const { sin, max, min, exp, PI } = Math, soft = (dt, r) => 1 - exp(-dt * r);

export function createLook() {
  let flash = 0;
  const L = {
    rear:0, low:0, paw:0, pawUp:0, rage:0, reel:0, side:1, flash:0, burst:0, toss:0, hit:{ n:0, angle:0, power:0 },   // toss 為撞中人時上挑；hit 為第幾次被打、方向和輕重，供 boar-rig.js 用
    struck(side, angle = 0, power = .55) { flash = 1; L.side = side; L.hit.n++; L.hit.angle = angle; L.hit.power = power; }, stagger(k) { L.reel = max(L.reel, k); },
    wake() { flash = 0; L.rear = L.burst = L.flash = L.reel = L.toss = 0; },
    // 每幀，在走路和撞擊之後。F 為 combat-data.js 的 FOES 那一項，angry 為戰鬥中
    step(dt, foe, F, angry) {
      const s = foe.state, warn = s === 'warn', dash = s === 'charge';
      // 草會遮住腳，所以預警先仰身甩頭，再壓低身體
      const up = warn && foe.t < .36; L.rear += ((up ? 1 : 0) - L.rear) * soft(dt, up ? 14 : 18);
      L.low += ((warn ? up ? 0 : 1 : dash ? .75 : s === 'rest' ? .35 : 0) - L.low) * soft(dt, warn ? 13 : 9);
      L.rage += ((warn ? 1 : dash ? .85 : angry ? .06 : 0) - L.rage) * soft(dt, 10);
      // 刨地兩下：前蹄提起、向後拖
      const u = warn ? foe.t / F.warn * 2 % 1 : 0; L.paw = warn ? u < .4 ? u / .4 : 1 - (u - .4) / .6 * 2 : L.paw * (1 - soft(dt, 16)); L.pawUp = warn ? u < .55 ? sin(u / .55 * PI) : 0 : L.pawUp * (1 - soft(dt, 16));
      L.reel *= 1 - soft(dt, 6); L.toss *= 1 - soft(dt, 5); flash *= 1 - soft(dt, 17); L.flash = flash; L.burst = s === 'dead' ? min(1, max(0, foe.t - .10) / .32) : 0;
    },
  };
  return L;
}
// 換成身體的角度：a.act 由 beasts-troop.js 寫進網格。tip 前後傾，head 低頭，look 轉頭，roll 側傾，bob 升高，paw 為左前蹄
export function applyLook(a, L) {
  a.act.tip = L.low * .15 - L.reel * .2 - L.rear * .30; a.act.head = L.low * .5 - L.reel * .75 - L.rear * .42; a.act.look = L.reel * .35 * L.side;
  a.act.roll = L.reel * .24 * L.side; a.act.bob = (L.rear * .11 - L.low * .035) * a.size;
  a.act.pawZ = L.paw * .17; a.act.pawY = L.pawUp * .15;
}
