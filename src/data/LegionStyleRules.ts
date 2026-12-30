/**
 * 军团三排的硬规则（2026-12-30 主人：「三排必须是兵，不能是英雄。军团样式不能一样。列出哪个士兵兵模没有套用」「只有士兵和英雄」）。
 * 编辑器「检查军团」、保存拦截、命令行 `npm run legion:style-check` 共用这一份，别处不另写判据。
 */
import { DE_UNIT_SOURCE_TYPE } from './deUnitSourceTypes';

export interface StyledLegion { name: string; slots: readonly { type: string }[] }

/** 是不是英雄：只分士兵和英雄，英雄＝DE 出处为 hero 或 id 以 hero_ 开头 */
export function isHeroUnit(unitId: string): boolean {
    return DE_UNIT_SOURCE_TYPE[unitId] === 'hero' || unitId.startsWith('hero_');
}

/** 三排里的英雄 */
export function heroRowsOf(legion: StyledLegion): { row: string; unitId: string }[] {
    return legion.slots.flatMap((s, i) => isHeroUnit(s.type) ? [{ row: ['前排', '中排', '后排'][i] ?? `第${i + 1}排`, unitId: s.type }] : []);
}

/** 军团样式：三排兵模图的组合。只换先后、人数或阵型，看上去仍是同一批兵，算一样 */
export function legionStyleKey(legion: StyledLegion, spriteOf: (unitId: string) => string): string {
    return legion.slots.map(s => spriteOf(s.type)).sort().join('|');
}

/** 样式一样的军团，按组返回 */
export function sameStyleGroups<T extends StyledLegion>(legions: readonly T[], spriteOf: (unitId: string) => string): T[][] {
    const groups = new Map<string, T[]>();
    for (const l of legions) {
        const key = legionStyleKey(l, spriteOf);
        const g = groups.get(key);
        if (g) g.push(l); else groups.set(key, [l]);
    }
    return [...groups.values()].filter(g => g.length > 1);
}
