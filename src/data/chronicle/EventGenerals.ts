import data from './EventGenerals.generated.json';

// 只记录事件可证的在场区间，不把首末战年份当成出生和死亡年份。
export interface EventGeneral {
    generalId: string;
    generalName: string;
    /** 事件表原文里的称呼；没有名字、显示成「势力＋武将」的才有 */
    sourceName?: string;
    factionId?: string;
    cityId?: string;
    from: number;
    to: number;
    generic?: boolean;
    battlefield?: boolean;
    /** 专属立绘；不填＝用同文化通用立绘 */
    portrait?: string;
    eliteName?: string;
    eliteTier?: 0 | 1 | 2 | 3 | 4;
    changes?: { year: number; factionId: string }[];
}

export const eventGenerals: readonly EventGeneral[] = data as readonly EventGeneral[];
export const eventGeneralById = new Map(eventGenerals.map(g => [g.generalId, g]));

export function eventFactionAt(id: string, year: number | null): string | undefined {
    const entry = eventGeneralById.get(id);
    let faction = entry?.factionId;
    if (year != null && entry?.changes) {
        for (const change of entry.changes) {
            if (change.year > year) break;
            faction = change.factionId;
        }
    }
    return faction;
}
