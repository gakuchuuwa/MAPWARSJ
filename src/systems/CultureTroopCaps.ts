/**
 * 69 文化专属特性 · 据点驻军上限
 * 单一真理：GameConfig.CULTURE_COMBAT.CITY_TROOP_CAP_TABLE
 */
import { GameConfig } from '../config/GameConfig';
import type { CityType } from '../types/core';
import { getCityRegion, type RegionType } from './RegionSystem';
import { toCulture66 } from './CultureHierarchy';

export function getCityTroopCapMult(region?: RegionType | string | null): number {
    if (!region) return 1;
    return GameConfig.CULTURE_COMBAT.CITY_TROOP_CAP_TABLE[toCulture66(region)] ?? 1;
}

export function resolveCityCultureRegion(city: {
    region?: string;
    latitude: number;
    longitude: number;
}): RegionType {
    return getCityRegion(city);
}

export function scaleCityBaseMaxTroops(
    baseMax: number,
    region?: RegionType | string | null,
): number {
    return Math.floor(baseMax * getCityTroopCapMult(region));
}

export function clampTroopsToMax(troops: number, max: number): number {
    return Math.max(0, Math.min(max, Math.floor(troops)));
}

export function clampCityTroopsWithBaseMax(
    baseMax: number,
    troops: number,
    region?: RegionType | string | null,
): number {
    return clampTroopsToMax(troops, scaleCityBaseMaxTroops(baseMax, region));
}

export function clampCityTroopsForCityWithBaseMax(
    city: { type: CityType; buildingStyle?: string; region?: string; latitude: number; longitude: number },
    baseMaxForType: number,
    troops: number,
): number {
    return clampCityTroopsWithBaseMax(
        baseMaxForType,
        troops,
        city.buildingStyle || resolveCityCultureRegion(city),
    );
}

