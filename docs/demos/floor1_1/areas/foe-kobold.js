// 遺跡狗頭人。兩種共用骨架和材質，網格由 foe-trooper.bin、foe-sentinel.bin 載入。
import { createAnimal } from './beasts-mind.js?v=11';
import { koboldBody, FEET, BONES, LORD_BONES } from './foe-kobold-rig.js?v=4';
import { troop } from './foe-skin.js?v=3';

export function kobolds(kind, homes, parent, ground, kit, random) {
  const animals = homes.map(home => { const a = createAnimal(kind, home, ground, kit, random, FEET); a.body = koboldBody(a, { both:kind === 'sentinel', lord:kind === 'lord' }); if (home[4] !== undefined) a.yaw = a.aim = home[4]; return a; });
  return troop(kind, new URL(`./foe-${kind}.bin`, import.meta.url), kind === 'lord' ? LORD_BONES : BONES, animals, parent, kit, random);
}
