import { WAR_TYPES } from '../src/data/WarTypes';
import { getCombatPower } from '../src/data/CombatPower';
import { DE_UNIT_SOURCE_TYPE } from '../src/data/deUnitSourceTypes';
const a = Object.keys(WAR_TYPES).filter(id => getCombatPower(id)?.category === 'melee_cav' && (DE_UNIT_SOURCE_TYPE[id] === 'hero' || /^hero_/.test(id) || WAR_TYPES[id].name.startsWith('英雄 ')))
  .map(id => ({ id, n: WAR_TYPES[id].name, i: getCombatPower(id)!.index, t: WAR_TYPES[id] as any })).sort((x, y) => y.i - x.i);
a.forEach((u, k) => console.log(k + 1, u.n.replace('英雄 ', ''), u.i, 'hp', u.t.hp, 'atk', u.t.atk, u.t.meleeArmor, u.t.pierceArmor, 'rl', u.t.reload, 'spd', u.t.spd));
