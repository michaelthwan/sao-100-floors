// 黑鐵宮的室內範圍。用多個方框沿內牆面拼成，外牆與院子不會算進室內。
// 尺寸與 palace-hall.js 的牆面一致；改動牆面時要同步修改。
import { archLine, side } from '../../shared/buildings/palace-tools.js';

const { sin, cos, abs, max, PI } = Math;
const LAP = .04;   // 相鄰方框的重疊，免得交界處有一線不算室內

export function palaceRooms(Z, FLOOR) {
  const lights = [{ x:0, y:9, z:Z - 50, color:'#ffb066', power:70, distance:20 }], rooms = [];
  const porch = { name:'黑鐵宮門廳', lights, hide:[] }, hall = { name:'黑鐵宮大殿', lights, hide:['parks'] };
  // 大廳和後龕望得出大門，門外有房屋和花園，只藏 parks。左右弧龕望不出去，三區都藏
  const wing = { ...hall, hide:['houses', 'parks', 'garden'] };
  const put = (kind, x, z, w, d, y0, y1, turn = 0) => rooms.push({ ...kind, x, z:Z + z, w, d, turn, y0, y1 });
  // 拱形斷面：直身一框，拱頂每段一框。yaw 是走道的方向，near 至 far 是離中心的距離
  const arch = (kind, yaw, near, far, r, spring, n) => {
    const mid = (near + far) / 2, line = archLine(r, spring, n).slice(1, n + 2);
    const slab = (w, y0, y1) => put(kind, mid * sin(yaw), mid * cos(yaw), w * 2, far - near + LAP, FLOOR + y0, FLOOR + y1, yaw);
    slab(r, 0, spring + LAP);
    for (let i = 1; i < line.length - 1; i++) slab(line[i][0], line[i - 1][1], line[i][1] + LAP);
  };
  // 正多邊形：n 為偶數，每對相向的面一框，合起來剛好填滿
  const round = (r, n, y0, y1) => { for (let i = 0; i < n / 2; i++) put(hall, 0, 0, side(r, n), r * 2, y0, y1, i * PI * 2 / n); };

  // 門廳和北拱
  arch(porch, PI, 31.5, 52.3, 10, 9.6, 7);
  arch(porch, PI, 30, 31.5, 9.35, 9.6, 9);
  // 八角大廳
  round(30, 8, FLOOR, 31.5);
  // 弧龕：每面牆一框，由牆面伸到龕心；牆後的直段另補一框
  const apse = (kind, yaw, away, ap, n, half) => {
    arch(kind, yaw, 30, 31.5, 10.5, 12.4, 9);
    const step = PI * 2 / n, w = side(ap, n), back = away - 31.5;
    const local = (x, z, wide, deep, y0, y1, turn) => put(kind, x * cos(yaw) + (away + z) * sin(yaw), -x * sin(yaw) + (away + z) * cos(yaw), wide, deep, y0, y1, yaw + turn);
    const fan = (r, faces, y0, y1, back) => {
      const s = PI * 2 / faces, wide = side(r, faces);
      for (let k = -Math.floor(faces / 4); k <= faces / 4; k++) {
        // 近側的角不可越過拱牆背面
        const a = k * s, from = max(0, (wide / 2 * sin(abs(a)) - back) / max(cos(a), 1e-6));
        if (from < r) local(sin(a) * (from + r) / 2, cos(a) * (from + r) / 2, wide, r - from, y0, y1, a);
      }
    };
    fan(ap, n, FLOOR, 28, back);
    // 直段：由拱牆背面到倒數第二道牆角
    const R = ap / cos(PI / n), edge = (half + .5) * step - step, deep = R * cos(edge);
    local(0, (deep - back) / 2, R * sin(edge) * 2, deep + back, FLOOR, 28, 0);
    const end = edge + step, rear = R * cos(end);
    local(0, (rear - back) / 2, R * sin(end) * 2, rear + back + LAP, FLOOR, 28, 0);
    // 半圓頂，逐層收窄。鼓座以上只算鼓座外側的部分
    const layer = t => 29.4 + ap * .8 * sin(t), reach = t => ap * cos(t) * .97 - .1;
    fan(reach(.15), 12, 28 - LAP, 31.5, back);
    fan(reach(.35), 12, 31.5 - LAP, layer(.35), away - 34); fan(reach(.7), 12, layer(.35) - LAP, layer(.7), away - 34); fan(reach(1.05), 12, layer(.7) - LAP, layer(1.05), away - 34);
  };
  apse(hall, 0, 34.8, 17.6, 20, 5); apse(wing, PI / 2, 32.5, 15.6, 18, 4); apse(wing, -PI / 2, 32.5, 15.6, 18, 4);
  // 簷口、鼓座和大圓頂
  round(29 * cos(PI / 16), 16, 31.5 - LAP, 33.2); round(31 * cos(PI / 16), 16, 33.2 - LAP, 41); round(29.8 * cos(PI / 16), 16, 41 - LAP, 42.3);
  let low = 42.3;
  for (const t of [.25, .45, .65, .85, 1.05, 1.25]) { const top = 42 + 25.6 * sin(t); round(31 * cos(t) * .98 * cos(PI / 16), 16, low - LAP, top); low = top; }
  return rooms;
}
