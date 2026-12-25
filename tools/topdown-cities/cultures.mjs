import { Town } from './town.mjs';
import ASIA from './cult-asia.mjs';
import SWA from './cult-south-west-asia.mjs';
import EU from './cult-europe.mjs';
import AA from './cult-africa-america.mjs';
import { pass } from './plan.mjs';
export const CULTURES = { ...ASIA, ...SWA, ...EU, ...AA };
export function drawCity({ culture, type, v = 0, early = false, axis = 1 }) {
    const c = CULTURES[culture]; if (!c) throw new Error('没有这个文化：' + culture);
    const T = new Town(type, `${culture}|${type}|${v}`); T.v = v; T.early = early;
    if (type === 'pass') pass(T, c, [0, Math.PI / 4, Math.PI / 2, Math.PI * 3 / 4][axis % 4]);
    else ({ big_city: c.big, medium_city: c.mid ?? c.big, small_city: c.small ?? c.mid ?? c.big, stockade: c.camp ?? c.small }[type])(T, c);
    return T.F.render();
}
