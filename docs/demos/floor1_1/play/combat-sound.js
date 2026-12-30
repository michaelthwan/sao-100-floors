// 戰鬥的短音效。用共用合成器 shared/audio/synth 由下面的數字即場合成，不下載音檔。
// 載入後趁空閒逐一算好取樣，第一次拔劍前已備妥。跟隨「聲音」按鈕：未開聲音時不播放。沒有人聽過，只檢查過波形。AI 協作，human_reviewed: false。
import { renderEffect } from '../../../shared/audio/synth/synth.mjs';

const noise = (start, duration, from, to, gain, release, type = 'bandpass', q = .9, attack = .004) => ({ source:'noise', start, duration, frequency:{ from:1000, to:1000, curve:'linear' }, gain, envelope:{ attack, decay:duration * .6, sustain:.35, release }, filter:{ type, from, to, q } });
const tone = (start, duration, from, to, gain, release, waveform = 'sine') => ({ source:'oscillator', waveform, start, duration, frequency:{ from, to, curve:'exponential' }, gain, envelope:{ attack:.003, decay:duration * .7, sustain:.25, release }, filter:{ type:'lowpass', from:5000, to:1800, q:.7 } });
const effect = (id, duration, gain, layers) => ({ schemaVersion:1, id, title:id, original:true, duration, gain, layers });
// 揮劍分兩層：低的風聲和高的劍刃聲。命中分三層：清脆的一下、低的一撞、短的金屬餘音
const whoosh = (at, long, low, high, gain) => [noise(at, long, low, high, gain, .07, 'bandpass', 1.1, long * .42), noise(at + long * .35, long * .45, high * 1.3, high * 2.1, gain * .3, .05, 'bandpass', 2.2, long * .16)];
const impact = (deep, gain, ring) => [noise(0, .018, 5200, 2400, gain, .02, 'highpass', .7, .001), noise(.004, .07, 2400, 480, gain * .85, .06), tone(0, .1, deep * 2.4, deep, gain * 1.1, .08, 'triangle'), tone(.006, ring, 2100, 1750, .1, ring), tone(.006, ring * .8, 3170, 2900, .06, ring * .8)];
export const EFFECTS = {
  swing:effect('swing', .26, .5, whoosh(0, .15, 620, 2500, .8)), swing2:effect('swing2', .26, .5, whoosh(0, .15, 760, 2900, .8)), swing3:effect('swing3', .4, .55, whoosh(.05, .22, 480, 2500, .85)), swing4:effect('swing4', .44, .62, [...whoosh(.04, .24, 380, 2900, .9), noise(.05, .2, 160, 420, .5, .1, 'lowpass', .8, .08)]),
  slant:effect('slant', .52, .6, [...whoosh(.05, .25, 420, 3300, .9), tone(.08, .24, 480, 1320, .16, .12, 'triangle'), tone(.1, .22, 722, 1980, .08, .12)]),
  hit:effect('hit', .24, .62, impact(74, .72, .08)),
  heavy:effect('heavy', .44, .72, [...impact(48, .8, .16), noise(.01, .16, 520, 90, .6, .14, 'lowpass', .8), tone(.03, .16, 66, 38, .5, .12)]),
  kill:effect('kill', .85, .42, [tone(.05, .26, 1320, 2640, .2, .28), tone(.12, .28, 1980, 3520, .14, .3), tone(.2, .24, 2640, 4400, .08, .3), noise(.04, .3, 3200, 7200, .16, .25, 'highpass', .7, .05)]),
  hurt:effect('hurt', .36, .7, [tone(0, .18, 130, 44, 1, .12, 'triangle'), noise(0, .1, 1000, 220, .75, .1, 'lowpass'), noise(0, .02, 3000, 1500, .4, .03)]),
  perfect:effect('perfect', .6, .4, [tone(0, .2, 980, 1960, .2, .25), tone(.03, .26, 1470, 2940, .1, .26), noise(0, .3, 900, 300, .4, .2, 'lowpass', .8, .04)]),
  dodge:effect('dodge', .34, .42, [noise(0, .2, 340, 1500, .8, .1, 'bandpass', .8, .05), noise(.03, .16, 1800, 3600, .2, .08, 'bandpass', 1.4, .06)]),
};
export function createSounds(kit) {
  const raw = new Map(), made = new Map(), ids = Object.keys(EFFECTS), later = f => globalThis.requestIdleCallback ? requestIdleCallback(f, { timeout:4000 }) : setTimeout(f, 60);
  // 每次空閒只算一種，不會佔住一整幀
  function bake() { const id = ids.find(k => !raw.has(k)); if (!id) return; try { raw.set(id, renderEffect(EFFECTS[id])); } catch (error) { raw.set(id, null); console.warn('戰鬥音效未能合成', id, error); } later(bake); }
  Promise.resolve(kit.ready).then(() => setTimeout(() => later(bake), 1500));
  function buffer(id, ctx) {
    if (made.has(id)) return made.get(id); const r = raw.get(id); if (!r) return null;
    const b = ctx.createBuffer(1, r.samples.length, r.sampleRate); b.copyToChannel(r.samples, 0); made.set(id, b); return b;
  }
  return {
    made, raw,
    play(id) {
      const s = kit.areas.life?.sound; if (!s?.active || !s.graph || s.context.state !== 'running') return false; const b = buffer(id, s.context); if (!b) return false;
      const from = s.context.createBufferSource(), g = s.context.createGain(); from.buffer = b; from.playbackRate.value = .94 + Math.random() * .12; g.gain.value = .8;
      from.connect(g).connect(s.graph.out); from.start(); from.onended = () => g.disconnect(); return true;
    },
  };
}
