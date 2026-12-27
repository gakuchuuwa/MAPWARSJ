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
