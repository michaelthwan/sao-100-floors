// 領主招式的地面預警，和貼地向前走的衝擊波。守層房和練習場共用。AI 協作，human_reviewed: false。
import * as THREE from 'three';
import { BLADE } from './foe-mind.js?v=12';
const { sin, cos, min, max, abs, hypot, PI } = Math;

export function createMarks(parent) {
  // 圓、扇形或長條，由內向外填滿時便出招
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), new THREE.ShaderMaterial({ transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-8, uniforms:{ uHow:{ value:new THREE.Vector4() }, uLean:{ value:new THREE.Vector2() } },
    vertexShader:'varying vec2 at;void main(){at=vec2(position.x,position.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec4 uHow;uniform vec2 uLean;varying vec2 at;void main(){float r=length(at),a=abs(atan(at.x,at.y)),e;if(uHow.w>0.){r=at.y;float d=min(at.x+uHow.w-uLean.x*r,uHow.w+uLean.y*r-at.x);if(r<0.||d<0.)discard;e=smoothstep(.95,.985,r)+smoothstep(.04,.0,d);}else{if(r>1.||a>uHow.x)discard;e=smoothstep(.95,.985,r)+smoothstep(.05,.0,(uHow.x-a)*r)*step(uHow.x,3.);}float f=smoothstep(uHow.y+.01,uHow.y-.01,r);gl_FragColor=vec4(mix(vec3(.9,.16,.06),vec3(1.,.62,.3),e),(.13+.17*f+.55*min(1.,e))*uHow.z);}' }));
  pad.name = 'lord-warning';
  // 衝擊波：向前拱起的薄片，後面拖着一段漸淡的光。uv.x 為左右，uv.y 為由後到前
  const g = new THREE.PlaneGeometry(2, 1, 28, 6), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = uv.getX(i) * 2 - 1, v = uv.getY(i), bow = (1 - x * x); p.setXYZ(i, x, v ** 2.2 * bow ** .6, -1.7 * (1 - v) + .55 * bow - .55); }
  const wave = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending, uniforms:{ uTint:{ value:new THREE.Color() }, uK:{ value:new THREE.Vector2() } },
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 uTint;uniform vec2 uK;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){float x=abs(v.x*2.-1.),q=n(vec2(v.x*16.,v.y*3.+uK.y*9.)),a=smoothstep(1.,.72,x)*(smoothstep(.0,.9,v.y)*(.35+.65*q)+smoothstep(.86,.97,v.y));gl_FragColor=vec4(mix(uTint,vec3(1.,.95,.85),smoothstep(.8,1.,v.y)),a*uK.x);}' }));
  wave.name = 'lord-wave';
  for (const m of [pad, wave]) { m.visible = false; m.frustumCulled = false; m.renderOrder = 3; parent.add(m); }

  return { pad, wave,
    // lord 為 null 時全部收起。y 為地面高度，hero 為 { x, z }
    show(lord, y, hero) {
      const f = lord?.foe, W = f?.span, w = W?.swing, v = w?.wave, busy = f?.state === 'warn' || f?.state === 'charge'; pad.visible = wave.visible = false; if (!busy || W.calm) return;
      const arc = w?.trace, cut = w?.cut, dash = !w && W.touch, warn = f.state === 'warn', t = warn ? f.t : W.warn + f.t, s = sin(lord.yaw), c = cos(lord.yaw);
      const place = (r, ahead, wide, turn, side, start) => { pad.position.set(lord.x + s * ahead, y + .05, lord.z + c * ahead); pad.rotation.y = lord.yaw + turn; pad.scale.set(r, 1, r); pad.material.uniforms.uHow.value.set(wide, min(1, t / (W.warn + start)), min(1, t * 5), side); pad.material.uniforms.uLean.value.set(0, 0); pad.visible = true; };
      if (v) {
        // 長條標出整條路；波走出來以後長條淡去
        if (warn || f.t < v.start) place(w.far, 0, 9, 0, v.half / w.far, v.start);
        else { const go = v.from + (f.t - v.start) * v.speed; if (go < w.far + 1.2) { wave.visible = true; wave.position.set(lord.x + s * go, y + .04, lord.z + c * go); wave.rotation.y = lord.yaw; wave.scale.set(v.half + .15, v.half > 1.5 ? 1.15 : 2.1, 1.25); wave.material.uniforms.uTint.value.set(v.half > 1.5 ? '#59c4ff' : '#ff8a3a'); wave.material.uniforms.uK.value.set(min(1, (w.far + 1.2 - go) / 3), f.t); } }
        return;
      }
      if (dash) { if (warn) { const far = W.dash * W.charge; place(far, 0, 9, 0, W.touch / far, 0); } return; }
      if (!w || !warn && (f.spent || f.t >= (arc?.end ?? cut?.at(-3) ?? w.at))) return;
      // 橫掃時只保留兵器還沒掃過的扇形。迴旋斬的角度不中途折回
      const r = cut ? max(...cut.filter((_, i) => i % 3 === 2)) : w.far * lord.size, from = arc ? arc.angle(t - W.warn) : -w.wide, to = arc?.to ?? w.wide, wide = abs(to - from) / 2;
      // 畫在踏步之後真正出手的位置。踏步起步約慢 0.065 秒，貼近玩家便停。向後踏時相反
      const step = abs(W.dash ?? 0) * max(0, w.at - max(.065, t - W.warn)), go = W.dash < 0 ? -step : max(0, min(step, hypot(hero.x - lord.x, hero.z - lord.z) - 1.15 * lord.size));
      place(r, go, wide >= PI - .01 || W.whirl ? 9 : wide, (from + to) / 2, cut ? BLADE / r : 0, arc?.start ?? cut?.[0] ?? w.at);
      if (cut) pad.material.uniforms.uLean.value.set(min(0, cut[1]), cut.at(-2));
    },
  };
}
