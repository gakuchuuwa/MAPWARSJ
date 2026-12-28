/**
 * 乱斗的势力据点绑定、武将驻守与复国。
 * 🔴 [2026-12-27 主人令「可以，按这个方案执行」] 方案见 docs/02-design/乱斗模式方案-2026-12-27.md。
 * 🔴 [2026-12-28 主人令「乱斗模式，没有亡国的逻辑……一个势力会被安排到一个据点，例如，刘汉在汉中，那么此局刘汉以及所有武将，就和汉中绑定。其他没有武将的据点，就没有武将吧……汉中被李唐占领，那么刘汉的武将就替李唐守汉中。不能出征。除非复国」]
 *   · 每局开局抽一次各家绑定的据点和其余据点的归属（meleeSeating），所有势力都在场；局中城被占照常换主，不重抽、不迁都、无亡国；
 *   · 绑定据点归本家时，本势力武将全驻在此城，能守城也能领兵出征；
 *   · 绑定据点被别家占领后，本势力武将仍留在该城替占领方守城，不能出征，直到在此复国（或夺回）；
 *   · 没有绑定势力的据点整局没有武将，靠驻军守城；
 *   · 军团溃败、绑定据点易主失守时在城里的武将歇一年；
 *   · 每轮（玩家把 69 个文化各跟随一次）开始前查缺：哪个军团已经没有能出征的在场势力，就排队等一家失守势力在原绑定据点复国；
 *   · 离开乱斗：还挂着本模块所给势力的城还原成原主；
 *   · 不走占城流程（`skipCaptureLog`）：不播报、不冒烟。
 */
import { getCityMaxTroops } from '../config/CityConfig';
import { GameConfig } from '../config/GameConfig';
import { CITIES_V2 } from '../data/cities_v2';
import { getDefaultCityFactionId, setMeleeCityGeneralsProvider } from '../data/FactionGenerals';
import type { City } from '../types/core';
import type { CityManager } from '../world/CityManager';
import {
    buildMeleeRoster,
    fillMeleeOwners,
    pickMeleeFirstFaction,
    rollMeleeSeats,
    weightedOrder,
    type MeleeGeneral,
    type MeleeRoster,
} from './meleeSeating';

/** 开局驻军按城里一员武将一万算；军团带多少兵与武将人数无关 */
const MELEE_CORPS_TROOPS = 10_000;
/** 一支军团、一座城最多几员武将 */
export const MELEE_CORPS_MAX = 5;
/** 军团溃败、丢了城的武将歇这么多游戏秒（一年）才能再守城、再出征 */
const DEFEATED_REST_SECONDS = 60;

export interface MeleeSaveState {
    /** 等着复国补上的军团 */
    pending: string[];
    /** 势力 → 本局绑定据点 */
    seats?: Record<string, string>;
    /** 在歇的武将 → 还要歇多少游戏秒 */
    resting?: Record<string, number>;
}

export interface MeleeFirstStop { factionId: string; cityId: string }

let roster: MeleeRoster | null = null;
let manager: CityManager | null = null;
let active = false;
const applied = new Map<string, string>();
/** 势力 → 本局绑定据点（整局固定，不随易主改变） */
const seatOf = new Map<string, string>();
/** 据点 → 本局绑定在此的势力（至多一家，整局固定） */
const boundOf = new Map<string, string>();
const restingUntil = new Map<string, number>();
let pending: string[] = [];
/** 抽好了、还没铺到地图上的开局 */
let drawn: { seats: Map<string, string>; first: MeleeFirstStop } | null = null;
/** 这一局玩家出生在哪座据点城外、先去跟哪家；去过就清空，读档的局没有 */
let firstStop: MeleeFirstStop | null = null;
let nowSeconds: () => number = () => 0;
let afield: () => ReadonlySet<string> = () => new Set();

export function setMeleeTimeSource(fn: () => number): void { nowSeconds = fn; }
/** 现在领兵在外的武将 */
export function setMeleeAfieldSource(fn: () => ReadonlySet<string>): void { afield = fn; }
export function isMeleeWorld(): boolean { return active; }

function rosterOf(): MeleeRoster { return (roster ??= buildMeleeRoster()); }

function isResting(generalId: string): boolean {
    const until = restingUntil.get(generalId);
    if (until === undefined) return false;
    if (until > nowSeconds()) return true;
    restingUntil.delete(generalId);
    return false;
}

/** 军团溃败、丢了城的武将歇一年 */
export function restMeleeGenerals(generalIds: Iterable<string>): void {
    if (!active) return;
    for (const id of generalIds) restingUntil.set(id, nowSeconds() + DEFEATED_REST_SECONDS);
}

function awake(ids: readonly string[]): readonly string[] {
    return restingUntil.size ? ids.filter((id) => !isResting(id)) : ids;
}

/** 名将在前 */
function idsByFame(list: readonly MeleeGeneral[]): string[] {
    return [...list].sort((a, b) => Number(b.famous) - Number(a.famous)).map((g) => g.id);
}

const rankedIds = new Map<string, string[]>();
function generalsOf(factionId: string): readonly string[] {
    let ids = rankedIds.get(factionId);
    if (!ids) rankedIds.set(factionId, ids = idsByFame(rosterOf().factions.get(factionId)?.generals ?? []));
    return ids;
}

/** 本家绑定据点仍归本家所有时返回该据点 id，否则 null */
function ownSeat(factionId: string): string | null {
    const cityId = seatOf.get(factionId);
    return cityId && manager?.getCity(cityId)?.factionId === factionId ? cityId : null;
}

/** 这座城有绑定势力且仍归该绑定势力所有时返回该势力 id，否则 null */
function capitalOwner(cityId: string): string | null {
    const bound = boundOf.get(cityId);
    return bound && manager?.getCity(cityId)?.factionId === bound ? bound : null;
}

/** 能领兵出征的武将：只有绑定据点仍归本家时才可出征 */
function cityGenerals(cityId: string): readonly string[] {
    const owner = capitalOwner(cityId);
    return owner ? awake(generalsOf(owner)) : [];
}

/** 守城的武将：整局跟随据点绑定势力（被占领后替占领方守城）；无绑定据点为空 */
function guardsAt(cityId: string, away: ReadonlySet<string>): string[] {
    const bound = boundOf.get(cityId);
    return bound ? awake(generalsOf(bound)).filter((id) => !away.has(id)) : [];
}

/** 能守城的武将 */
function cityGuards(cityId: string): readonly string[] { return guardsAt(cityId, afield()); }

function bind(factionId: string, cityId: string): void {
    seatOf.set(factionId, cityId);
    boundOf.set(cityId, factionId);
}

function onOwnerChanged(cityId: string, _from: string, to: string): void {
    const bound = boundOf.get(cityId);
    if (!bound) return;
    if (to === bound) {
        for (const id of generalsOf(bound)) restingUntil.delete(id);
        return;
    }
    // 城破时在城里的绑定武将算败阵歇一年；领兵在外的不算
    const out = afield();
    restMeleeGenerals(generalsOf(bound).filter((id) => !out.has(id)));
}

/** 照地图上现在的归属与绑定据点接管乱斗世界（开局抽完、读档以后各调一次） */
function takeOver(cityManager: CityManager, seats: Iterable<readonly [string, string]>): void {
    const r = rosterOf();
    manager = cityManager;
    active = true;
    seatOf.clear();
    boundOf.clear();
    restingUntil.clear();
    pending = [];
    firstStop = null;
    applied.clear();
    for (const c of cityManager.getCities()) {
        if (c.factionId) applied.set(c.id, c.factionId);
    }
    for (const [f, c] of seats) {
        if (!r.factions.has(f) || !manager.getCity(c) || seatOf.has(f) || boundOf.has(c)) continue;
        bind(f, c);
    }
    // 兼容旧档缺少部分（或全部）势力绑定记录：先用各家未占用候选补齐，仍缺的用一次抽签空位兜底
    if (seatOf.size < r.factions.size) {
        for (const f of r.factions.values()) {
            if (seatOf.has(f.id)) continue;
            const free = f.seats.filter((s) => manager!.getCity(s.cityId) && !boundOf.has(s.cityId)).sort((a, b) => b.weight - a.weight)[0];
            if (free) bind(f.id, free.cityId);
        }
    }
    if (seatOf.size < r.factions.size) {
        for (const [f, c] of rollMeleeSeats(r)) {
            if (seatOf.has(f) || boundOf.has(c) || !manager.getCity(c)) continue;
            bind(f, c);
        }
    }
    cityManager.onOwnerChanged = onOwnerChanged;
    setMeleeCityGeneralsProvider(cityGenerals, meleeStationOf, cityGuards);
}

/**
 * 抽这一局：谁登场、各绑哪座据点、玩家先去跟哪家。地图还没建就能抽，开局镜头和出生地要用；
 * 铺到地图上（syncMeleeRandomOwners）用的是同一次抽的结果。
 */
function drawOpening(): NonNullable<typeof drawn> {
    if (drawn) return drawn;
    const r = rosterOf();
    const seats = rollMeleeSeats(r);
    const factionId = pickMeleeFirstFaction(r, seats);
    return (drawn = { seats, first: { factionId, cityId: seats.get(factionId)! } });
}

/** 乱斗的出生据点：这一局第一家要跟的势力的绑定据点 */
export function meleeBirthCityId(): string { return (firstStop ?? drawOpening().first).cityId; }

/** 开局第一次去跟随找哪家，只给一次 */
export function takeMeleeFirstFaction(): string | null {
    const id = firstStop?.factionId ?? null;
    firstStop = null;
    return id;
}

export function syncMeleeRandomOwners(cityManager: CityManager, meleeOn: boolean): void {
    if (!meleeOn) {
        if (!active) return;
        active = false;
        cityManager.onOwnerChanged = null;
        setMeleeCityGeneralsProvider(null, null, null);
        for (const [cityId, factionId] of applied) {
            const orig = getDefaultCityFactionId(cityId);
            if (factionId !== orig && cityManager.getCity(cityId)?.factionId === factionId) {
                cityManager.updateCity(cityId, { factionId: orig }, { skipCaptureLog: true });
            }
        }
        applied.clear();
        return;
    }
    if (active) return;
    const r = rosterOf();
    const { seats, first } = drawOpening();
    drawn = null;

    const owners = fillMeleeOwners(r, seats);
    for (const { id } of CITIES_V2) {
        const factionId = owners.get(id);
        const city = cityManager.getCity(id);
        if (!factionId || !city || city.factionId === factionId) continue;
        cityManager.updateCity(id, { factionId }, { skipCaptureLog: true });
    }
    takeOver(cityManager, seats);
    firstStop = first;
    for (const { id } of CITIES_V2) setMeleeOpeningGarrison(id);
}

/** 城里有几员武将：只看绑定在此的势力，在歇的也算，领兵在外的不算 */
function generalCountAt(cityId: string): number {
    const bound = boundOf.get(cityId);
    if (!bound) return 0;
    const out = afield();
    return generalsOf(bound).filter((id) => !out.has(id)).length;
}

/**
 * 驻军长到多少为止：绑定据点仍归本家时，长到自己城型的上限（出征的兵都从此城出，不按武将人数封顶）；
 * 别处守将一员一万，内地城至少一万，边境城至少屯到上限的一半（萨珊势力屯满）。都不过上限。
 * 🔴 [2026-12-27 主人「增兵……优先安排到边境据点」「首都是不是也应该吞兵」；2026-12-28「军团是军团，跟每个武将带多少兵没有关系」]
 */
export function meleeGarrisonTarget(city: Pick<City, 'id' | 'type' | 'buildingStyle' | 'factionId'>, border: boolean): number {
    if (capitalOwner(city.id)) return getCityMaxTroops(city.type, city.buildingStyle);
    const borderFill = meleeTraitCulture(city.factionId) === 'SASANIAN' ? GameConfig.CULTURE_COMBAT.MELEE_TRAITS.SASANIAN.borderFill : 0.5;
    const cap = getCityMaxTroops(city.type, city.buildingStyle);
    return Math.min(cap, Math.max(MELEE_CORPS_TROOPS, generalCountAt(city.id) * MELEE_CORPS_TROOPS, border ? Math.floor(cap * borderFill) : 0));
}

/**
 * 开局的驻军：城里有几员武将就是几万兵，直至上限。没有武将的城保持原来的驻军。
 * 🔴 [2026-12-27 主人令「开局城中有多少武将，就是多少兵，直至上限」]
 */
function setMeleeOpeningGarrison(cityId: string): void {
    const city = manager!.getCity(cityId);
    const n = generalCountAt(cityId);
    if (!city || !n) return;
    city.troops = Math.min(n * MELEE_CORPS_TROOPS, getCityMaxTroops(city.type, city.buildingStyle));
    manager!.updateCityLabel(cityId);
}

/** 复国收尾：旧部都来投奔，不再歇着 */
export function settleMeleeRestoration(cityId: string): void {
    const owner = active ? capitalOwner(cityId) : null;
    if (!owner) return;
    for (const id of generalsOf(owner)) restingUntil.delete(id);
}

/** 绑定据点仍归本家时，城里现在能出征的本势力武将，名将在前。否则为空 */
export function idleMeleeGenerals(cityId: string, busy: ReadonlySet<string>): string[] {
    return active ? cityGenerals(cityId).filter((id) => !busy.has(id)) : [];
}

/** 城里现在能守城的武将：整局跟随据点绑定势力 */
export function idleMeleeGuards(cityId: string, busy: ReadonlySet<string>): string[] {
    return active ? guardsAt(cityId, busy) : [];
}

/** 本家绑定据点仍归本家所有时返回该据点 id，否则 null（供分兵、补兵、罗马残部与播报用） */
export function meleeCapitalOf(factionId: string | null | undefined): string | null {
    return (active && factionId && ownSeat(factionId)) || null;
}

/** 本局这家势力绑定的据点 id（不论当前归谁） */
export function meleeSeatOf(factionId: string | null | undefined): string | null {
    return (active && factionId && seatOf.get(factionId)) || null;
}

// ── 复国 ──────────────────────────────────────────────

function legionPresent(legion: string): boolean {
    return (rosterOf().usersOfLegion.get(legion) ?? []).some((f) => !!ownSeat(f));
}

/** 新一轮开始：哪个军团已经没有能出征的在场势力在用，就排队等复国。每个文化都有自己的军团，军团到齐文化就到齐 */
export function noteMeleeRoundStart(): void {
    if (!active) return;
    pending = [...rosterOf().usersOfLegion].filter(([, users]) => !users.some((f) => !!ownSeat(f))).map(([l]) => l);
}

function pickRestoration(
    factionIds: readonly string[],
    blocked: (cityId: string) => boolean,
    onlyFrom?: string,
): { factionId: string; cityId: string } | null {
    // 只在被别家占领的原绑定据点复国；城中全员都在歇或都在外领兵时先不复国
    const out = afield();
    const conquered = factionIds.filter((f) => {
        const cityId = seatOf.get(f);
        if (!cityId) return false;
        const owner = manager!.getCity(cityId)?.factionId;
        if (!owner || owner === f || (onlyFrom && owner !== onlyFrom) || blocked(cityId)) return false;
        return rosterOf().factions.get(f)!.generals.some((g) => !out.has(g.id) && !isResting(g.id));
    });
    const factionId = weightedOrder(conquered, (f) => rosterOf().factions.get(f)!.generals.length)[0];
    return factionId ? { factionId, cityId: seatOf.get(factionId)! } : null;
}

/** 下一处该复国的：失守的普鲁势力先来（GameConfig MELEE_TRAITS.PURU），再补缺席的军团。暂时没有空当的留在队里，下次再试 */
export function nextMeleeRestoration(blocked: (cityId: string) => boolean): { factionId: string; cityId: string } | null {
    if (!active) return null;
    const puru = pickRestoration([...seatOf.keys()].filter((f) => meleeTraitCulture(f) === 'PURU'), blocked);
    if (puru) return puru;
    pending = pending.filter((l) => !legionPresent(l));
    for (const legion of pending) {
        const hit = pickRestoration(rosterOf().usersOfLegion.get(legion) ?? [], blocked);
        if (hit) return hit;
    }
    return null;
}

/** 一家独大时，从它占着的绑定据点里挑一家失守势力原地复国 */
export function pickMeleeRestorationFrom(
    largestFactionId: string,
    blocked: (cityId: string) => boolean,
): { factionId: string; cityId: string } | null {
    return active ? pickRestoration([...seatOf.keys()], blocked, largestFactionId) : null;
}

// ── 跟随要用的查询 ──────────────────────────────────────

export function meleeCultureOfFaction(factionId: string | null | undefined): string | null {
    return (factionId && rosterOf().factions.get(factionId)?.culture) || null;
}

/** 乱斗里这家势力的文化，用来查七个文化各自专属的特长（GameConfig MELEE_TRAITS）；不在乱斗里是空 */
export function meleeTraitCulture(factionId: string | null | undefined): string | null {
    return active ? meleeCultureOfFaction(factionId) : null;
}

export function meleeLegionOfGeneral(generalId: string): string | null {
    return rosterOf().generals.get(generalId)?.legion || null;
}

export function isMeleeFamous(generalId: string): boolean {
    return !!rosterOf().generals.get(generalId)?.famous;
}

/** 武将整局固定在本势力绑定的据点 */
export function meleeStationOf(generalId: string): string | null {
    const g = rosterOf().generals.get(generalId);
    return g ? seatOf.get(g.factionId) ?? null : null;
}

// ── 存档 ──────────────────────────────────────────────

export function getMeleeSaveState(): MeleeSaveState | undefined {
    if (!active) return undefined;
    const now = nowSeconds();
    return {
        pending: [...pending],
        seats: Object.fromEntries(seatOf),
        resting: Object.fromEntries([...restingUntil].filter(([, until]) => until > now).map(([id, until]) => [id, until - now])),
    };
}

/** 读档：归属已经照存档灌回，按现状接管，不再重抽 */
export function restoreMeleeWorld(cityManager: CityManager, save?: MeleeSaveState): void {
    const legacy = save as (MeleeSaveState & { capitals?: Record<string, string> }) | undefined;
    takeOver(cityManager, Object.entries(save?.seats ?? legacy?.capitals ?? {}));
    pending = save?.pending ?? [];
    for (const [id, left] of Object.entries(save?.resting ?? {})) restingUntil.set(id, nowSeconds() + left);
}
