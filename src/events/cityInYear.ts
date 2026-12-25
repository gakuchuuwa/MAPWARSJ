/**
 * 某一年这座据点存不存在：地图显示、世界地图、编辑器、出发地选城一律用它。
 *
 * 🔴 主人 2026-12-13：「所有据点都有一个起始年，只有到了起始年才会显示，就这么一套简单的逻辑」。
 *    起始年＝建城年表 `cityFoundedYears.ts`（史书首次提到、方圆 50 km 取最早）。没有别的条件：
 *    武将比据点早，是武将挂错了或起始年写错了，改数据，不在这里绕。
 * 不存在的城路照走（仍是路网节点），只是不显示、不能当任何落脚点。
 */
import { CITY_FOUNDED_YEAR } from '../data/cityFoundedYears';

/** 这一年这座城为什么不在（null = 在） */
export function cityAbsentReason(cityId: string, year: number): string | null {
    const founded = CITY_FOUNDED_YEAR[cityId];
    if (founded === undefined) return '没有起始年';
    return founded > year ? `从 ${founded} 年起才有，这一年（${year}）还没有` : null;
}

export function cityExistsInYear(cityId: string, year: number): boolean {
    return cityAbsentReason(cityId, year) === null;
}
