/**
 * 把「据点显示名」（`src/data/cityDisplayNames.ts`）与「分年代改名白名单」（`src/data/cityNameByEra.ts`）套到战略地图上。
 *
 * 🔴 [2026-11-25 现行口径]
 *   · 乱斗模式与编辑器：一律保持单一最知名显示名（`cityDisplayNames.ts` 优先，否则 `cities_v2.ts` 原名）；
 *   · 历史模式与剧本模式：命中 `CITY_NAME_BY_ERA` 白名单的据点按当年年份切换显示名，其余仍保持单一显示名；
 *   · 只动已知系统名（库原名 / 固定显示名 / 白名单段名）：玩家改过名的城一律不碰；
 *   · 只改**显示名**，`id` 不动 —— 寻路、归属、战斗、存档一概按 id，不受影响；
 *   · 城市标签跟着重画（`TerritorySystem.updateCityLabel` 的两个 span 一起改）。
 */
import { CITY_DISPLAY_NAMES } from '../data/cityDisplayNames';
import { CITY_NAME_BY_ERA, cityNameInYear } from '../data/cityNameByEra';
import { CITIES_V2 } from '../data/cities_v2';
import type { CityManager } from '../world/CityManager';

const DB_NAME = new Map(CITIES_V2.map((c) => [c.id, c.name]));
const FIXED_DISPLAY_NAME = new Map<string, string>(
    CITIES_V2.map((c) => [c.id, c.name]),
);
for (const row of CITY_DISPLAY_NAMES) {
    FIXED_DISPLAY_NAME.set(row.cityId, row.displayName);
}

/** 白名单据点所有合法系统名集合（用于判断「是否被玩家手动改名」） */
const KNOWN_ERA_NAMES = new Map<string, Set<string>>();
for (const [cityId, entries] of Object.entries(CITY_NAME_BY_ERA)) {
    const set = new Set<string>();
    const dbName = DB_NAME.get(cityId);
    if (dbName) set.add(dbName);
    const fixedName = FIXED_DISPLAY_NAME.get(cityId);
    if (fixedName) set.add(fixedName);
    for (const [, name] of entries) set.add(name);
    KNOWN_ERA_NAMES.set(cityId, set);
}

export function applyCityDisplayNames(cityManager: CityManager): void {
    for (const row of CITY_DISPLAY_NAMES) {
        const city = cityManager.getCity(row.cityId);
        if (!city) continue;
        if (city.name === row.displayName) continue;                          // 已经是唯一显示名
        if (city.name !== DB_NAME.get(row.cityId)) continue;                  // 已被改过名 → 不碰
        cityManager.updateCity(row.cityId, { name: row.displayName });
        cityManager.updateCityLabel(row.cityId);
    }
}

/**
 * 按当前玩法模式与年份同步白名单据点的显示名（开局、跨年、剧本推进、切换模式时调用）。
 * 编辑器模式不动；乱斗模式恢复固定显示名；历史 / 剧本模式按年份套用 `CITY_NAME_BY_ERA`。
 */
export function syncCityEraDisplayNames(
    cityManager: CityManager,
    mode: 'centenarian' | 'script' | 'melee',
    year: number | null,
): boolean {
    if (cityManager.getIsEditorMode()) return false;
    let changed = false;

    for (const [cityId, knownNames] of KNOWN_ERA_NAMES) {
        const city = cityManager.getCity(cityId);
        if (!city) continue;
        if (!knownNames.has(city.name)) continue; // 已被玩家手动改名 → 不碰

        const fixedName = FIXED_DISPLAY_NAME.get(cityId) ?? city.name;
        const nextName = (mode === 'melee' || year === null)
            ? fixedName
            : (cityNameInYear(cityId, year) ?? fixedName);

        if (city.name !== nextName) {
            cityManager.updateCity(cityId, { name: nextName });
            cityManager.updateCityLabel(cityId);
            changed = true;
        }
    }
    return changed;
}
