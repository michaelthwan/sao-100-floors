// 鎮上的聲音。除腳步和音樂外，全部即場合成，不需下載。按下按鈕後才建立。
// levels 可由介面直接修改，數值 1 為預設音量。
const { sin, cos, PI, min, max, abs, hypot, pow, floor } = Math, TURN = PI * 2;
const AUDIO = new URL('../../../floor-001/audio/', import.meta.url).href;
// 攤位位置，鎮座標，與 street-props.js 的佈置相同
const NORTH = Array.from({ length:6 }, (_, i) => [1, -1].filter(s => [1, 4].includes((i + (s > 0 ? 0 : 3)) % 6)).map(s => [s * 6.7, i])).flat();
const SOUTH = [[8.9, [-236, -217.5, -190, -163, -153.6, -118]], [-8.9, [-225.5, -198.5, -182, -146, -126, -109]]].flatMap(([x, list]) => list.map(z => [x, z]));
const BELL = [0, 38, 0], BEAT = 2.8;
const smooth = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createSound(kit) {
  const { town } = kit, random = kit.randomizer(88), spread = (a, b) => a + (b - a) * random();
  const panel = (town.poolN + town.radius - 22) / 7, stalls = [...NORTH.map(([x, i]) => [x, -town.radius + 14 + (i + 1) * panel]), ...SOUTH];
  const levels = { master:1, music:1, town:1, nature:1, steps:1, bell:1 };
  let ctx, on = false, building, graph, tune, wait = 0;

  // ---- 離線合成。len 為循環長度，尾段與開頭交疊，循環時沒有接口。
  async function bake(len, fold, make, channels = 2) {
    const rate = 32000, off = new OfflineAudioContext(channels, Math.ceil((len + fold) * rate), rate);
    make(off, off.destination, len + fold);
    const raw = await off.startRendering();
    if (!fold) return raw;
    const n = floor(len * rate), f = floor(fold * rate), out = ctx.createBuffer(channels, n, rate);
    for (let c = 0; c < channels; c++) {
      const a = raw.getChannelData(c), b = out.getChannelData(c);
      b.set(a.subarray(0, n));
      for (let i = 0; i < f; i++) { const t = i / f * PI / 2; b[i] = a[i] * sin(t) + a[n + i] * cos(t); }
    }
    return out;
  }
  function noise(c, seconds) {
    const b = c.createBuffer(1, Math.ceil(seconds * c.sampleRate), c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = random() * 2 - 1;
    const s = c.createBufferSource(); s.buffer = b; return s;
  }
  const node = (c, type, set = {}) => { const n = c['create' + type](); for (const k in set) n[k]?.setValueAtTime ? n[k].value = set[k] : n[k] = set[k]; return n; };
  const chain = (...list) => { for (let i = 1; i < list.length; i++) list[i - 1].connect(list[i]); return list[0]; };

  const makers = {
    // 遠處人聲：多把聲線，各有音高、音節和共振峰，聽不出字句
    murmur:(c, out, len) => {
      const soft = node(c, 'BiquadFilter', { type:'lowpass', frequency:2100, Q:.3 }); soft.connect(out);
      const vowels = [[700, 1150], [450, 1850], [330, 2150], [520, 920], [380, 820], [600, 1500]];
      for (let v = 0; v < 15; v++) {
        const f0 = v % 2 ? spread(165, 235) : spread(95, 145), osc = node(c, 'Oscillator', { type:'sawtooth', frequency:f0 }), env = node(c, 'Gain', { gain:0 }), pan = node(c, 'StereoPanner', { pan:spread(-.8, .8) });
        const a = node(c, 'BiquadFilter', { type:'bandpass', Q:5 }), b = node(c, 'BiquadFilter', { type:'bandpass', Q:8 }), g2 = node(c, 'Gain', { gain:.45 }), near = pow(random(), 2) * .10 + .022;
        chain(osc, a, env); chain(osc, b, g2, env); chain(env, pan, soft);
        let t = spread(0, 2.5);
        while (t < len) {
          for (let k = 0, n = 4 + floor(random() * 12); k < n && t < len; k++) {
            const d = spread(.11, .24), [p, q] = vowels[floor(random() * 6)];
            a.frequency.setTargetAtTime(p, t, .025); b.frequency.setTargetAtTime(q, t, .025);
            osc.frequency.setTargetAtTime(f0 * (1.12 - .22 * k / n + spread(-.05, .05)), t, .05);
            env.gain.setTargetAtTime(near * spread(.5, 1), t, .02); env.gain.setTargetAtTime(near * .12, t + d * .6, .035);
            t += d;
          }
          env.gain.setTargetAtTime(0, t, .06);
          t += spread(.5, 3.2);
        }
        osc.start();
      }
    },
    birds:(c, out, len) => {
      const soft = node(c, 'BiquadFilter', { type:'lowpass', frequency:6500 }); soft.connect(out);
      for (let v = 0; v < 26; v++) {
        const pan = node(c, 'StereoPanner', { pan:spread(-.9, .9) }), env = node(c, 'Gain', { gain:0 }), osc = node(c, 'Oscillator', { type:'sine' }), far = spread(.012, .07), base = spread(2500, 4300), style = v % 3;
        chain(osc, env, pan, soft);
        let t = spread(.3, len - 3);
        const start = t;
        for (let k = 0, n = style === 1 ? 7 : 2 + floor(random() * 4); k < n; k++) {
          const d = style === 1 ? .055 : spread(.07, .16), f = base * spread(.88, 1.18);
          osc.frequency.setValueAtTime(f, t); osc.frequency.exponentialRampToValueAtTime(f * (style === 2 ? .72 : 1.28), t + d);
          env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(far, t + d * .3); env.gain.linearRampToValueAtTime(0, t + d);
          t += d + (style === 1 ? .035 : spread(.05, .2));
        }
        osc.start(start); osc.stop(t + .05);
      }
    },
    crickets:(c, out, len) => {
      for (let v = 0; v < 5; v++) {
        const osc = node(c, 'Oscillator', { type:'sine', frequency:spread(3900, 4700) }), env = node(c, 'Gain', { gain:0 }), pan = node(c, 'StereoPanner', { pan:v / 2 - 1 }), g = spread(.012, .035), gap = spread(.62, 1.05);
        chain(osc, env, pan, out);
        for (let t = spread(0, .8); t < len - .3; t += gap * spread(.94, 1.06)) for (let k = 0; k < 3; k++) {
          const s = t + k * .047;
          env.gain.setValueAtTime(0, s); env.gain.linearRampToValueAtTime(g, s + .012); env.gain.linearRampToValueAtTime(0, s + .036);
        }
        osc.start();
      }
    },
    wind:(c, out, len) => {
      for (const p of [-.6, .6]) {
        const f = node(c, 'BiquadFilter', { type:'bandpass', frequency:260, Q:.5 }), l = node(c, 'BiquadFilter', { type:'lowpass', frequency:520 }), g = node(c, 'Gain', { gain:.2 }), n = noise(c, len);
        chain(n, f, l, g, node(c, 'StereoPanner', { pan:p }), out);
        for (let t = 0; t < len; t += 2.3) { g.gain.setTargetAtTime(spread(.10, .34), t, 1.4); f.frequency.setTargetAtTime(spread(170, 420), t, 1.6); }
        n.start();
      }
    },
    water:(c, out, len) => {
      for (const [f, q, g, p] of [[620, .7, .05, -.4], [1500, .9, .028, .4], [3100, .8, .010, 0]]) {
        const n = noise(c, len), gain = node(c, 'Gain', { gain:g });
        chain(n, node(c, 'BiquadFilter', { type:'bandpass', frequency:f, Q:q }), gain, node(c, 'StereoPanner', { pan:p }), out);
        for (let t = 0; t < len; t += .7) gain.gain.setTargetAtTime(g * spread(.6, 1.3), t, .4);
        n.start();
      }
      for (let i = 0; i < len * 4; i++) {
        const t = spread(0, len - .2), f = spread(480, 1300), o = node(c, 'Oscillator', { frequency:f }), g = node(c, 'Gain', { gain:0 }), d = spread(.04, .09);
        chain(o, g, node(c, 'StereoPanner', { pan:spread(-.7, .7) }), out);
        o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.5, t + d);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(spread(.006, .03), t + .008); g.gain.linearRampToValueAtTime(0, t + d);
        o.start(t); o.stop(t + d + .01);
      }
    },
    flutter:(c, out, len) => {
      for (let v = 0; v < 9; v++) {
        const n = noise(c, len), g = node(c, 'Gain', { gain:0 }), t0 = spread(0, .5), rate = spread(8, 11);
        chain(n, node(c, 'BiquadFilter', { type:'bandpass', frequency:spread(500, 1300), Q:.8 }), g, node(c, 'StereoPanner', { pan:spread(-.5, .5) }), out);
        for (let k = 0; k < 15; k++) { const t = t0 + k / rate, a = .15 * (1 - k / 15); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + .018); g.gain.linearRampToValueAtTime(0, t + .075); }
        n.start();
      }
    },
    // 大鐘：嗡音、主音、小三度、五度、名義音和高次泛音，各自衰減。成對微差產生緩慢的拍音。
    bell:(c, out, len) => {
      const f0 = 208;
      for (const [ratio, level, decay] of [[.5, .30, 3.0], [1, .34, 1.9], [1.19, .30, 1.6], [1.5, .10, 1.0], [2, .34, 1.15], [2.52, .10, .6], [3.01, .14, .55], [4.16, .09, .34], [5.43, .055, .22], [6.8, .03, .14]]) for (const s of [-1, 1]) {
        const o = node(c, 'Oscillator', { frequency:f0 * ratio * (1 + s * .0011) }), g = node(c, 'Gain', { gain:0 });
        chain(o, g, out);
        g.gain.setValueAtTime(0, .005); g.gain.linearRampToValueAtTime(level * .22, .012 + .02 / ratio); g.gain.setTargetAtTime(0, .035, decay * .95);
        o.start();
      }
      const n = noise(c, .2), g = node(c, 'Gain', { gain:0 });
      chain(n, node(c, 'BiquadFilter', { type:'bandpass', frequency:1500, Q:.8 }), g, out);
      g.gain.setValueAtTime(0, .004); g.gain.linearRampToValueAtTime(.10, .008); g.gain.setTargetAtTime(0, .009, .018);
      n.start();
    },
  };

  async function setUp() {
    const out = node(ctx, 'Gain', { gain:0 }), limit = node(ctx, 'DynamicsCompressor', { threshold:-12, knee:10, ratio:8, attack:.004, release:.25 });
    const muffle = node(ctx, 'BiquadFilter', { type:'lowpass', frequency:18000, Q:.2 }), outside = node(ctx, 'Gain'), steps = node(ctx, 'Gain', { gain:.5 }), music = node(ctx, 'Gain', { gain:0 });
    chain(outside, muffle, out); steps.connect(out); music.connect(out); chain(out, limit, ctx.destination);
    const tower = node(ctx, 'Panner', { panningModel:'equalpower', distanceModel:'inverse', refDistance:45, rolloffFactor:.9 }), haze = node(ctx, 'BiquadFilter', { type:'lowpass', frequency:6000, Q:.2 }), bellGain = node(ctx, 'Gain');
    tower.positionX.value = BELL[0]; tower.positionY.value = BELL[1]; tower.positionZ.value = BELL[2];
    chain(bellGain, haze, tower, outside);
    graph = { out, limit, muffle, outside, steps, music, tower, haze, bellGain, beds:{}, shots:{}, feet:{} };
    // 逐個合成，每完成一個便接上，不會阻塞畫面
    for (const [name, len, fold] of [['wind', 19, 3], ['murmur', 17, 2], ['birds', 29, 0], ['crickets', 13, 0], ['water', 11, 2]]) {
      const s = ctx.createBufferSource(), g = node(ctx, 'Gain', { gain:0 }), p = node(ctx, 'StereoPanner');
      s.buffer = await bake(len, fold, makers[name]); s.loop = true;
      chain(s, g, p, outside); s.start(0, random() * len);
      graph.beds[name] = { g, p };
    }
    graph.shots.bell = await bake(11, 0, makers.bell, 1);
    fade(graph.shots.bell, 1.5);
    graph.shots.flutter = await bake(2.6, 0, makers.flutter);
    await Promise.all(['marble', 'cobble', 'grass'].flatMap(kind => [1, 2, 3].map(async i => {
      try { (graph.feet[kind] ??= []).push(await ctx.decodeAudioData(await (await fetch(`${AUDIO}sfx/step_${kind}_0${i}.ogg`)).arrayBuffer())); } catch (e) { console.warn('腳步聲未能載入', e); }
    })));
    tune = new Audio(AUDIO + 'floor-001-town-beginnings.ogg');
    tune.loop = true;
    ctx.createMediaElementSource(tune).connect(music);
    if (on) tune.play().catch(() => {});
  }
  function fade(buffer, seconds) { const d = buffer.getChannelData(0), n = floor(seconds * buffer.sampleRate); for (let i = 0; i < n; i++) d[d.length - 1 - i] *= i / n; }

  function enable(want) {
    on = want;
    if (want) {
      ctx ??= new AudioContext();
      ctx.resume();
      building ??= setUp().catch(e => console.warn('聲音未能建立', e));
      tune?.play().catch(() => {});
    } else if (graph) {
      graph.out.gain.cancelScheduledValues(ctx.currentTime); graph.out.gain.setTargetAtTime(0, ctx.currentTime, .15);
      setTimeout(() => { if (!on) { tune?.pause(); ctx.suspend(); } }, 900);
    }
    return building ?? Promise.resolve();
  }
  const ready = () => on && graph && ctx.state === 'running';
  const aim = (param, value, tau = .4) => param.setTargetAtTime(value, ctx.currentTime, tau);
  function shot(buffer, into, gain, rate = 1, when = 0) {
    const s = ctx.createBufferSource(), g = node(ctx, 'Gain', { gain });
    s.buffer = buffer; s.playbackRate.value = rate; chain(s, g, into); s.start(ctx.currentTime + when);
    s.onended = () => g.disconnect();
  }

  // ---- 報時。聲音按距離延遲，每秒 343 公尺。
  let ringing = 0;
  function strike(hour) {
    if (!ready() || !graph.shots.bell || ctx.currentTime < ringing) return;
    const n = (floor(hour) % 12 + 12) % 12 || 12, late = min(2.5, eyeAway / 343);
    for (let i = 0; i < n; i++) shot(graph.shots.bell, graph.bellGain, .9 + random() * .1, 1, late + i * BEAT);
    ringing = ctx.currentTime + late + n * BEAT + 6;
  }
  let eyeAway = 0;
  function flutter(x, y, z) {
    if (!ready() || !graph.shots.flutter) return;
    const p = node(ctx, 'Panner', { panningModel:'equalpower', distanceModel:'inverse', refDistance:7, rolloffFactor:1 });
    p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; p.connect(graph.outside);
    shot(graph.shots.flutter, p, .5 * levels.nature);
    setTimeout(() => p.disconnect(), 4000);
  }

  // ---- 每幀：聆聽者、腳步。環境音每 0.12 秒調整一次。
  const last = { x:1e9, z:0, foot:0, side:0 };
  function green(x, z) {
    let g = 1 - smooth(.9, 1.4, max(abs(x) / 75, abs(z + 304) / 62));
    if (z > -250 && z < -92) g = max(g, .55 * (1 - smooth(6, 20, abs(abs(x) - 13.5))));
    if (z > 88 && z < 225) g = max(g, .7 * (1 - smooth(10, 40, abs(abs(x) - 42))));
    for (const p of town.patches) g = max(g, 1 - smooth(1, 2.2, hypot((x - p[0]) / p[2], (z - p[1]) / p[3])));
    return g;
  }
  function update(dt, camera, eye) {
    const { x, y, z } = eye;
    eyeAway = hypot(x - BELL[0], y - BELL[1], z - BELL[2]);
    if (!ready()) { last.x = x; last.z = z; return; }
    const m = camera.matrixWorld.elements, fx = -m[8], fz = -m[10], l = ctx.listener;
    if (l.positionX) {
      l.positionX.value = x; l.positionY.value = y; l.positionZ.value = z;
      l.forwardX.value = fx; l.forwardY.value = -m[9]; l.forwardZ.value = fz; l.upX.value = m[4]; l.upY.value = m[5]; l.upZ.value = m[6];
    } else { l.setPosition(x, y, z); l.setOrientation(fx, -m[9], fz, m[4], m[5], m[6]); }
    // 頁面沒有提供步行狀態，由速度和眼睛高度判斷
    const gone = hypot(x - last.x, z - last.z), speed = gone / max(dt, .001);
    last.x = x; last.z = z;
    if (speed > .8 && speed < 11 && y < 4.6) {
      last.foot += gone;
      if (last.foot > (speed > 6 ? 1.35 : .8)) {
        last.foot = 0; last.side ^= 1;
        const r = hypot(x, z), kind = r < 95 || kit.inside ? 'marble' : green(x, z) > .8 && abs(x) > kit.aveS ? 'grass' : 'cobble', set = graph.feet[kind];
        if (set?.length) shot(set[floor(random() * set.length)], graph.steps, (speed > 6 ? .75 : .5) * (.8 + random() * .3), .93 + random() * .14 + last.side * .03);
      }
    } else if (speed < .8) last.foot = .5;
    if ((wait -= dt) > 0) return;
    wait = .12;
    const night = kit.lamp.value, low = 1 / (1 + max(0, y - 6) / 40), wall = hypot(x, z) < town.radius + 20 ? 1 : .2, h = kit.hour.value;
    let gap = 1e9, side = 0;
    for (const s of stalls) { const d = hypot(s[0] - x, s[1] - z); if (d < gap) { gap = d; side = ((s[0] - x) * -fz + (s[1] - z) * fx) / max(d, 3); } }
    const crowd = max(1 / (1 + pow(gap / 11, 1.6)), .42 * (1 - smooth(60, 120, hypot(x, z)))) * (1 - .85 * smooth(.3, 1, night)), g = green(x, z), { beds, muffle, outside } = graph;
    const pool = hypot(max(0, abs(x) - 52), max(0, abs(z + 311) - 27));
    const set = (name, value, pan = 0) => { if (beds[name]) { aim(beds[name].g.gain, value); aim(beds[name].p.pan, max(-.7, min(.7, pan))); } };
    set('murmur', (.05 + 1.05 * crowd) * low * wall * levels.town, side * .6 * smooth(30, 8, gap));
    set('birds', 1.7 * (.35 + .65 * g) * (1 - smooth(.15, .7, night)) * (h > 4.5 && h < 8.5 ? 1.35 : 1) * low * levels.nature);
    set('crickets', (.25 + .75 * g) * smooth(.5, 1, night) * low * levels.nature);
    set('wind', (.16 + .30 * smooth(8, 160, y) + .14 * night) * levels.nature);
    set('water', .9 / (1 + pow(pool / 9, 2)) * low * levels.nature);
    aim(graph.haze.frequency, 900 + 6500 / (1 + eyeAway / 130)); aim(graph.bellGain.gain, .72 * levels.bell);
    aim(muffle.frequency, kit.inside ? 520 : 18000, .18); aim(outside.gain, kit.inside ? .95 : 2.3, .18);
    aim(graph.steps.gain, .85 * levels.steps, .1); aim(graph.music.gain, .34 * levels.music * (kit.inside ? .8 : 1) * (1 - .35 * night), .8);
    aim(graph.out.gain, levels.master, .35);
  }
  return { enable, levels, strike, flutter, update, get active() { return on; }, get context() { return ctx; }, get graph() { return graph; } };
}
