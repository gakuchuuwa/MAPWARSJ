/**
 * 乱斗开局摆位（纯计算，不碰地图）。
 * 🔴 [2026-12-27 主人令「可以，按这个方案执行」] 方案见 docs/02-design/乱斗模式方案-2026-12-27.md。
 *
 * 登场＝势力在战略地图上占着据点；和玩家跟没跟它无关。
 *   · 一家势力有多座相关据点；每局所有势力都登场，各绑定一座；
 *   · 几家争一座城，占比＝占据年数 × 名气；大势力只落在自己的起家地或国都；哪家会因此没座就重抽；
 *     🔴 [2026-12-28 主人「做，按占据年数和名气来改」]
 *   · 优先给大城、中城、险要安排势力，再小城，剩下没有绑定势力的（没有武将的）尽量是城寨；
 *     🔴 [2026-12-28 主人「有的据点没有武将，我觉得就算了，尽量是城寨，优先给大城，中城，险要安排势力」]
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
import { MELEE_FACTION_LANDS, MELEE_FACTION_SEATS } from '../data/meleeFactionSeats';
import { MELEE_EXTRA_YEARS } from '../data/meleeSeatYears';
import { isNamelessGeneralName } from '../data/namelessGenerals';
import { getLegionNameOfGeneral } from '../types/CultureFormations';

/** 主人点名要多去的登场据点：刘汉在汉中、李唐在晋阳，权重加倍 */
const FAVOURED_SEATS: Readonly<Record<string, string>> = { han_d: 'city_hanzhong', tang: 'city_taiyuan' };
/** 安排绑定据点的先后；战术上的大小另有 CITY_CONFIG */
const SEAT_RANK: Readonly<Record<string, number>> = { big_city: 0, medium_city: 1, pass: 2, small_city: 3, stockade: 4 };
/** 归属表里查不到年数时，按与据点的关系当几年算 */
const BOND_YEARS = { 1: 1, 2: 3, 3: 6 } as const;
/** 这么多员武将以上算大势力，只落在自己的起家地或国都 */
const MAJOR_GENERALS = 10;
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
    /** 能当首都的据点 */
    seats: { cityId: string; weight: number }[];
    /** 退路：史上也占过的险要、小城、城寨。候选据点都被占了才去，占得久的先去；大势力没有退路，必回本家 */
    refuges: string[];
}

export interface MeleeRoster {
    factions: Map<string, MeleeFaction>;
    generals: Map<string, MeleeGeneral>;
    /** 军团 → 用它的势力 */
    usersOfLegion: Map<string, string[]>;
    /** 据点 → 与它有关系的势力和权重：能当首都的、驻过武将的、史实归属的 */
    kinOfCity: Map<string, Map<string, number>>;
}

const CITY_BY_ID = new Map(CITIES_V2.map((c) => [c.id, c]));

/** 据点 → 各家占据过多少年：历年归属表，加上补充表 */
function yearsHeld(cityId: string): Map<string, number> {
    const held = new Map<string, number>();
    const add = (f: string, years: number): void => { if (years > 0) held.set(f, (held.get(f) ?? 0) + years); };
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
    for (const [cityId, held] of heldBy) if (seatRank(cityId) >= 2) for (const [f, years] of held) push(refugesOf, f, { cityId, years });
    const weightOf = (f: string, cityId: string, bond: 1 | 2 | 3): number => {
        return Math.max(heldBy.get(cityId)?.get(f) ?? 0, BOND_YEARS[bond]) * fameOf(byFaction.get(f) ?? []) * (FAVOURED_SEATS[f] === cityId ? 2 : 1);
    };
    const factions = new Map<string, MeleeFaction>();
    const usersOfLegion = new Map<string, string[]>();
    for (const [id, list] of byFaction) {
        const homes = list.map((g) => g.homeCityId).filter((c): c is string => !!c);
        const known = (MELEE_FACTION_SEATS[id] ?? []).filter(([c]) => CITY_BY_ID.has(c));
        let seats: (readonly [string, 1 | 2 | 3])[] = known.length ? [...known] : [...new Set(homes)].map((c) => [c, 3] as const);
        if (list.length >= MAJOR_GENERALS) {
            const top = Math.max(...seats.map((s) => s[1]));
            seats = seats.filter((s) => s[1] === top);
        } else if (seats.length === 1) for ( // 候选只有一座的小势力，驻过武将的据点也能当首都
            const c of new Set(homes)) if (c !== seats[0][0]) seats.push([c, 2]);
        if (!seats.length) continue;
        const legions = rankByCount(list.map((g) => g.legion).filter(Boolean));
        factions.set(id, {
            id,
            culture: String(getFactionCultureAt(id, null) ?? rankByCount(list.map((g) => String(getGeneralCulture(g.id) ?? '')))[0] ?? ''),
            generals: list,
            legions,
            seats: seats.map(([cityId, bond]) => ({ cityId, weight: weightOf(id, cityId, bond) })),
            refuges: list.length >= MAJOR_GENERALS ? [] : (refugesOf.get(id) ?? [])
                .filter((x) => !seats.some((s) => s[0] === x.cityId))
                .sort((a, b) => b.years - a.years)
                .map((x) => x.cityId),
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
        for (const c of f.refuges) relate(c, f.id, weightOf(f.id, c, 1));
        for (const g of f.generals) if (g.homeCityId) relate(g.homeCityId, f.id, weightOf(f.id, g.homeCityId, 2));
        for (const c of MELEE_FACTION_LANDS[f.id] ?? []) relate(c, f.id, weightOf(f.id, c, 2));
    }
    for (const c of CITIES_V2) for (const f of [c.factionId, getDefaultCityFactionId(c.id)]) if (f) relate(c.id, f, weightOf(f, c.id, 1));
    return { factions, generals, usersOfLegion, kinOfCity };
}

export function hasFamousGeneral(f: MeleeFaction): boolean {
    return f.generals.some((g) => g.famous);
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
 *   · 再把空着的大城、中城、险要、小城替掉城寨，空着的大城、中城、险要替掉小城；抽定的城和大势力不动。
 */
export function rollMeleeSeats(roster: MeleeRoster, rand: Rand = Math.random): Map<string, string> {
    const { factions } = roster;
    let seatOf = new Map<string, string>();
    let holderOf = new Map<string, string>();
    const settled = new Set<string>();
    const settle = (f: string, cityId: string): void => { holderOf.set(cityId, f); seatOf.set(f, cityId); };
    const wanting = new Map<string, { f: string; w: number }[]>();
    const wishes = new Map<string, string[]>();
    for (const f of factions.values()) {
        for (const s of f.seats) push(wanting, s.cityId, { f: f.id, w: s.weight });
        wishes.set(f.id, weightedOrder(f.seats, (s) => s.weight, rand).map((s) => s.cityId));
    }

    /** withRefuge：候选据点都排不开时，才许去退路 */
    const trySeat = (f: string, seen: Set<string>, withRefuge = false): boolean => {
        for (const cityId of withRefuge ? [...wishes.get(f)!, ...factions.get(f)!.refuges] : wishes.get(f)!) {
            if (settled.has(cityId) || seen.has(cityId)) continue;
            seen.add(cityId);
            const holder = holderOf.get(cityId);
            if (holder === undefined || trySeat(holder, seen, withRefuge)) { settle(f, cityId); return true; }
        }
        return false;
    };
    for (const f of shuffled([...factions.keys()], rand).sort((a, b) => factions.get(a)!.seats.length - factions.get(b)!.seats.length)) {
        if (!trySeat(f, new Set())) trySeat(f, new Set(), true);
    }

    const isMajor = (f: string): boolean => factions.get(f)!.generals.length >= MAJOR_GENERALS;
    // 只有一家大势力想要的城，照它在这家几座老家里的占比决定抽不抽，免得每局都把它拉去
    const drawn = (w: readonly { f: string; w: number }[]): boolean => w.length > 1 || !isMajor(w[0].f)
        || rand() * factions.get(w[0].f)!.seats.reduce((n, s) => n + s.weight, 0) < w[0].w;
    // 主人点名的据点排在大城之后、中城之前抽
    const favoured = new Set(Object.values(FAVOURED_SEATS));
    const turn = (c: string): number => (favoured.has(c) ? Math.min(seatRank(c), 0.5) : seatRank(c));
    const contested = shuffled([...wanting].filter(([c, w]) => seatRank(c) < 4 && drawn(w)).map((x) => x[0]), rand)
        .sort((a, b) => turn(a) - turn(b));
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

    const upgrade = (cityId: string, fromMinRank: number, seen: Set<string>): boolean => {
        for (const { f } of weightedOrder(wanting.get(cityId) ?? [], (x) => x.w, rand)) {
            if (seen.has(f)) continue;
            const old = seatOf.get(f)!, oldRank = seatRank(old);
            if (settled.has(old) || (isMajor(f) && oldRank < 4)) continue;
            seen.add(f);
            if (oldRank >= fromMinRank) { holderOf.delete(old); settle(f, cityId); return true; }
            if (upgrade(old, fromMinRank, seen)) { settle(f, cityId); return true; }
        }
        return false;
    };
    const emptyOf = (maxRank: number): string[] =>
        shuffled([...wanting.keys()].filter((c) => !holderOf.has(c) && seatRank(c) <= maxRank), rand)
            .sort((a, b) => seatRank(a) - seatRank(b));
    for (const c of emptyOf(3)) upgrade(c, 4, new Set());
    for (const c of emptyOf(2)) upgrade(c, 3, new Set());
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

/**
 * 首都以外的据点归谁：在与它有关系的在场势力里按关系轻重随机。乱斗开局没有无主据点，也不归不相干的势力。
 */
export function fillMeleeOwners(roster: MeleeRoster, seatOf: ReadonlyMap<string, string>, rand: Rand = Math.random): Map<string, string> {
    const owners = new Map<string, string>();
    for (const [f, c] of seatOf) owners.set(c, f);
    for (const { id } of CITIES_V2) {
        if (owners.has(id)) continue;
        const kin = [...(roster.kinOfCity.get(id) ?? [])].filter(([f]) => seatOf.has(f));
        if (kin.length) owners.set(id, weightedOrder(kin, (k) => k[1], rand)[0][0]);
    }
    return owners;
}
