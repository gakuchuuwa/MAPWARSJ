/**
 * 每次开局，玩家先把这几家各跟一次，都跟过了才按文化轮。
 * 🔴 [2026-12-30 主人令「乱斗模式，每次开局。玩家优先找以下势力……然后再从文化中找」] 名单是主人列的，其中刘汉当天拆成西汉、东汉，两家都算；同日又令加成吉思汗的蒙古和满清，再加契丹辽、女真金、党项夏、蒙元（和成吉思汗的蒙古是两家），共十六家。
 */
export const MELEE_LEAD_FACTIONS: readonly string[] = ['tang', 'han_d', 'donghan', 'ming_d', 'song', 'caowei', 'qin', 'nansong', 'shu', 'sunwu_d', 'menggu_d', 'manzhou_d', 'liao_d', 'dajin', 'dangxiang', 'yuan_d'];

/** 还没跟过的几家里随机一家；上次选中的那家还没跟成，就接着找它。ready：眼下找得到人的势力 */
export function pickLeadFaction(
    ready: ReadonlySet<string>,
    joined: ReadonlySet<string>,
    heading: string | null,
    rand: () => number = Math.random,
): string | null {
    const left = MELEE_LEAD_FACTIONS.filter((f) => ready.has(f) && !joined.has(f));
    if (heading && left.includes(heading)) return heading;
    return left[Math.floor(rand() * left.length)] ?? null;
}

/**
 * 乱斗：文化轮到以后，在这个文化里挑一位武将去跟。
 * 🔴 [2026-12-27 主人令「没有必要每个势力都跟一次，但是每个军团应该都有机会」「优先名将，优先每个军团」]
 *   · 只在没跟过的军团里挑，这个文化的军团都跟过了从头再来；
 *   · 里面有名将就在名将里随机一位，没有名将才在普将里随机；不看是哪家势力。
 */
export interface MeleeCandidate {
    generalId: string;
    legion: string;
    famous: boolean;
}

export function pickMeleeGeneral<T extends MeleeCandidate>(
    pool: readonly T[],
    joinedLegions: Set<string>,
    rand: () => number = Math.random,
): T | null {
    let left = pool.filter((x) => !joinedLegions.has(x.legion));
    if (!left.length) {
        for (const x of pool) joinedLegions.delete(x.legion);
        left = [...pool];
    }
    const famous = left.filter((x) => x.famous);
    const picks = famous.length ? famous : left;
    return picks[Math.floor(rand() * picks.length)] ?? null;
}
