// 陰影重畫前的準備。各區在這時按陰影圖的範圍挑選投影體，平日的畫面不受影響。
// fn(planes)：planes 為陰影圖左右上下四個面，[法線 x, y, z, 常數]，世界座標。
export function onShadow(kit, fn) {
  const shadow = kit.sun?.shadow;
  if (!shadow) return;
  if (!shadow.jobs) {
    const own = shadow.updateMatrices;
    shadow.jobs = [];
    shadow.updateMatrices = function (light) {
      own.call(this, light);
      const planes = this.getFrustum().planes.slice(0, 4).map(p => [p.normal.x, p.normal.y, p.normal.z, p.constant]);
      for (const job of this.jobs) job(planes);
    };
  }
  shadow.jobs.push(fn);
}
// 球體是否有任何部分落在陰影圖內
export const lands = (planes, x, y, z, r) => { for (const p of planes) if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r) return false; return true; };
