// 會圍攻的灰狼群。網格由 foe-wolf.bin 載入，骨架每幀由 foe-wolf-rig.js 算出。
import { createAnimal } from './beasts-mind.js?v=11';
import { wolfBody, FEET, BONES } from './foe-wolf-rig.js?v=1';
import { troop } from './foe-skin.js?v=2';

export function wolves(homes, parent, ground, kit, random) {
  const animals = homes.map(home => { const a = createAnimal('wolf', home, ground, kit, random, FEET); a.body = wolfBody(a); return a; });
  return troop('wolf', new URL('./foe-wolf.bin', import.meta.url), BONES, animals, parent, kit, random);
}
