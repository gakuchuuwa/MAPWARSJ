/**
 * 乱斗开局摆位（纯计算，不碰地图）。
 * 🔴 [2026-12-27 主人令「可以，按这个方案执行」] 方案见 docs/02-design/乱斗模式方案-2026-12-27.md。
 *
 * 登场＝势力在战略地图上占着据点；和玩家跟没跟它无关。
 *   · 武将 MELEE_BIG_FACTION 员以上的势力每局都登场；
 *   · 同文化、同军团的小势力每组只登场一家，下一局换一家，其余算已亡国，靠复国登场；
 *   · 没有名字的武将不登场（namelessGenerals）；
 *   · 每个军团至少有一家在场的势力在用，69 文化、名册上的军团每局开局都到齐；
 *   · 每个文化至少有一家带名将的势力登场（2026-12-27 主人令「67个都确保有名将」）；
 *   · 每家在自己的历史据点里按权重抽一座登场。
 */
import { CITIES_V2 } from '../data/cities_v2';
import { FACTION_GENERALS, getGeneralOwnLegionName, type FactionGeneral } from '../data/FactionGenerals';
import { FACTION_COMPOSITIONS } from '../data/FactionCompositions';
import { getFactionCultureAt } from '../data/FactionCulture';
import { getGeneralCulture } from '../data/GeneralCulture';
import { getGeneralProfile } from '../data/general-skills/profiles';
import { MELEE_FACTION_SEATS } from '../data/meleeFactionSeats';
import { isNamelessGeneralName } from '../data/namelessGenerals';
import { getLegionNameOfGeneral } from '../types/CultureFormations';

/** 武将这么多员以上算大势力 */
export const MELEE_BIG_FACTION = 5;
/** 主人点名要多去的登场据点：刘汉在汉中、李唐在晋阳，权重加倍 */
const FAVOURED_SEATS: Readonly<Record<string, string>> = { han_d: 'city_hanzhong', tang: 'city_taiyuan' };
const BOND_WEIGHT = { 1: 1, 2: 3, 3: 6 } as const;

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
    seats: { cityId: string; weight: number }[];
}

export interface MeleeRoster {
    factions: Map<string, MeleeFaction>;
    generals: Map<string, MeleeGeneral>;
    /** 军团 → 用它的势力 */
    usersOfLegion: Map<string, string[]>;
    /** 据点 → 史上挂在这里的武将 */
    localsOfCity: Map<string, MeleeGeneral[]>;
}

const CITY_BY_ID = new Map(CITIES_V2.map((c) => [c.id, c]));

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
    const localsOfCity = new Map<string, MeleeGeneral[]>();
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
            if (rec.homeCityId) push(localsOfCity, rec.homeCityId, rec);
        }
    }
    const factions = new Map<string, MeleeFaction>();
    const usersOfLegion = new Map<string, string[]>();
    for (const [id, list] of byFaction) {
        const homes = list.map((g) => g.homeCityId).filter((c): c is string => !!c);
        const known = (MELEE_FACTION_SEATS[id] ?? []).filter(([c]) => CITY_BY_ID.has(c));
        const seats = known.length ? known : [...new Set(homes)].map((c) => [c, 3] as const);
        if (!seats.length) continue;
        const legions = rankByCount(list.map((g) => g.legion).filter(Boolean));
        factions.set(id, {
            id,
            culture: String(getFactionCultureAt(id, null) ?? rankByCount(list.map((g) => String(getGeneralCulture(g.id) ?? '')))[0] ?? ''),
            generals: list,
            legions,
            seats: seats.map(([cityId, bond]) => ({
                cityId,
                weight: BOND_WEIGHT[bond] * (1 + Math.min(homes.filter((h) => h === cityId).length, 10) * 0.1)
                    * (FAVOURED_SEATS[id] === cityId ? 2 : 1),
            })),
        });
        for (const l of legions) push(usersOfLegion, l, id);
    }
    return { factions, generals, usersOfLegion, localsOfCity };
}

export function hasFamousGeneral(f: MeleeFaction): boolean {
    return f.generals.some((g) => g.famous);
}

/** 文化 → 这个文化里有名将的势力 */
export function famousFactionsByCulture(roster: MeleeRoster): Map<string, string[]> {
    const m = new Map<string, string[]>();
    for (const f of roster.factions.values()) if (hasFamousGeneral(f)) push(m, f.culture, f.id);
    return m;
}

/** 小势力的组：同文化、同（主要）军团 */
export function meleeGroupKey(f: MeleeFaction): string {
    return `${f.culture}|${f.legions[0] ?? ''}`;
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

/**
 * 抽这一局谁登场、各在哪座据点。
 * @param lastGame 每家小势力上一次登场是第几局（没登场过不用填），越久没登场越先
 */
export function rollMeleeSeats(
    roster: MeleeRoster,
    lastGame: Readonly<Record<string, number>>,
    rand: Rand = Math.random,
): Map<string, string> {
    const { factions, usersOfLegion } = roster;
    const seatOf = new Map<string, string>();
    const holderOf = new Map<string, string>();
    const locked = new Set<string>();
    const seat = (f: string, seen: Set<string>): boolean => {
        for (const { cityId } of shuffled(factions.get(f)!.seats, rand)) {
            if (locked.has(cityId) || seen.has(cityId)) continue;
            seen.add(cityId);
            const holder = holderOf.get(cityId);
            if (holder === undefined || seat(holder, seen)) {
                holderOf.set(cityId, f);
                seatOf.set(f, cityId);
                return true;
            }
        }
        return false;
    };
    const longestAway = (ids: readonly string[]): string[] => shuffled(ids, rand)
        .sort((a, b) => (lastGame[a] ?? -1) - (lastGame[b] ?? -1));

    const groups = new Map<string, string[]>();
    const must: string[] = [];
    for (const f of factions.values()) {
        if (f.generals.length >= MELEE_BIG_FACTION) must.push(f.id);
        else push(groups, meleeGroupKey(f), f.id);
    }
    for (const g of groups.values()) if (g.length === 1) must.push(g[0]);
    for (const f of must) seat(f, new Set());
    // 这个文化还没有带名将的势力登场，就由带名将的小势力占它那一组的名额
    for (const ids of famousFactionsByCulture(roster).values()) {
        if (!ids.some((f) => seatOf.has(f))) longestAway(ids).some((f) => seat(f, new Set()));
    }
    for (const g of groups.values()) {
        if (g.length > 1 && !g.some((f) => seatOf.has(f))) longestAway(g).some((f) => seat(f, new Set()));
    }
    // 查漏：还没有在场势力用的军团，从用它的势力里补一家
    for (const users of usersOfLegion.values()) {
        if (!users.some((f) => seatOf.has(f))) longestAway(users).some((f) => seat(f, new Set()));
    }

    // 人都坐下了，再逐家按自己的权重换到抽中的据点；换了以后别家仍都有座才算数
    const order = weightedOrder([...seatOf.keys()], (f) => 1 + factions.get(f)!.generals.length / 5, rand);
    for (const f of order) {
        const wish = weightedOrder(factions.get(f)!.seats.filter((s) => !locked.has(s.cityId)), (s) => s.weight, rand);
        for (const { cityId } of wish) {
            const old = seatOf.get(f)!;
            if (cityId === old) break;
            const holder = holderOf.get(cityId);
            holderOf.delete(old);
            holderOf.set(cityId, f);
            seatOf.set(f, cityId);
            if (holder === undefined) break;
            locked.add(cityId);
            seatOf.delete(holder);
            if (seat(holder, new Set())) break;
            locked.delete(cityId);
            holderOf.set(cityId, holder);
            seatOf.set(holder, cityId);
            holderOf.set(old, f);
            seatOf.set(f, old);
        }
        locked.add(seatOf.get(f)!);
    }
    return seatOf;
}

/**
 * 玩家这一局先去跟哪家：在场的文化里随机一个（个个机会一样），再在这个文化里挑一家，有名将的优先，武将多的机会大。
 * 玩家就出生在这家的登场据点城外。
 * 🔴 [2026-12-27 主人令「改玩家出生地」「保留武将越多机会越大」] 原先固定出生在长安，第一站几乎总是中原、总是刘汉。
 */
export function pickMeleeFirstFaction(roster: MeleeRoster, seatOf: ReadonlyMap<string, string>, rand: Rand = Math.random): string {
    const byCulture = new Map<string, string[]>();
    for (const id of seatOf.keys()) push(byCulture, roster.factions.get(id)!.culture, id);
    const cultures = [...byCulture.values()];
    const present = cultures[Math.floor(rand() * cultures.length)];
    const famous = present.filter((f) => hasFamousGeneral(roster.factions.get(f)!));
    return weightedOrder(famous.length ? famous : present, (f) => roster.factions.get(f)!.generals.length, rand)[0];
}

function cityDistKm(a: string, b: string): number {
    const p = CITY_BY_ID.get(a), q = CITY_BY_ID.get(b);
    if (!p || !q) return Infinity;
    const dLat = (q.lat - p.lat) * 111.32;
    let dLng = Math.abs(q.lng - p.lng);
    if (dLng > 180) dLng = 360 - dLng;
    return Math.hypot(dLat, dLng * 111.32 * Math.cos(((p.lat + q.lat) / 2) * Math.PI / 180));
}

/**
 * 登场据点以外的城归谁：
 *   · 史上有本地武将、而且那家在场 → 在这些势力里随机（有名将的优先）；
 *   · 其余（本地那几家都算亡国了，或史上没有武将挂在这里）→ 归附近的在场势力，先找同文化的。
 * 乱斗开局没有无主据点。
 */
export function fillMeleeOwners(roster: MeleeRoster, seatOf: ReadonlyMap<string, string>, rand: Rand = Math.random): Map<string, string> {
    const owners = new Map<string, string>();
    for (const [f, c] of seatOf) owners.set(c, f);
    const seats = [...seatOf].map(([f, c]) => ({ f, c, culture: roster.factions.get(f)!.culture }));
    for (const city of CITIES_V2) {
        if (owners.has(city.id)) continue;
        const locals = roster.localsOfCity.get(city.id) ?? [];
        const present = locals.filter((g) => seatOf.has(g.factionId));
        const famous = present.filter((g) => g.famous);
        const pool = [...new Set((famous.length ? famous : present).map((g) => g.factionId))];
        if (pool.length) { owners.set(city.id, pool[Math.floor(rand() * pool.length)]); continue; }
        const culture = roster.factions.get(locals[0]?.factionId)?.culture ?? city.buildingStyle;
        const kin = seats.filter((s) => s.culture === culture);
        const near = (kin.length ? kin : seats).map((s) => ({ f: s.f, d: cityDistKm(city.id, s.c) })).sort((a, b) => a.d - b.d).slice(0, 3);
        owners.set(city.id, weightedOrder(near, (s) => 1 / (50 + s.d), rand)[0].f);
    }
    return owners;
}
