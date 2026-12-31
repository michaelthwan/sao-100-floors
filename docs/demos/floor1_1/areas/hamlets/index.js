// 梅達伊和雷傑爾。每村一個群組：遠景只有一個剪影網格，走近才顯示全部。
import * as THREE from 'three';
import { maker } from '../../shared/villages/horunka-tools.js';
import { smoke } from '../../shared/villages/horunka-skin.js';
import { crowns } from '../../shared/villages/horunka-crown.js';
import { flame } from '../../shared/buildings/inn-kit.js';
import { glow, plate, shadowSkin, skin } from '../../shared/villages/hamlets-parts.js';
import { flock } from '../../shared/villages/hamlets-beasts.js';
import { villagers } from '../../shared/villages/villagers.js';
import * as medai from '../../shared/villages/hamlets-medai.js';
import * as raizel from '../../shared/villages/hamlets-raizel.js';

const { sin, cos, PI, hypot, max, abs } = Math;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// 兩張地面遮罩由原本的 paint 逐點計算並以 gzip 保存。讀不到就沿用即時計算。
async function groundMask(name) {
  if (!globalThis.DecompressionStream) return null;
  try {
    const file = await fetch(new URL(`./hamlets-${name}.bin?v=1`, import.meta.url));
    if (!file.ok) return null;
    const data = await new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    return data.byteLength === 512 * 512 * 4 ? new Uint8Array(data) : null;
  } catch { return null; }
}
const masks = { medai:groundMask('medai'), raizel:groundMask('raizel') };

async function village(kit, name, V, { seed, tone, openings, herds, pens, span, stones }) {
  const [CX, CZ, Y] = V.AT, group = new THREE.Group(), near = new THREE.Group(), clock = { value:0 }, g = (x, z) => kit.height(x + CX, z + CZ) - Y;
  group.name = name; group.position.set(CX, Y, CZ);
  const mat = skin(kit, clock, openings, name);
  const f = maker(kit.randomizer(seed)); V.distant(f, g);
  const far = new THREE.Mesh(f.finish(), mat); far.name = name + '-far';
  const m = maker(kit.randomizer(seed + 1)), made = V.build(m, g, kit.randomizer(seed + 2)), shell = new THREE.Mesh(m.finish(), mat), steps = shell.geometry.userData.steps;
  shell.name = name + '-village'; shell.castShadow = shell.receiveShadow = true; shell.customDepthMaterial = shadowSkin();
  await kit.pause();
  const ground = plate(kit, V.AT, span, V.paint, tone, name, stones, V.STOP, await masks[name]); ground.name = name + '-ground';
  await kit.pause();
  const crown = made.clumps.length ? crowns(made.clumps, clock, kit.randomizer(seed + 3)) : null, light = glow(kit, made.lamps, g), plume = made.tops.length ? smoke(kit, clock, made.tops) : null;
  if (plume) plume.renderOrder = 3; light.name = name + '-glow';
  const cattle = flock(kit, [CX, CZ, Y], herds, pens, clock, name), folk = villagers(kit, name, [CX, CZ]);
  // 可進入的屋
  const H = V.HOME, n = maker(kit.randomizer(seed + 4), true), fire = flame(kit); let blocks;
  n.group(H.x, 0, H.z, H.turn, () => { blocks = V.inside(n, kit.randomizer(seed + 5), (x, y, z) => fire.put(x, y, z, .85, .62, [[0, 0, 0, 1], [.6, .05, -.1, .8], [-.6, -.1, .08, .85], [1.4, 0, 0, .7]])); });
  const c = cos(H.turn), s = sin(H.turn), at = (x, z) => [H.x + x * c + z * s, H.z - x * s + z * c];
  for (const b of blocks) { const [x, z] = at(b.x, b.z); made.solids.push({ kind:'box', x, z, w:b.w, d:b.d, turn:H.turn + (b.turn ?? 0), y0:b.y0 ?? -.5, y1:b.y1 }); }
  const inner = new THREE.Group(), inside = new THREE.Mesh(n.finish(), mat), flames = fire.finish(); inside.receiveShadow = true; inside.name = name + '-inside'; flames.position.set(H.x, 0, H.z); flames.rotation.y = H.turn; inner.add(inside, flames);
  near.add(shell, ground, light, inner, ...cattle.meshes); if (crown) near.add(crown); if (plume) near.add(plume);
  group.add(far, near); folk.group.position.set(-CX, -Y, -CZ); group.add(folk.group);
  const R = V.ROOM, room = { name:name + '-house', x:CX + H.x, z:CZ + H.z, w:R.w ?? R.r * 1.72, d:R.d ?? R.r * 1.72, turn:H.turn, y0:Y - .2, y1:Y + R.h + (R.r ? 1.5 : .1), hide:[],
    lights:R.lights.map(([x, y, z, color, power, distance]) => { const [u, v] = at(x, z); return { x:CX + u, y:Y + y, z:CZ + v, color, power, distance }; }) }, full = room.lights[0].power;
  const verge = V.approach?.(kit, mat, g);
  if (verge) { group.add(...verge.meshes); made.solids.push(...verge.solids); }
  let level = -1;
  function update(dt, elapsed, camera, town) {
    const p = camera.position;
    const k = kit.detail.value, x = p.x - CX, z = p.z - CZ, gap = hypot(max(0, hypot(x, z) - 45), max(0, p.y - Y)), next = town || gap > 270 * k ? 0 : gap > 65 * k ? 1 : 2;
    if (next !== level) { level = next; near.visible = next > 0; far.visible = !next; if (next) shell.geometry.setDrawRange(0, steps[next]); kit.refreshShadow(); }
    verge?.update(x, z, p.y - Y, town);
    if (!calm.matches && (next || verge)) clock.value = elapsed;
    folk.update(dt, elapsed, camera, next > 0); if (!next) return;
    light.visible = kit.lamp.value > .02; if (plume) plume.visible = gap < 200 * k; cattle.hold(calm.matches); cattle.update(dt, p, gap < 190 * k);
    inner.visible = kit.inside === room.name || hypot(x - H.x, z - H.z, max(0, p.y - Y - 6)) < 32;
    if (inner.visible) { const t = calm.matches ? 3 : elapsed; fire.clock.value = t; room.lights[0].power = full * (1 + .1 * sin(t * 9.1) * sin(t * 5.3) + .06 * sin(t * 17.7)); }
  }
  return { group, update, room, movers:[...cattle.movers, ...folk.movers], herd:cattle.list, folk:folk.people, solids:made.solids.map(q => ({ ...q, x:q.x + CX, z:q.z + CZ, y0:q.y0 + Y, y1:q.y1 + Y })), facts:{ far:far.geometry.attributes.position.count / 3, steps:steps.map(v => v / 3 | 0), inside:inside.geometry.attributes.position.count / 3, crown:crown ? crown.geometry.index.count / 3 : 0, cattle:cattle.facts, folk:folk.facts } };
}

export async function build(kit) {
  const group = new THREE.Group(), H = medai.HOME, W = raizel.HOME, seat = (h, list) => list.map(([x, y, z]) => [h.x + x * cos(h.turn) + z * sin(h.turn), y, h.z - x * sin(h.turn) + z * cos(h.turn)]);
  const list = [
    await village(kit, 'medai', medai, { seed:5200, span:medai.SPAN, tone:[.42, .295, .165], openings:seat(H, [[0, 1.2, 4.6], [3.6, 1.5, 2.6], [-3.6, 1.5, 2.6], [3.6, 1.5, -2.2], [-3.6, 1.5, -2.2]]), herds:[['cow', medai.COWS], ['sheep', medai.SHEEP]], pens:[medai.PASTURE, medai.FOLD] }),
    await village(kit, 'raizel', raizel, { seed:6400, span:raizel.SPAN, tone:[.63, .46, .27], stones:'vec3(.56,.44,.29),vec3(.50,.41,.31)', openings:seat(W, raizel.OPEN), herds:[['goat', raizel.GOATS]], pens:raizel.YARDS }),
  ];
  group.add(...list.map(v => v.group));
  const update = (dt, elapsed, camera) => { const p = camera.position, town = hypot(p.x - kit.TX, p.z - kit.TZ) < kit.R + 10; for (const v of list) v.update(dt, elapsed, camera, town); };
  update(0, 0, kit.camera);
  return { group, world:true, solids:list.flatMap(v => v.solids), rooms:list.map(v => v.room), movers:list.flatMap(v => v.movers), villages:list, update, facts:list.map(v => v.facts) };
}

export default { name:'hamlets', group:'outer', priority:30, visible:distance => true, space:'world', build };
