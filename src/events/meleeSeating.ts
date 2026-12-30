/**
 * 乱斗开局摆位（纯计算，不碰地图）。
 * 🔴 [2026-12-27 主人令「可以，按这个方案执行」] 方案见 docs/02-design/乱斗模式方案-2026-12-27.md。
 *
 * 登场＝势力在战略地图上占着据点；和玩家跟没跟它无关。
 *   · 一家势力有多座相关据点；每局所有势力都登场，各绑定一座；
 *   · 几家争一座城，占比＝占据年数 × 名气；哪家会因此没座就重抽；
 *     🔴 [2026-12-28 主人「做，按占据年数和名气来改」]
 *   · 符合历史在先：不论大小势力都先回自己的国都或起家地，不为填满大城把谁调离国都；
 *     在这个前提下按 大城 → 中城 → 小城 → 城寨 排：国都不止一座的先去高一档的；国都被别家占着的，按这个先后去它史上真占过的据点，只短短占过的、只是邻近的排最后；
 *   · 知名势力先占知名据点：十员武将以上或名将三员以上的，只要史上的国都里有大城、中城，就尽量让它落在那里；占着那座城的别家另有国都可去的，让一让（lift）；
 *     🔴 [2026-12-30 主人「先看看知名势力是不是会分到大的据点」「既是知名据点，又是知名势力……更加符合历史，也游戏合理」]
 *   · 固定绑定（MELEE_PINNED_SEATS）：28 家知名势力与代表据点开局直接锁死，整局不变，别家不再争；长安、洛阳、金陵、安阳等多朝古都继续轮换。
 *     🔴 [2026-12-30 主人「要不然把据点和势力直接绑定吧」并逐条拍板名单]
 *     关隘要塞不拿来安置势力，除非它本就是这家的国都，或别无去处；空着的各派一员史上有关的武将去守（rollMeleePassGuards）；
 *     🔴 [2026-12-29 主人「改，小势力先回国都」「给每个势力安排据点的问题上，我建议，优先大城，然后中城，然后小城，城寨。要符合历史」]
 *   · 其余据点也都归一家与它有关系的在场势力，没有无主的、没有归不相干势力的；
 *   · 没有名字的武将不登场（namelessGenerals），一家全是这样的，这家也不登场。
 * 🔴 [2026-12-28 主人「应该是一个势力有多个相关据点……每个据点都可以安排势力。不可能有没有势力的据点」]
 */
import { CITIES_V2 } from '../data/cities_v2';
import { FACTION_GENERALS, getDefaultCityFactionId, getGeneralOwnLegionName, type FactionGeneral } from '../data/FactionGenerals';
import { FACTION_COMPOSITIONS } from '../data/FactionCompositions';
import { getFactionCultureAt } from '../data/FactionCulture';
import { getGeneralCulture } from '../data/GeneralCulture';
import { getGeneralProfile } from '../data/general-skills/profiles';
import { CHRONICLE_CITY_OWNERSHIP } from '../data/chronicle/ChronicleCityOwnership';
import { FACTION_SPAN } from '../data/FactionLifeYears';
import { MELEE_FACTION_LANDS, MELEE_FACTION_SEATS, MELEE_HOMELAND_SKIPS } from '../data/meleeFactionSeats';
import { MELEE_PASS_GUARDS } from '../data/meleePassGuards';
import { MELEE_EXTRA_YEARS } from '../data/meleeSeatYears';
import { isNamelessGeneralName } from '../data/namelessGenerals';
import { getLegionNameOfGeneral } from '../types/CultureFormations';

/**
 * 固定绑定的势力 ↔ 代表据点（28 家）：开局直接锁死，整局不变，别家不再争。
 * 长安、洛阳、金陵、安阳等多朝古都留给其余建都势力每局轮换。
 * 🔴 [2026-12-30 主人拍板名单；替代旧 FAVOURED_SEATS 加权偏置]
 */
export const MELEE_PINNED_SEATS: Readonly<Record<string, string>> = {
    // 十六家主角（9 家；另 5 家已天然 100% 固定，秦国、曹魏留多朝古都轮换）
    tang: 'city_taiyuan',              // 李唐 → 晋阳
    han_d: 'city_hanzhong',            // 西汉 → 南郑（汉中）
    donghan: 'city_nanyang',           // 东汉 → 宛城（南阳）
    shu: 'city_chengdu',               // 蜀汉 → 成都
    sunwu_d: 'city_wuchang',           // 孙吴 → 武昌
    song: 'city_bianliang',            // 北宋 → 开封
    ming_d: 'city_beijing',            // 朱明 → 北京
    manzhou_d: 'city_shenyang',        // 满清 → 沈阳
    yuan_d: 'city_shangdu',            // 蒙元 → 上都
    // 中国及周边（4 家）
    zhao: 'city_handan',               // 赵国 → 邯郸
    tuoba: 'city_datong',              // 拓跋魏 → 大同
    tubo: 'city_luoxie',               // 吐蕃 → 逻些
    gaogouli: 'city_pyongyang',        // 高句丽 → 平壤
    // 外国知名势力（15 家）
    yinggelan: 'city_lundun',          // 英格兰 → 伦敦
    gaolu: 'city_bali',                // 法兰西 → 巴黎
    falanji: 'city_lier',              // 法兰克 → 里尔
    habusibao: 'city_weiyeena',        // 哈布斯堡 → 维也纳
    baizanting: 'city_junshitandingbao', // 拜占庭 → 君士坦丁堡
    luoma_diguo: 'city_milan',         // 罗马帝国 → 米兰
    osman: 'city_buersa',              // 奥斯曼 → 布尔萨
    xixiliwangguo: 'city_palermo',     // 西西里 → 巴勒莫
    kasidiliya: 'city_seville',        // 卡斯蒂利亚 → 塞维利亚
    womaya: 'city_damasikusi',         // 倭马亚 → 大马士革
    mowoer: 'city_agela',              // 莫卧儿帝国 → 阿格拉
    yashu: 'city_niniwei',             // 亚述 → 尼尼微
    abasi: 'city_bageda',              // 阿拔斯 → 巴格达
    aqimeinide: 'city_bosibolisi',     // 阿契美尼德 → 波斯波利斯
    ansxi: 'city_hamadan',             // 安息帝国 → 哈马丹
};
/** 安排绑定据点的先后；战术上的大小另有 CITY_CONFIG */
const SEAT_RANK: Readonly<Record<string, number>> = { big_city: 0, medium_city: 1, small_city: 2, stockade: 3, pass: 4 };
/** 归属表里查不到年数时，按与据点的关系当几年算 */
const BOND_YEARS = { 1: 1, 2: 3, 3: 6 } as const;
/** 这么多员武将以上算大势力，只落在自己的起家地或国都，没有退路 */
const MAJOR_GENERALS = 10;
/** 武将不到十员、名将有这么多的，也算知名势力 */
const KNOWN_FAMOUS = 3;
/** 占的年数不到这家占得最久那处的几分之一，算只短短占过 */
const BRIEF_HOLD = 3;
/** 归属表没有写终点的，算到这一年 */
const LAST_YEAR = 1900;

export interface MeleeGeneral {
    id: string;
    factionId: string;
    /** 史上的老家 */
    homeCityId: string | null;
    legion: string;
    famous: boolean;
}

export interface MeleeFaction {
    id: string;
    culture: string;
    generals: MeleeGeneral[];
    /** 用到的军团，第一个是用得最多的 */
    legions: string[];
    /** 国都或起家地：关系最近的那一档据点 */
    seats: { cityId: string; weight: number }[];
    /** 史上据守过或占得够久的据点，国都在内。大势力只有国都 */
    posts: { cityId: string; weight: number }[];
    /** 退路：国都都被别家占了才去。据守过、占得够久的从大城排到城寨，再是只短短占过的，最后是只是邻近的；大势力没有退路，必回本家 */
    refuges: string[];
}

export interface MeleeRoster {
    factions: Map<string, MeleeFaction>;
    generals: Map<string, MeleeGeneral>;
    /** 军团 → 用它的势力 */
    usersOfLegion: Map<string, string[]>;
    /** 据点 → 与它有关系的势力和权重：国都、据守过或邻近的、驻过武将的、史实归属的 */
    kinOfCity: Map<string, Map<string, number>>;
}

const CITY_BY_ID = new Map(CITIES_V2.map((c) => [c.id, c]));

/** 据点 → 各家占据过多少年：历年归属表，加上补充表 */
function yearsHeld(cityId: string): Map<string, number> {
    const held = new Map<string, number>();
    const add = (f: string, years: number): void => { if (years > 0 && !MELEE_HOMELAND_SKIPS[f]?.includes(cityId)) held.set(f, (held.get(f) ?? 0) + years); };
    const rows = CHRONICLE_CITY_OWNERSHIP[cityId] ?? [];
    rows.forEach(([year, f], i) => {
        const span = FACTION_SPAN[f];
        add(f, Math.min(rows[i + 1]?.[0] ?? LAST_YEAR, span?.end ?? LAST_YEAR) - Math.max(year, span?.start ?? year));
    });
    for (const [f, from, to] of MELEE_EXTRA_YEARS[cityId] ?? []) add(f, to - from);
    return held;
}

/** 名气：名将五员以上 6，有名将 3，没有名将 1 */
function fameOf(list: readonly MeleeGeneral[]): number {
    const n = list.filter((g) => g.famous).length;
    return n >= 5 ? 6 : n ? 3 : 1;
}

function push<K, V>(m: Map<K, V[]>, k: K, v: V): void {
    const list = m.get(k);
    if (list) list.push(v);
    else m.set(k, [v]);
}

function rankByCount(items: readonly string[]): string[] {
    const n = new Map<string, number>();
    for (const x of items) n.set(x, (n.get(x) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1]).map((x) => x[0]);
}

export function buildMeleeRoster(): MeleeRoster {
    const generals = new Map<string, MeleeGeneral>();
    const byFaction = new Map<string, MeleeGeneral[]>();
    for (const [block, entry] of Object.entries(FACTION_GENERALS)) {
        const list: readonly FactionGeneral[] = Array.isArray(entry) ? entry : [entry as FactionGeneral];
        for (const g of list) {
            // 没有名字的武将不登场；一家全是这样的，这家也不登场
            if (generals.has(g.generalId) || isNamelessGeneralName(g.generalName)) continue;
            const factionId = g.factionId ?? block;
            const rec: MeleeGeneral = {
                id: g.generalId,
                factionId,
                homeCityId: g.cityId && CITY_BY_ID.has(g.cityId) ? g.cityId : null,
                legion: getLegionNameOfGeneral(factionId, g.generalId) ?? getGeneralOwnLegionName(g.generalId)
                    ?? FACTION_COMPOSITIONS[factionId]?.legionName ?? '',
                famous: getGeneralProfile(g.generalId)?.tier === 'famous',
            };
            generals.set(rec.id, rec);
            push(byFaction, factionId, rec);
        }
    }
    const heldBy = new Map(CITIES_V2.map((c) => [c.id, yearsHeld(c.id)]));
    const refugesOf = new Map<string, { cityId: string; years: number }[]>();
    for (const [cityId, held] of heldBy) for (const [f, years] of held) push(refugesOf, f, { cityId, years });
    const weightOf = (f: string, cityId: string, bond: 1 | 2 | 3): number => {
        return Math.max(heldBy.get(cityId)?.get(f) ?? 0, BOND_YEARS[bond]) * fameOf(byFaction.get(f) ?? []);
    };
    const factions = new Map<string, MeleeFaction>();
    const usersOfLegion = new Map<string, string[]>();
    for (const [id, list] of byFaction) {
        const homes = list.map((g) => g.homeCityId).filter((c): c is string => !!c);
        const known = (MELEE_FACTION_SEATS[id] ?? []).filter(([c]) => CITY_BY_ID.has(c));
        const listed: (readonly [string, 1 | 2 | 3])[] = known.length ? [...known] : [...new Set(homes)].map((c) => [c, 3] as const);
        if (!listed.length) continue;
        const top = Math.max(...listed.map((s) => s[1]));
        const seats = listed.filter((s) => s[1] === top);
        const lesser = listed.filter((s) => s[1] < top);
        // 候选只有一座的小势力，驻过武将的据点也能退守
        if (listed.length === 1) for (const c of new Set(homes)) if (c !== listed[0][0]) lesser.push([c, 2]);
        const major = list.length >= MAJOR_GENERALS;
        const held = major ? [] : refugesOf.get(id) ?? [];
        const longest = Math.max(0, ...held.map((x) => x.years));
        const bondOf = new Map(lesser);
        // 列在表里据守过的，和占得够久的，才按大城到城寨排先后；只短短占过的、只是邻近的，留作最后的退路
        const heldHere = major ? [] : [...lesser.filter((s) => s[1] > 1).map((s) => s[0]), ...held.filter((x) => x.years * BRIEF_HOLD >= longest).map((x) => x.cityId)];
        const posts = [
            ...seats.map(([cityId, bond]) => ({ cityId, weight: weightOf(id, cityId, bond) })),
            ...[...new Set(heldHere)].filter((c) => !seats.some((s) => s[0] === c)).map((cityId) => ({ cityId, weight: weightOf(id, cityId, bondOf.get(cityId) ?? 1) })),
        ];
        const fallback = major ? [] : [
            ...posts.slice(seats.length).sort((a, b) => seatRank(a.cityId) - seatRank(b.cityId) || b.weight - a.weight).map((x) => x.cityId),
            ...[...held].sort((a, b) => b.years - a.years).map((x) => x.cityId),
            ...lesser.map((s) => s[0]),
        ];
        const legions = rankByCount(list.map((g) => g.legion).filter(Boolean));
        factions.set(id, {
            id,
            culture: String(getFactionCultureAt(id, null) ?? rankByCount(list.map((g) => String(getGeneralCulture(g.id) ?? '')))[0] ?? ''),
            generals: list,
            legions,
            seats: seats.map(([cityId, bond]) => ({ cityId, weight: weightOf(id, cityId, bond) })),
            posts,
            refuges: [...new Set(fallback)].filter((c) => !seats.some((s) => s[0] === c)),
        });
        for (const l of legions) push(usersOfLegion, l, id);
    }
    const kinOfCity = new Map<string, Map<string, number>>();
    const relate = (cityId: string, factionId: string | null | undefined, weight: number): void => {
        if (!factionId || !factions.has(factionId)) return;
        const kin = kinOfCity.get(cityId) ?? new Map<string, number>();
        kinOfCity.set(cityId, kin.set(factionId, Math.max(weight, kin.get(factionId) ?? 0)));
    };
    for (const f of factions.values()) {
        for (const s of f.seats) relate(s.cityId, f.id, s.weight);
        for (const c of f.refuges) relate(c, f.id, weightOf(f.id, c, MELEE_FACTION_SEATS[f.id]?.find((s) => s[0] === c)?.[1] ?? 1));
        for (const g of f.generals) if (g.homeCityId) relate(g.homeCityId, f.id, weightOf(f.id, g.homeCityId, 2));
        for (const c of MELEE_FACTION_LANDS[f.id] ?? []) relate(c, f.id, weightOf(f.id, c, 2));
    }
    for (const c of CITIES_V2) for (const f of [c.factionId, getDefaultCityFactionId(c.id)]) if (f) relate(c.id, f, weightOf(f, c.id, 1));
    return { factions, generals, usersOfLegion, kinOfCity };
}

export function hasFamousGeneral(f: MeleeFaction): boolean {
    return f.generals.some((g) => g.famous);
}

/** 知名势力：武将十员以上，或名将三员以上 */
export function isKnownFaction(f: MeleeFaction): boolean {
    return f.generals.length >= MAJOR_GENERALS || f.generals.filter((g) => g.famous).length >= KNOWN_FAMOUS;
}

type Rand = () => number;

function shuffled<T>(items: readonly T[], rand: Rand): T[] {
    const a = [...items];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

/** 按权重排出先后：权重大的更容易排前 */
export function weightedOrder<T>(items: readonly T[], weight: (x: T) => number, rand: Rand = Math.random): T[] {
    return items
        .map((x) => ({ x, k: -Math.log(1 - rand()) / Math.max(1e-6, weight(x)) }))
        .sort((a, b) => a.k - b.k)
        .map((r) => r.x);
}

function seatRank(cityId: string): number {
    return SEAT_RANK[CITY_BY_ID.get(cityId)?.type ?? ''] ?? 4;
}

/**
 * 抽这一局各家绑定的据点：每家都有一座，互不相同。
 *   · 先给每家都安排一座；
 *   · 几家争的城，从大到小一座座按「占据年数 × 名气」抽归谁；会让哪家没座的，换一家再抽；
 *   · 国都空出来了、人却还在退路上的，回国都；退到别家国都里的，正主要回来就让位、另找去处；
 *   · 知名势力没落在大城、中城的，占着它国都的别家另有国都可去就让一让；大城、中城都排不开的，小城再照样排一遍；
 *   · 还空着的据点，从大城、中城、小城到城寨，依次找落在低一档据点的势力补上（关隘要塞算最低一档，空着就空着）：
 *     先找国都被占、又占过这里的，再找这里本就是它另一座国都的，大势力最后。在国都的不会因此离开国都。
 */
export function rollMeleeSeats(roster: MeleeRoster, rand: Rand = Math.random): Map<string, string> {
    const { factions } = roster;
    let seatOf = new Map<string, string>();
    let holderOf = new Map<string, string>();
    const settled = new Set<string>();
    const pinnedFaction = new Set<string>();
    const pinnedCity = new Set<string>();
    const settle = (f: string, cityId: string): void => { holderOf.set(cityId, f); seatOf.set(f, cityId); };
    for (const [f, cityId] of Object.entries(MELEE_PINNED_SEATS)) {
        if (!factions.has(f) || !CITY_BY_ID.has(cityId)) continue;
        settle(f, cityId);
        settled.add(cityId);
        pinnedFaction.add(f);
        pinnedCity.add(cityId);
    }
    const wanting = new Map<string, { f: string; w: number }[]>();
    const wishes = new Map<string, string[]>();
    for (const f of factions.values()) {
        if (pinnedFaction.has(f.id)) continue;
        const avail = f.seats.filter((s) => !pinnedCity.has(s.cityId));
        for (const s of avail) push(wanting, s.cityId, { f: f.id, w: s.weight });
        wishes.set(f.id, weightedOrder(avail, (s) => s.weight, rand).map((s) => s.cityId).sort((a, b) => seatRank(a) - seatRank(b)));
    }

    /** withRefuge：国都都排不开时，才许去退路 */
    const trySeat = (f: string, seen: Set<string>, withRefuge = false): boolean => {
        for (const cityId of withRefuge ? [...wishes.get(f)!, ...factions.get(f)!.refuges] : wishes.get(f)!) {
            if (settled.has(cityId) || seen.has(cityId)) continue;
            seen.add(cityId);
            const holder = holderOf.get(cityId);
            if (holder === undefined || (!pinnedFaction.has(holder) && trySeat(holder, seen, withRefuge))) { settle(f, cityId); return true; }
        }
        return false;
    };
    for (const f of shuffled([...factions.keys()].filter((x) => !pinnedFaction.has(x)), rand).sort((a, b) => wishes.get(a)!.length - wishes.get(b)!.length)) {
        if (!trySeat(f, new Set())) trySeat(f, new Set(), true);
    }

    const isMajor = (f: string): boolean => factions.get(f)!.generals.length >= MAJOR_GENERALS;
    // 只有一家想要的城，照它在这家几座国都里的占比决定抽不抽，免得每局都把它拉去；小势力的国都是大城、中城的，必抽，不空着
    const drawn = (c: string, w: readonly { f: string; w: number }[]): boolean => w.length > 1 || (!isMajor(w[0].f) && seatRank(c) <= 1)
        || rand() * factions.get(w[0].f)!.seats.filter((s) => !pinnedCity.has(s.cityId)).reduce((n, s) => n + s.weight, 0) < w[0].w;
    const contested = shuffled([...wanting].filter(([c, w]) => !pinnedCity.has(c) && (seatRank(c) < 3 ? drawn(c, w) : w.length > 1)).map((x) => x[0]), rand)
        .sort((a, b) => seatRank(a) - seatRank(b));
    for (const cityId of contested) {
        for (const { f } of weightedOrder(wanting.get(cityId)!, (x) => x.w, rand)) {
            const old = seatOf.get(f)!;
            if (old !== cityId && settled.has(old)) continue;
            const before = [new Map(seatOf), new Map(holderOf)];
            const holder = holderOf.get(cityId);
            settled.add(cityId);
            if (old !== cityId) {
                holderOf.delete(old);
                settle(f, cityId);
            }
            if (old === cityId || holder === undefined || trySeat(holder, new Set()) || trySeat(holder, new Set(), true)) break;
            settled.delete(cityId);
            [seatOf, holderOf] = before;
        }
    }

    const atHome = (f: string): boolean => factions.get(f)!.seats.some((s) => s.cityId === seatOf.get(f));
    /** 给没有据点的 f 找地方：空着的，或外客占着、外客又另有去处的；在自己国都的不动 */
    const place = (f: string, cities: readonly string[], seen: Set<string>): boolean => {
        for (const c of cities) {
            if (pinnedCity.has(c) || seen.has(c)) continue;
            seen.add(c);
            const guest = holderOf.get(c);
            if (guest !== undefined && (pinnedFaction.has(guest) || atHome(guest) || !place(guest, [...wishes.get(guest)!, ...factions.get(guest)!.refuges], seen))) continue;
            settle(f, c);
            return true;
        }
        return false;
    };
    /** 返回有没有人搬动 */
    const goHome = (): boolean => {
        let any = false;
        for (let moved = true; moved;) {
            moved = false;
            for (const f of shuffled([...factions.keys()].filter((x) => !pinnedFaction.has(x) && !atHome(x)), rand)) {
                if (atHome(f)) continue;
                const before = [new Map(seatOf), new Map(holderOf)];
                holderOf.delete(seatOf.get(f)!);
                if (place(f, wishes.get(f)!, new Set())) moved = any = true;
                else [seatOf, holderOf] = before;
            }
        }
        return any;
    };
    goHome();

    /** 让 f 去自己不低于 worst 档的国都；占着的那家得另有国都可去：知名势力同样不许低于这一档，别家不限、从低一档的去起，但不许反过来挤走知名势力；固定绑定的不动 */
    const known = (f: string): boolean => isKnownFaction(factions.get(f)!);
    const lift = (f: string, worst: number, seen: Set<string>): boolean => {
        for (const c of worst > 2 ? [...wishes.get(f)!].reverse() : wishes.get(f)!) {
            if (pinnedCity.has(c) || seatRank(c) > worst || seen.has(c)) continue;
            seen.add(c);
            const holder = holderOf.get(c);
            if (holder !== undefined && (pinnedFaction.has(holder) || (known(holder) && !known(f)) || !lift(holder, known(holder) ? worst : 4, seen))) continue;
            settle(f, c);
            return true;
        }
        return false;
    };
    /** 知名势力排进大城、中城，排不开的进小城；返回有没有人搬动 */
    const liftKnown = (): boolean => {
        let any = false;
        for (const worst of [1, 2]) {
            const low = [...factions.values()].filter((f) => !pinnedFaction.has(f.id) && known(f.id) && seatRank(seatOf.get(f.id)!) > worst);
            const best = (f: MeleeFaction): number => Math.max(0, ...f.seats.filter((s) => !pinnedCity.has(s.cityId) && seatRank(s.cityId) <= worst).map((s) => s.weight));
            for (const f of weightedOrder(low.filter((x) => best(x) > 0), best, rand)) {
                const before = [new Map(seatOf), new Map(holderOf)];
                holderOf.delete(seatOf.get(f.id)!);
                if (lift(f.id, worst, new Set())) any = true;
                else [seatOf, holderOf] = before;
            }
        }
        return any;
    };
    liftKnown();

    const past = new Map<string, { f: string; w: number }[]>();
    for (const f of factions.values()) if (!pinnedFaction.has(f.id)) for (const p of f.posts) if (!pinnedCity.has(p.cityId)) push(past, p.cityId, { f: f.id, w: p.weight });
    const movable: ((f: string) => boolean)[] = [(f) => !isMajor(f) && !atHome(f), (f) => !isMajor(f), () => true];
    /** 给空据点找一家补上：直接从低一档的调来，或让同档的过来、再给它腾出的那座找人 */
    const fill = (cityId: string, rank: number, may: (f: string) => boolean, seen: Set<string>): boolean => {
        const able = weightedOrder(past.get(cityId) ?? [], (x) => x.w, rand).map((x) => x.f)
            .filter((f) => !pinnedFaction.has(f) && !seen.has(f) && may(f)
                && (!atHome(f) || factions.get(f)!.seats.some((s) => s.cityId === cityId)));
        const lower = able.find((f) => seatRank(seatOf.get(f)!) > rank);
        if (lower) {
            holderOf.delete(seatOf.get(lower)!);
            settle(lower, cityId);
            return true;
        }
        for (const f of able) {
            const old = seatOf.get(f)!;
            if (seen.has(f) || settled.has(old) || seatRank(old) !== rank) continue;
            seen.add(f);
            if (fill(old, rank, may, seen)) { settle(f, cityId); return true; }
        }
        return false;
    };
    // 有人回了国都，他腾出的那座又可能是空的大城，要再补一遍，补到没人再搬
    for (let round = 0; round < 10; round++) {
        for (let rank = 0; rank < 4; rank++) {
            for (const may of movable) {
                for (const c of shuffled([...past.keys()].filter((x) => seatRank(x) === rank && !holderOf.has(x)), rand)) fill(c, rank, may, new Set());
            }
        }
        const home = goHome();
        if (!liftKnown() && !home) break;
    }
    return seatOf;
}

/**
 * 没有势力落脚的关隘要塞，各派一员武将去守，关隘归他所属的势力。返回 据点 → 武将。
 *   · 先照 meleePassGuards 里史上有关的人，列了几位的随机去一位；没列的用老家就在这里的，再没有才从与此地有关的势力里出一员普将；
 *   · 一员武将只守一处；每家至少留一员在自己的据点，有名将的至少留一员名将。
 * 🔴 [2026-12-29 主人「看看哪些关隘和要塞无势力武将把手。以历史为标准，专门给这个关隘要塞安排一个武将过来把守」「确保所有的关隘要塞都有武将把守」]
 */
export function rollMeleePassGuards(roster: MeleeRoster, seatOf: ReadonlyMap<string, string>, rand: Rand = Math.random): Map<string, string> {
    const used = new Set(seatOf.values());
    const guards = new Map<string, string>();
    const posted = new Set<string>();
    const canGo = (id: string): boolean => {
        const g = roster.generals.get(id);
        if (!g || posted.has(id) || !seatOf.has(g.factionId)) return false;
        const left = roster.factions.get(g.factionId)!.generals.filter((x) => x.id !== id && !posted.has(x.id));
        return left.length > 0 && (!g.famous || left.some((x) => x.famous));
    };
    const post = (cityId: string, ids: readonly string[]): boolean => {
        const id = shuffled(ids.filter(canGo), rand)[0];
        if (!id) return false;
        posted.add(id);
        guards.set(cityId, id);
        return true;
    };
    const empty = CITIES_V2.filter((c) => c.type === 'pass' && !used.has(c.id)).map((c) => c.id)
        .sort((a, b) => (MELEE_PASS_GUARDS[a]?.length ?? 99) - (MELEE_PASS_GUARDS[b]?.length ?? 99));
    for (const cityId of empty) {
        if (post(cityId, MELEE_PASS_GUARDS[cityId] ?? [])) continue;
        if (post(cityId, [...roster.generals.values()].filter((g) => g.homeCityId === cityId).map((g) => g.id))) continue;
        for (const [f] of weightedOrder([...roster.kinOfCity.get(cityId) ?? []], (k) => k[1], rand)) {
            if (post(cityId, roster.factions.get(f)!.generals.filter((g) => !g.famous).map((g) => g.id))) break;
        }
    }
    return guards;
}

/**
 * 首都以外的据点归谁：派了守将的关隘归守将的势力，其余在与它有关系的在场势力里按关系轻重随机。乱斗开局没有无主据点，也不归不相干的势力。
 */
export function fillMeleeOwners(roster: MeleeRoster, seatOf: ReadonlyMap<string, string>, guards: ReadonlyMap<string, string>, rand: Rand = Math.random): Map<string, string> {
    const owners = new Map<string, string>();
    for (const [f, c] of seatOf) owners.set(c, f);
    for (const [c, g] of guards) owners.set(c, roster.generals.get(g)!.factionId);
    for (const { id } of CITIES_V2) {
        if (owners.has(id)) continue;
        const kin = [...(roster.kinOfCity.get(id) ?? [])].filter(([f]) => seatOf.has(f));
        if (kin.length) owners.set(id, weightedOrder(kin, (k) => k[1], rand)[0][0]);
    }
    return owners;
}
