/**
 * 围栏编辑器存下的自定义样式 —— **按「分类」取**（主人 2026-10-02：「我要改的是这一类，不是这一城」）。
 *
 * 分类 = **建筑风格 × 形制**，键写成 `STYLE|shape`，例：`ASIA|round`（东亚·圆城）、`SLAV|oval`（东北欧·椭圆山脊堡）。
 *  · 建筑风格 = 游戏里 `resolveCityDeBuildingStyle` 解出来的那一个（16 母体或 YURT 毡帐营地）；
 *  · 形制 = 城寨按据点哈希掷出的六形制之一（square / round / octagon / rect / oval / trapezoid）。
 * 一个自定义样式的 `applyTo` 里存若干分类键；同一分类被多套样式认领时，**最后保存的那套**生效。
 * 游戏取样式只许走这里，**不再按据点 id**（`stockadeWallStyles.ts` 里自动生成的 `pickStockadeWallStyle(cityId)` 作废不用）。
 */
import { STOCKADE_WALL_STYLES, type StockadeWallStyle } from './stockadeWallStyles';
import { STOCKADE_SHAPE_KEYS, STOCKADE_FENCE_SETS, getStockadeFenceSetByStyle, resolveStockadeShapeByFence, deHashString, type StockadeFenceKey } from '../systems/cityWallShared';
import { timberAvailabilityAt } from '../world/environment/forestModel';
import { getWonderGateYear } from './wonderFoundedYears';

/** 城寨栅栏按年代、当地木料挑选的上下文；战略地图与战术攻城战对同一座城必须传同样的参数，才画同一套。 */
export function stockadeFenceCtx(cityId: string, lat?: number | null, lng?: number | null, year: number | null = getWonderGateYear()) {
    const timber = lat != null && lng != null ? timberAvailabilityAt(lat, lng, year ?? 0) : null;
    return { seed: cityId, year, timber };
}

export const STOCKADE_SHAPE_ORDER = ['square', 'round', 'octagon', 'rect', 'oval', 'trapezoid'] as const;
export type StockadeShapeName = typeof STOCKADE_SHAPE_ORDER[number];

export const stockadeCategoryKey = (deStyle: string, shape: string): string => `${deStyle}|${shape}`;

/** 这一类（建筑风格 × 形制）有没有被指派自定义围栏；shapeIndex 即游戏里 `哈希 % 6` 掷出的形制序号（0~5）。 */
export function pickStockadeWallStyleByCategory(deStyle: string | null | undefined, shapeIndex: number): StockadeWallStyle | null {
    if (!deStyle) return null;
    const key = stockadeCategoryKey(deStyle, STOCKADE_SHAPE_ORDER[shapeIndex] ?? '');
    for (let i = STOCKADE_WALL_STYLES.length - 1; i >= 0; i--) {
        if (STOCKADE_WALL_STYLES[i].applyTo.includes(key)) return STOCKADE_WALL_STYLES[i];
    }
    return null;
}

/**
 * 城寨最终用哪套栅栏材质 —— 与战略地图 TerritorySystem.buildDeStockadeStackHtml 同一顺序：
 *   ① 据点单独指定的材质（stockadeFence），否则按 **66 种建筑风格**（buildingStyle）取；② 形制（单独指定或按据点哈希）照材质落定；
 *   ③ 这一类（建筑风格 × 形制）在围栏编辑器里存过自定义样式 → 用样式里的材质。
 * 🔴 [2026-10-18 主人令「这四种安排给 66 个建筑风格，不要分给 16 个」] builtin 默认值改按 buildingStyle（66）查，
 *    deStyle（16 母体）只用于自定义样式分类键与兜底。
 * 战术模式攻城战据此选城墙，保证与战略地图画的是同一套（2026-10-05 主人令「请修复」）。
 */
export function resolveStockadeFenceKey(
    cityId: string,
    deStyle: string,
    explicitShape?: string | null,
    explicitFence?: StockadeFenceKey | null,
    buildingStyle?: string | null,
    fenceCtx?: ReturnType<typeof stockadeFenceCtx>,
): StockadeFenceKey {
    const builtin = (explicitFence && STOCKADE_FENCE_SETS[explicitFence])
        ? STOCKADE_FENCE_SETS[explicitFence]
        : getStockadeFenceSetByStyle(buildingStyle || deStyle, fenceCtx);
    const keys = STOCKADE_SHAPE_KEYS as readonly string[];
    const baseIdx = explicitShape && keys.includes(explicitShape) ? keys.indexOf(explicitShape) : deHashString(cityId + '|stockade_wall_shape') % 6;
    const shapeIdx = keys.indexOf(resolveStockadeShapeByFence(keys[baseIdx] as any, builtin.key));
    const custom = pickStockadeWallStyleByCategory(deStyle, shapeIdx < 0 ? baseIdx : shapeIdx);
    return custom ? custom.material : builtin.key;
}
