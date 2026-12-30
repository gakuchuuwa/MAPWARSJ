/** 战略、战术冬天对得上（2026-12-29）：下雪必铺雪地；两图封冻同处；名城冬天下不下雪合常识 */
import sharp from 'sharp';
import { setWorldBaseData } from '../src/ui/scene13/WorldBaseMap';
import { setRiverIceData, riverIceAt } from '../src/world/environment/riverIce';
import { DE_MAP_THEMES, waterTerrainForTheme } from '../src/ui/scene13/Scene13DeMapThemes';
import * as C from '../src/data/cities_v2';
import { canSustainSnowAt, resolveWeatherPoolAt } from '../src/world/environment/weatherCatalog';
import { resolveEnvironmentClimate, SNOW_GROUND_RE } from '../src/ui/scene13/Scene13EnvironmentGenerator';
(globalThis as any).window ??= {};
const { data, info } = await sharp('public/world/world-base.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
setWorldBaseData(new Uint8ClampedArray(data), info.width, info.height);
const cities = new Map<string, any>();
for (const v of Object.values(C) as any[]) if (Array.isArray(v)) for (const c of v) if (c?.id && c.lat !== undefined) cities.set(c.id, c);
let n = 0, before = 0, bad = 0;
for (const c of cities.values()) for (const s of [0, 1, 2, 3] as const) {
    if (!resolveWeatherPoolAt({ lat: c.lat, lng: c.lng, isSea: false, elevM: 0, calendarSeason: s }).some((p) => p.kind === 'SNOW' || p.kind === 'BLIZZARD')) continue;
    n++;
    const q = { lat: c.lat, lng: c.lng, calendarSeason: s, seed: c.id, buildingStyle: c.buildingStyle, isSiege: false, forceWaterKind: 'none' as const };
    if (!SNOW_GROUND_RE.test(resolveEnvironmentClimate(q).baseTerrain)) before++;
    const p = resolveEnvironmentClimate({ ...q, snowfall: true });
    if (!SNOW_GROUND_RE.test(p.baseTerrain) || !SNOW_GROUND_RE.test(p.groundTiles.grass ?? '')) { bad++; console.log('不是雪地', c.name, s, p.baseTerrain); }
}
console.log(`据点×季节会下雪 ${n} 种；不按下雪处理时地面无雪 ${before} 种；按下雪处理后仍无雪 ${bad} 种`);
setRiverIceData(new Uint8ClampedArray(data), info.width, info.height);
const theme = Object.values(DE_MAP_THEMES)[0];
let same = 0, differ = 0;
for (const c of cities.values()) {
    const ice = riverIceAt(c.lat, c.lng);
    if (ice > 0.02 && ice < 0.98) continue;   // 过渡带两边都算对
    (waterTerrainForTheme(theme, 2, c.lat, 0, 'temperate_forest', c.lng) === 'ic2') === (ice >= 0.98) ? same++ : (differ++, console.log('封冻不一致', c.name, ice));
}
console.log(`冬季河面战略战术一致 ${same} 座，不一致 ${differ} 座`);
const KNOWN: ReadonlyArray<readonly [string, number, number, number, number]> = [
    ['里斯本', 38.72, -9.13, 0, 0], ['塞维利亚', 37.38, -5.98, 0, 0], ['雅典', 37.98, 23.73, 0, 0], ['广州', 23.13, 113.26, 0, 0], ['巴格达', 33.31, 44.36, 0, 0], ['德里', 28.6, 77.2, 0, 0],
    ['马德里', 40.41, -3.7, 0.03, 0.15], ['巴黎', 48.86, 2.35, 0.03, 0.15], ['君士坦丁堡', 41.02, 28.95, 0.03, 0.15], ['长沙', 28.2, 113, 0.03, 0.15],
    ['萨拉曼卡', 40.96, -5.66, 0.15, 0.4], ['布尔戈斯', 42.34, -3.7, 0.15, 0.4], ['北京', 39.9, 116.4, 0.6, 1], ['哈尔滨', 45.8, 126.53, 0.6, 1], ['莫斯科', 55.75, 37.62, 0.6, 1],
];
let wrong = 0;
for (const [name, lat, lng, lo, hi] of KNOWN) {
    const pool = resolveWeatherPoolAt({ lat, lng, isSea: false, elevM: 0, calendarSeason: 3 });
    const sum = pool.reduce((a, p) => a + p.weight, 0), share = pool.filter((p) => p.kind === 'SNOW' || p.kind === 'BLIZZARD').reduce((a, p) => a + p.weight, 0) / sum;
    const ok = share >= lo && share <= hi && (share > 0) === canSustainSnowAt(lat, lng, 3, 0); if (!ok) wrong++;
    console.log(ok ? '对' : '错', name, `冬天天气里雪占 ${Math.round(share * 100)}%`);
}
process.exit(bad || differ || wrong ? 1 : 0);
