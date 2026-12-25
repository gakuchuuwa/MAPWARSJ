import { CityAssetManager } from '../../assets/CityAssetManager';
import type { City } from '../../types/core';

/** 据点旗面样式类（可能两个，空格隔开），口径见 CityAssetManager.cityFlagClass */
export function resolveCityFlagClass(city: City): string {
    return CityAssetManager.cityFlagClass(city.factionId, (city as City & { buildingStyle?: string }).buildingStyle ?? city.region);
}

/** 换掉旗面元素上的旗类 */
export function applyFlagClass(el: HTMLElement, flagClass: string): void {
    if (flagClass.split(' ').every((c) => el.classList.contains(c)) && (flagClass.includes('flag-culture-') || !el.className.includes('flag-culture-'))) return;
    el.classList.remove(...Array.from(el.classList).filter((c) => c.startsWith('flag-faction-') || c.startsWith('flag-culture-')));
    el.classList.add(...flagClass.split(' '));
}
