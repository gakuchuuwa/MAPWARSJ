/**
 * 按年份同步据点城级（剧本模式、历史模式；乱斗与编辑器保持原城级）。
 *
 * 显示规则（2026-11-24 主人定，取代此前一切「未到建城年降级显示」的旧规）：
 *   据点从「建城年（方圆 50 公里一带史书首次提到）与挂此据点武将最早登场年」中更早的那年起才在战略地图上显示，
 *   之前整座不画；小地图照旧全显示。见 `cityInYear.cityAbsentReason` 与 GameApp 的 chronicleCityVisible。
 *   本函数里未到建城年降为城寨的处理只影响驻军上限计算，画面上这些据点不显示。
 */
import { CITIES_V2 } from '../data/cities_v2';
import { CITY_FOUNDED_YEAR } from '../data/cityFoundedYears';
import { cityTypeInYear } from '../data/cityTypeByEra';
import { clampCityTroopsForCity } from '../config/CityConfig';
import type { CityType } from '../types/core';
import type { CityManager } from '../world/CityManager';

type DowngradableCityType = Exclude<CityType, 'stockade' | 'pass'>;

/** 全库据点原始城级表（cityId → cities_v2 的峰值城级） */
const BASE_CITY_TYPE = new Map<string, CityType>(CITIES_V2.map((c) => [c.id, c.type]));

/** 原始等级为大城、中城或小城的据点表（cityId → 原始城级；险要只分建城前不显示/建城后显示，不降级） */
const BASE_DOWNGRADABLE_TYPE = new Map<string, DowngradableCityType>(
    CITIES_V2
        .filter((c): c is typeof c & { type: DowngradableCityType } =>
            c.type === 'big_city' || c.type === 'medium_city' || c.type === 'small_city',
        )
        .map((c) => [c.id, c.type]),
);

export function isBigOrMediumBaseCity(cityId: string): boolean {
    return BASE_DOWNGRADABLE_TYPE.has(cityId);
}

export function getBaseBigOrMediumCityType(cityId: string): DowngradableCityType | undefined {
    return BASE_DOWNGRADABLE_TYPE.get(cityId);
}

/**
 * 计算某座据点在指定模式与年份下的有效城级：
 * 1. 乱斗模式或无年份：保持原城级；
 * 2. 城寨（stockade）与险要（pass）：不降级（险要只分建城前不显示 / 建城后显示，2026-11-25 主人定）；
 * 3. 剧本 / 历史模式：若 `CITY_TYPE_BY_ERA` 有当年城级，优先采用；
 * 4. 否则大城、中城、小城若未到建城年则为 `stockade`（城寨），到年恢复原城级。
 */
export function resolveEffectiveCityType(
    cityId: string,
    baseType: CityType,
    mode: 'centenarian' | 'script' | 'melee',
    year: number | null,
): CityType {
    if (mode === 'melee' || year === null) return baseType;
    if (baseType === 'stockade' || baseType === 'pass') return baseType;
    const eraType = cityTypeInYear(cityId, year);
    if (eraType !== null) return eraType;
    const founded = CITY_FOUNDED_YEAR[cityId];
    if (founded !== undefined && year < founded) {
        return 'stockade';
    }
    return baseType;
}

/**
 * 同步全图据点的当前有效城级（开局、跨年、剧本推进、切换模式时调用）。
 * 编辑器模式不改动据点城级；乱斗模式恢复原城级；历史 / 剧本模式按年份套用分时代城级并重算驻军上限。
 * @returns 是否有任何据点的城级发生变化
 */
export function syncCityFoundedTypes(
    cityManager: CityManager,
    mode: 'centenarian' | 'script' | 'melee',
    year: number | null,
): boolean {
    if (cityManager.getIsEditorMode()) return false;
    let changed = false;

    for (const [cityId, baseType] of BASE_CITY_TYPE) {
        const city = cityManager.getCity(cityId);
        if (!city) continue;

        const nextType = resolveEffectiveCityType(cityId, baseType, mode, year);
        if (city.type !== nextType) {
            city.type = nextType;
            city.troops = clampCityTroopsForCity(city, city.troops || 0);
            changed = true;
        }
    }
    return changed;
}
