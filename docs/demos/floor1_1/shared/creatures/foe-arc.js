// 轉一整圈的刀路：由 start 到 end 秒，從方位 from 起轉。獨立成檔，因為招式表在 foe-mind.js 之前載入。AI 協作，human_reviewed: false。
const { PI, min, max } = Math;
export const around = (start, end, from, way = -1) => ({ start, end, from, to:from + way * 2 * PI, angle(t) { const k = max(0, min(1, (t - this.start) / (this.end - this.start))); return this.from + way * 2 * PI * k * k * (3 - 2 * k); } });
