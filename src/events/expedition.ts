/**
 * 远征：中国名将组成的华夏大军，挨个文化打过去。世界规则与乱斗完全一样，只多下面这几条。
 * 🔴 [2026-12-29 主人令]
 *   · 「只合并正统王朝，别把农民起义等也合并进来」「还有北朝，五胡」并剔除建文、武周、郭周、姬周、南明、明郑、殷商、萧齐：16 家合成一家「华夏」（西汉、东汉 12-30 起各算一家），其余势力照旧独立登场；
 *     只在远征里合并，各家武将带的仍是本朝的兵，乱斗、历史、晋级赛的势力一家不动；
 *   · 五员名将带五万兵出征，兵不从城里抽；选将优先同势力（优先够 5 名将的，其次 4+1、3+2 搭配）；军团打光了换五员名将、再带五万，从最近的华夏据点出发，接着打同一座；
 *   · 「69个对手，轮番换，优先打对手的大城，中城，小城，城寨，打下就算完成目标，下一个文化」「有关隘要塞也行」：
 *     先后与乱斗找势力一样（PlayerQuestSystem.pickStyle62Pool），69 个都打过再从头轮，地图不重来；
 *   · 「就是要一步一步打过去」：沿路遇到别家的据点照打；打完就走，不回头守。
 */
import type { MeleeFaction, MeleeGeneral, MeleeRoster } from './meleeSeating';

export const HUAXIA = 'huaxia';
/** 合成华夏的 16 家正统王朝（已剔除建文、武周、郭周、姬周、南明、明郑、殷商、萧齐，改独立登场） */
export const HUAXIA_DYNASTIES: ReadonlySet<string> = new Set([
    'qin', 'han_d', 'donghan', 'caowei', 'shu', 'sunwu_d', 'xijin', 'dongjin', 'liusong', 'nan_liang', 'chen',
    'sui', 'tang', 'song', 'nansong', 'ming_d',
]);
/** 一支远征军的武将数与兵力 */
export const EXPEDITION_GENERALS = 5;
export const EXPEDITION_TROOPS = 50_000;
/** 挑目标的先后 */
const TARGET_RANK: Readonly<Record<string, number>> = { big_city: 0, medium_city: 1, small_city: 2, stockade: 3, pass: 4 };
/** 华夏的首都首选长安 */
const CAPITAL = 'city_changan';

export const inHuaxia = (factionId: string): string => (HUAXIA_DYNASTIES.has(factionId) ? HUAXIA : factionId);

/** 乱斗名册 → 远征名册：16 家并成一家，其余原样 */
export function toExpeditionRoster(base: MeleeRoster): MeleeRoster {
    const merged = [...base.factions.values()].filter((f) => HUAXIA_DYNASTIES.has(f.id));
    const generals = new Map<string, MeleeGeneral>();
    for (const [id, g] of base.generals) generals.set(id, HUAXIA_DYNASTIES.has(g.factionId) ? { ...g, factionId: HUAXIA } : g);
    const huaxia: MeleeFaction = {
        id: HUAXIA,
        culture: 'CENTRAL',
        generals: merged.flatMap((f) => f.generals.map((g) => generals.get(g.id)!)),
        legions: [...new Set(merged.flatMap((f) => f.legions))],
        seats: merged.flatMap((f) => f.seats),
        posts: merged.flatMap((f) => f.posts),
        refuges: [],
    };
    const factions = new Map([...base.factions].filter(([id]) => !HUAXIA_DYNASTIES.has(id)));
    factions.set(HUAXIA, huaxia);
    const usersOfLegion = new Map<string, string[]>();
    for (const [l, users] of base.usersOfLegion) usersOfLegion.set(l, [...new Set(users.map(inHuaxia))]);
    const kinOfCity = new Map([...base.kinOfCity].map(([c, kin]) => {
        const out = new Map<string, number>();
        for (const [f, w] of kin) out.set(inHuaxia(f), Math.max(w, out.get(inHuaxia(f)) ?? 0));
        return [c, out] as const;
    }));
    return { factions, generals, usersOfLegion, kinOfCity };
}

/** 16 家抽到的据点里挑一座当华夏的首都：先长安，再按城的大小；其余各家照旧 */
export function toExpeditionSeats(seats: ReadonlyMap<string, string>, typeOf: (cityId: string) => string | undefined): Map<string, string> {
    const ours = [...seats].filter(([f]) => HUAXIA_DYNASTIES.has(f)).map(([, c]) => c);
    const out = new Map([...seats].filter(([f]) => !HUAXIA_DYNASTIES.has(f)));
    const capital = ours.includes(CAPITAL) ? CAPITAL : [...ours].sort((a, b) => targetRank(typeOf(a)) - targetRank(typeOf(b)))[0];
    if (capital) out.set(HUAXIA, capital);
    return out;
}

function targetRank(type: string | undefined): number { return TARGET_RANK[type ?? ''] ?? 5; }

/** 一个文化里打哪座：大城 → 中城 → 小城 → 城寨 → 关隘要塞，同一档挑最近的 */
export function pickExpeditionCity<T extends { type: string }>(cities: readonly T[], km: (c: T) => number): T | null {
    return [...cities].sort((a, b) => targetRank(a.type) - targetRank(b.type) || km(a) - km(b))[0] ?? null;
}

/**
 * 远征五将选人：优先同势力，依次取 5 同势力 → 4+1 → 3+2 → 其余按同势力人数从多到少凑满。
 * 候选名单（idleExpeditionGenerals）已随机洗过，同一档里在各可选势力间等概率随机挑。
 */
export function pickExpeditionTeam(
    candidates: readonly string[],
    ownFaction: (generalId: string) => string | null | undefined,
    size = EXPEDITION_GENERALS,
    rng: () => number = Math.random,
): string[] {
    if (candidates.length <= size) return [...candidates];
    const byFaction = new Map<string, string[]>();
    for (const id of candidates) {
        const key = ownFaction(id) ?? '';
        let list = byFaction.get(key);
        if (!list) byFaction.set(key, list = []);
        list.push(id);
    }
    const groups = [...byFaction.values()];
    const pick = <T>(arr: readonly T[]): T => arr[Math.min(arr.length - 1, Math.floor(rng() * arr.length))];

    // 1. 优先够 5 个名将的同势力（5）
    const full = groups.filter((g) => g.length >= size);
    if (full.length) return pick(full).slice(0, size);

    // 2. 4 + 1 搭配（优先配恰好 1 人的势力）
    const fours = groups.filter((g) => g.length >= size - 1);
    if (fours.length && groups.length >= 2) {
        const main = pick(fours);
        const others = groups.filter((g) => g !== main);
        const exact = others.filter((g) => g.length === 1);
        const partner = pick(exact.length ? exact : others);
        return [...main.slice(0, size - 1), ...partner.slice(0, 1)];
    }

    // 3. 3 + 2 搭配（优先配恰好 2 人的势力）
    const threes = groups.filter((g) => g.length >= size - 2);
    const twosPlus = groups.filter((g) => g.length >= 2);
    const validThrees = threes.filter((g) => twosPlus.some((o) => o !== g));
    if (validThrees.length) {
        const main = pick(validThrees);
        const others = twosPlus.filter((g) => g !== main);
        const exact = others.filter((g) => g.length === 2);
        const partner = pick(exact.length ? exact : others);
        return [...main.slice(0, size - 2), ...partner.slice(0, 2)];
    }

    // 4. 兜底：按同势力人数从多到少凑满
    const ordered = [...groups].sort((a, b) => b.length - a.length);
    const team: string[] = [];
    for (const g of ordered) {
        for (const id of g) {
            team.push(id);
            if (team.length >= size) return team;
        }
    }
    return team;
}
