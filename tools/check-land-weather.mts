/**
 * 陆战天气自检：晴天一切照旧；坏天气只会更慢、更近、更不准；弓手不会因射程缩短被当成近战；攻城器械、法术、长矛射程不变。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-land-weather.mts
 */
import { WAR_TYPES } from '../src/data/WarTypes';
import { DE_RULER_K } from '../src/ui/scene13/Scene13CombatMath';
import { accuracyOf, CASTER_TYPES, FIREARM_TYPES, MIN_RANGE_TYPES } from '../src/ui/scene13/Scene13ProjectilesAndFx';
import { CLEAR_LAND_WEATHER as CLEAR, hitPercent, LAND_WEATHER, landWeatherOf, weatherStats } from '../src/ui/scene13/Scene13LandWeather';
import type { WeatherKind } from '../src/world/environment/weatherCatalog';

const bad: string[] = [];
const must = (ok: boolean, what: string) => { if (!ok) bad.push(what); };
const units = Object.entries(WAR_TYPES).map(([k, t]) => [k, { ...t, spd: t.spd * DE_RULER_K, rng: t.rng * DE_RULER_K }] as const);
const fields = ['foot', 'horse', 'range', 'acc', 'gun'] as const;

must(landWeatherOf(null) === CLEAR, '没天气应当是晴');
for (const [k, t] of units) {
    must(weatherStats(k, t, CLEAR) === t, `${k} 晴天属性变了`);
    must(hitPercent(k, t, false, CLEAR) === accuracyOf(k, t) && hitPercent(k, t, true, CLEAR) === 100, `${k} 晴天命中变了`);
}
let shooters = 0;
for (const kind of Object.keys(LAND_WEATHER) as WeatherKind[]) {
    must(landWeatherOf({ kind, strength: 0.29 }) === CLEAR, `${kind} 很弱时应当是晴`);
    must(landWeatherOf({ kind, strength: 0.7 }) === landWeatherOf({ kind, strength: 0.95 }), `${kind} 同一档应当是同一份`);
    const steps = [CLEAR, landWeatherOf({ kind, strength: 0.3 }), landWeatherOf({ kind, strength: 0.6 }), landWeatherOf({ kind, strength: 1 })];
    for (const f of fields) {
        must(Math.abs(steps[3][f] - LAND_WEATHER[kind][f]) < 1e-9, `${kind} ${f} 最强时不等于表里的数`);
        for (let i = 1; i < 4; i++) must(steps[i][f] > 0 && steps[i][f] <= steps[i - 1][f], `${kind} ${f} 越强反而越轻`);
    }
    for (const [k, t] of units) {
        const v = weatherStats(k, t, steps[3]);
        must(v.hp === t.hp && v.atk === t.atk && v.spd <= t.spd, `${kind} ${k} 血、攻、移速不对`);
        const fixed = t.rng <= 65 || t.cls === 'melee' || !!MIN_RANGE_TYPES[k] || CASTER_TYPES.has(k);
        if (fixed) must(v.rng === t.rng, `${kind} ${k} 射程不该变`);
        else { shooters++; must(v.rng > 65 && v.rng <= t.rng, `${kind} ${k} 射程缩成了近战 ${v.rng.toFixed(0)}`); }
        if (CASTER_TYPES.has(k)) must(hitPercent(k, t, false, steps[3]) === accuracyOf(k, t), `${kind} ${k} 法术命中不该变`);
        else if (!FIREARM_TYPES.has(k)) must(hitPercent(k, t, true, steps[3]) === 100, `${kind} ${k} 近战命中不该变`);
    }
}
console.log(`${units.length} 种兵 × ${Object.keys(LAND_WEATHER).length} 种天气，其中射程受影响 ${shooters} 组`);
for (const b of bad.slice(0, 20)) console.log('  ✗ ' + b);
console.log(bad.length ? `不合格 ${bad.length} 条` : '全部合格');
process.exit(bad.length ? 1 : 0);
