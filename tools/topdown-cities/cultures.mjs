import { Town } from './town.mjs';
import ASIA from './cult-asia.mjs';
import SWA from './cult-south-west-asia.mjs';
import EU from './cult-europe.mjs';
import AA from './cult-africa-america.mjs';
import { pass, village } from './plan.mjs';
import { fort } from './fort.mjs';
import { FORTS } from './fort-styles.mjs';
import { GRAND_CITIES } from './grand/index.mjs';
export const CULTURES = { ...ASIA, ...SWA, ...EU, ...AA };
export function drawCity({ culture, type, v = 0, early = false, axis = 1, city, site, water = 0, form }) {
    const c = CULTURES[culture]; if (!c) throw new Error('没有这个文化：' + culture);
    // 同一座大城不因增绘早期版本而改变地面纹理和院落的随机种子。
    const T = new Town(type, `${culture}|${type}|${city ? 0 : v}`); T.v = v; T.early = early;
    if (city) GRAND_CITIES[city][v][1](T, c);
    else if (type === 'pass') pass(T, c, axis % 8 * Math.PI / 8, [0, -1, 1][axis >> 3]); // 图号见 pass-look.mts
    else if (type === 'fort') { const o = FORTS[culture](T, c, v % 2 ? -1 : 1, form); fort(T, c, o, { site: site ?? o.base, water }); } // 堡垒要塞：形制见 fort-styles.mjs
    else if (type === 'village') village(T, c);
    else ({ big_city: c.big, medium_city: c.mid ?? c.big, small_city: c.small ?? c.mid ?? c.big, stockade: c.camp ?? c.small }[type])(T, c);
    return { ...T.F.render(), eaves: T.eaves };
}
