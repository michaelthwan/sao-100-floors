// 各種敵人的數字和接法。時間用秒，距離用公尺。
import { wolfBrain } from '../shared/creatures/foe-wolf-mind.js';
const PACKS = [[-752, 212, 18, 2], [-752, 14, 20, 3]];   // 狼群的住處：x, z, 半徑, 數量
import { trooperBrain, sentinelBrain, lordBrain } from '../shared/creatures/foe-kobold-mind.js';
import { nepentBrain } from '../shared/creatures/foe-nepent-mind.js';
const BUSHES = [[-812, 88, 3], [-838, 118, 3], [-858, 84, 3], [-866, 142, 3]];   // 不開花的小食人花，同 cast.js 的 NEPENTS
const nepents = async (...set) => { const { nepents } = await import('../shared/creatures/foe-nepent.js'); return nepents(...set); };
const kobolds = kind => async (...set) => { const { kobolds } = await import('../shared/creatures/foe-kobold.js'); return kobolds(kind, ...set); };
import { FOES } from './foe-stats.js';
Object.assign(FOES.wolf, { brain:wolfBrain,
    async field(...set) { const { wolves } = await import('../shared/creatures/foe-wolf.js'); return wolves(PACKS.flatMap(([x, z, r, n]) => Array.from({ length:n }, () => [x, z, r, true])), ...set); },
    async arena(...set) { const { wolves } = await import('../shared/creatures/foe-wolf.js'); return wolves(...set); }, });
Object.assign(FOES.nepent, { brain:nepentBrain,
    field:(...set) => nepents(BUSHES.map(([x, z, r]) => [x, z, r, true]), ...set), arena:nepents, });
Object.assign(FOES.trooper, { brain:trooperBrain, arena:kobolds('trooper'), });
Object.assign(FOES.sentinel, { brain:sentinelBrain, arena:kobolds('sentinel'), });
Object.assign(FOES.lord, { brain:lordBrain, arena:kobolds('lord'), });
export { FOES };
