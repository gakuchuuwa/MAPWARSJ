import { CityType } from '../types/core';
import {
    clampCityTroopsForCityWithBaseMax,
    clampCityTroopsWithBaseMax,
    getCityTroopCapMult,
    scaleCityBaseMaxTroops,
} from '../systems/CultureTroopCaps';
import type { RegionType } from '../systems/RegionSystem';

export { getCityTroopCapMult } from '../systems/CultureTroopCaps';

export interface CityTypeConfig {
    name: string;
    maxTroops: number;
    initialTroops: number;
    growthRate: number; // 0.01 = 1%（季末补兵见下面两项）
    /** 乱斗以外的模式：每季（15 游戏秒）驻军增量 */
    recruitPerSeason: number;
    /**
     * 乱斗：每季出兵数，按人口定；汇成一池再分到边境，见 RecruitmentSystem.growMeleeGarrisons。
     * 🔴 [2026-12-27 主人「小城有人，速度要快，关隘没人，但是适合屯兵」] 关隘自己出兵少，靠后方送兵。
     */
    meleeRecruitPerSeason: number;
}

// 🔴 [2026-12-27 主人令] 兵力上限：大城 10 万、中城 8 万、关隘 6 万、小城 4 万、城寨 2 万
export const CITY_CONFIG: Record<CityType, CityTypeConfig> = {
    big_city: {          // 大城
        name: '大城',
        maxTroops: 100000,
        initialTroops: 10000,
        growthRate: 0.012,
        recruitPerSeason: 200,
        meleeRecruitPerSeason: 2000,
    },
    medium_city: {       // 中城
        name: '中城',
        maxTroops: 80000,
        initialTroops: 10000,
        growthRate: 0.01,
        recruitPerSeason: 150,
        meleeRecruitPerSeason: 1500,
    },
    small_city: {       // 小城（含渡口，可出兵）
        name: '小城',
        maxTroops: 40000,
        initialTroops: 10000,
        growthRate: 0.008,
        recruitPerSeason: 100,
        meleeRecruitPerSeason: 1000,
    },
    stockade: {         // 城寨（军事哨所，比小城还小；可出兵，无守城加成）
        name: '城寨',
        maxTroops: 20000,
        initialTroops: 10000,
        growthRate: 0.006,
        recruitPerSeason: 60,
        meleeRecruitPerSeason: 400,
    },
    pass: {             // 关隘（可出兵；守城有额外防御系数见 PASS_GARRISON_MULT）
        name: '关隘',
        maxTroops: 60000,
        initialTroops: 10000,
        growthRate: 0.008,
        recruitPerSeason: 50,
        meleeRecruitPerSeason: 200,
    },
};

/** 据点驻军上限（城型基准 × 文化 CITY_TROOP_CAP_TABLE；无 region 时倍率 1.0） */
export function getCityMaxTroops(type: CityType, region?: RegionType | string | null): number {
    const base = CITY_CONFIG[type]?.maxTroops ?? 0;
    return scaleCityBaseMaxTroops(base, region);
}

export function clampCityTroops(
    type: CityType,
    troops: number,
    region?: RegionType | string | null,
): number {
    const base = CITY_CONFIG[type]?.maxTroops ?? 0;
    return clampCityTroopsWithBaseMax(base, troops, region);
}

/** 据 city.region 或坐标解析文化区后 clamp */
export function clampCityTroopsForCity(
    city: { type: CityType; region?: string; latitude: number; longitude: number },
    troops: number,
): number {
    const base = CITY_CONFIG[city.type]?.maxTroops ?? 0;
    return clampCityTroopsForCityWithBaseMax(city, base, troops);
}
