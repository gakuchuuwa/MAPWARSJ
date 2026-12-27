/**
 * 乱斗的势力登场、武将驻地与复国。
 * 🔴 [2026-12-27 主人令「可以，按这个方案执行」] 方案见 docs/02-design/乱斗模式方案-2026-12-27.md。
 *   · 每局开局抽一次谁登场、在哪座据点（meleeSeating）；局中城被占照常换主，不重抽；
 *   · 首都制（2026-12-27 主人「本势力武将都在首都，只有本势力武将可以形成军团出兵……其他被征服武将，只起到守城的作用」）：
 *     首都＝登场据点，自家武将全在首都，只有他们能领兵出征；
 *     没登场和亡国的势力，武将各在老家，谁占了那座城就替谁守，不出征；
 *     首都丢了就迁都，一座城都没有才算亡国；败阵的武将歇一年；
 *   · 每轮（玩家把 69 个文化各跟随一次）开始前查缺：哪个军团已经没有在场势力在用，就排队等一家亡国势力复国；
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
    MELEE_BIG_FACTION,
    buildMeleeRoster,
    fillMeleeOwners,
    pickMeleeFirstFaction,
    rollMeleeSeats,
    weightedOrder,
    type MeleeGeneral,
    type MeleeRoster,
} from './meleeSeating';

/** 驻军按一员武将一万算 */
export const MELEE_CORPS_TROOPS = 10_000;
/** 一支军团、一座城最多几员武将 */
export const MELEE_CORPS_MAX = 5;
/** 败阵的武将歇这么多游戏秒（一年）才能再守城、再出征 */
const DEFEATED_REST_SECONDS = 60;
/** 每家小势力上一次登场是第几局；下一局换一家用 */
const HISTORY_KEY = 'mapwar.melee.lastGame';

export interface MeleeSaveState {
    /** 本局登场过的势力 */
    appeared: string[];
    /** 等着复国补上的军团 */
    pending: string[];
    /** 势力 → 首都 */
    capitals?: Record<string, string>;
    /** 在歇的武将 → 还要歇多少游戏秒 */
    resting?: Record<string, number>;
}

export interface MeleeFirstStop { factionId: string; cityId: string }

let roster: MeleeRoster | null = null;
let manager: CityManager | null = null;
let active = false;
const applied = new Map<string, string>();
const citiesOf = new Map<string, Set<string>>();
/** 在场势力 → 首都 */
const capitalOf = new Map<string, string>();
const restingUntil = new Map<string, number>();
const appeared = new Set<string>();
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

/** 败阵的武将歇一年 */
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

function capitalOwner(cityId: string): string | null {
    const owner = manager?.getCity(cityId)?.factionId;
    return owner && capitalOf.get(owner) === cityId ? owner : null;
}

/** 这座城是首都的话，驻在这里的本势力武将（含在歇的、领兵在外的） */
function commandersAt(cityId: string): readonly string[] {
    const owner = capitalOwner(cityId);
    return owner ? generalsOf(owner) : [];
}

/** 老家在这里、自己的势力不在场的武将：替占着这座城的势力守城 */
function wardensAt(cityId: string): string[] {
    const locals = rosterOf().localsOfCity.get(cityId);
    return locals ? idsByFame(locals.filter((g) => !capitalOf.has(g.factionId))) : [];
}

/** 能领兵出征的武将 */
function cityGenerals(cityId: string): readonly string[] { return awake(commandersAt(cityId)); }
/** 能守城的武将：自家的在前，降将在后 */
function cityGuards(cityId: string): readonly string[] { return awake([...commandersAt(cityId), ...wardensAt(cityId)]); }

/** 定都、迁都：先去自己史上当过都城或起过家的，都不在手里就去最大的一座 */
function pickCapital(factionId: string): string | null {
    const own = citiesOf.get(factionId);
    const f = rosterOf().factions.get(factionId);
    if (!own?.size || !f) return null;
    const seat = f.seats.filter((s) => own.has(s.cityId)).sort((a, b) => b.weight - a.weight)[0];
    if (seat) return seat.cityId;
    const size = (id: string): number => {
        const c = manager!.getCity(id)!;
        return getCityMaxTroops(c.type, c.buildingStyle) + (c.troops || 0) / 1e6;   // 一样大的挑兵多的
    };
    return [...own].reduce((best, id) => (size(id) > size(best) ? id : best));
}

function settleCapital(factionId: string): void {
    if (citiesOf.get(factionId)?.has(capitalOf.get(factionId) ?? '')) return;
    const next = pickCapital(factionId);
    if (next) capitalOf.set(factionId, next);
    else capitalOf.delete(factionId);
}

function own(cityId: string, factionId: string): void {
    const set = citiesOf.get(factionId);
    if (set) set.add(cityId);
    else citiesOf.set(factionId, new Set([cityId]));
    if (rosterOf().factions.has(factionId)) appeared.add(factionId);
}

function onOwnerChanged(cityId: string, from: string, to: string): void {
    // 城破时在城里的武将算败阵；领兵在外的不算
    const out = afield();
    const inCity = [...(capitalOf.get(from) === cityId ? generalsOf(from) : []), ...wardensAt(cityId)];
    restMeleeGenerals(inCity.filter((id) => !out.has(id)));
    const lost = citiesOf.get(from);
    if (lost) {
        lost.delete(cityId);
        if (!lost.size) citiesOf.delete(from);
    }
    own(cityId, to);
    settleCapital(from);
    settleCapital(to);
}

/** 照地图上现在的归属接管乱斗世界（开局抽完、读档以后各调一次） */
function takeOver(cityManager: CityManager, capitals: Iterable<readonly [string, string]>): void {
    manager = cityManager;
    active = true;
    citiesOf.clear();
    capitalOf.clear();
    restingUntil.clear();
    appeared.clear();
    pending = [];
    firstStop = null;
    applied.clear();
    for (const c of cityManager.getCities()) {
        if (!c.factionId) continue;
        applied.set(c.id, c.factionId);
        own(c.id, c.factionId);
    }
    for (const [f, c] of capitals) capitalOf.set(f, c);
    for (const f of new Set([...capitalOf.keys(), ...citiesOf.keys()])) settleCapital(f);
    cityManager.onOwnerChanged = onOwnerChanged;
    setMeleeCityGeneralsProvider(cityGenerals, meleeStationOf, cityGuards);
}

function readHistory(): { game: number; last: Record<string, number> } {
    try {
        const h = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '');
        if (typeof h?.game === 'number' && h.last && typeof h.last === 'object') return h;
    } catch { /* 没有记录或记录坏了：从头轮 */ }
    return { game: 0, last: {} };
}

/**
 * 抽这一局：谁登场、各在哪座据点、玩家先去跟哪家。地图还没建就能抽，开局镜头和出生地要用；
 * 铺到地图上（syncMeleeRandomOwners）用的是同一次抽的结果。
 */
function drawOpening(): NonNullable<typeof drawn> {
    if (drawn) return drawn;
    const r = rosterOf();
    const history = readHistory();
    const seats = rollMeleeSeats(r, history.last);
    history.game++;
    for (const f of seats.keys()) if (r.factions.get(f)!.generals.length < MELEE_BIG_FACTION) history.last[f] = history.game;
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); } catch { /* 存不下就下次从头轮 */ }
    const factionId = pickMeleeFirstFaction(r, seats);
    return (drawn = { seats, first: { factionId, cityId: seats.get(factionId)! } });
}

/** 乱斗的出生据点：这一局第一家要跟的势力的登场据点 */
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
        const factionId = owners.get(id)!;
        const city = cityManager.getCity(id);
        if (!city || city.factionId === factionId) continue;
        cityManager.updateCity(id, { factionId }, { skipCaptureLog: true });
    }
    takeOver(cityManager, seats);
    firstStop = first;
    for (const { id } of CITIES_V2) setMeleeOpeningGarrison(id);
}

/** 城里有几员武将：在歇的也算，领兵在外的不算 */
function generalCountAt(cityId: string): number {
    const out = afield();
    return [...commandersAt(cityId), ...wardensAt(cityId)].filter((id) => !out.has(id)).length;
}

/**
 * 驻军长到多少为止：城里的武将一员一万；内地城至少一万，边境城至少屯到上限的一半（萨珊势力屯满）。都不过上限，首都也按自己的城型。
 * 🔴 [2026-12-27 主人「增兵……优先安排到边境据点」「首都是不是也应该吞兵」]
 */
export function meleeGarrisonTarget(city: Pick<City, 'id' | 'type' | 'buildingStyle' | 'factionId'>, border: boolean): number {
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

/** 首都里现在能出征的本势力武将，名将在前。不是首都就没有 */
export function idleMeleeGenerals(cityId: string, busy: ReadonlySet<string>): string[] {
    return active ? cityGenerals(cityId).filter((id) => !busy.has(id)) : [];
}

/** 城里现在能守城的武将：本势力的在前，降将在后 */
export function idleMeleeGuards(cityId: string, busy: ReadonlySet<string>): string[] {
    return active ? cityGuards(cityId).filter((id) => !busy.has(id)) : [];
}

export function meleeCapitalOf(factionId: string | null | undefined): string | null {
    return (active && factionId && capitalOf.get(factionId)) || null;
}

// ── 复国 ──────────────────────────────────────────────

/** 新一轮开始：哪个军团已经没有在场势力在用，就排队等复国。每个文化都有自己的军团，军团到齐文化就到齐 */
export function noteMeleeRoundStart(): void {
    if (!active) return;
    pending = [...rosterOf().usersOfLegion].filter(([, users]) => !users.some((f) => citiesOf.has(f))).map(([l]) => l);
}

function legionPresent(legion: string): boolean {
    return (rosterOf().usersOfLegion.get(legion) ?? []).some((f) => citiesOf.has(f));
}

/** 能让这家复国的据点：在自己的历史据点里，不是别家的首都，附近没有军团。守在那里的旧部据城而起 */
function restorationSeat(factionId: string, blocked: (cityId: string) => boolean, onlyFrom?: string): string | null {
    const free = rosterOf().factions.get(factionId)!.seats.filter(({ cityId }) => {
        const owner = manager!.getCity(cityId)?.factionId;
        return !!owner && (!onlyFrom || owner === onlyFrom) && !capitalOwner(cityId) && !blocked(cityId);
    });
    return weightedOrder(free, (s) => s.weight)[0]?.cityId ?? null;
}

function pickRestoration(
    factionIds: readonly string[],
    blocked: (cityId: string) => boolean,
    onlyFrom?: string,
): { factionId: string; cityId: string } | null {
    // 武将全都败阵在歇的那家先不复国，免得立了旗却没有将
    const dead = factionIds.filter((f) => !citiesOf.has(f) && rosterOf().factions.get(f)!.generals.some((g) => !isResting(g.id)));
    const byStrength = weightedOrder(dead, (f) => rosterOf().factions.get(f)!.generals.length);
    // 本局没登场过的优先，没有别家可选才由灭亡的那家自己复国
    for (const factionId of byStrength.sort((a, b) => Number(appeared.has(a)) - Number(appeared.has(b)))) {
        const cityId = restorationSeat(factionId, blocked, onlyFrom);
        if (cityId) return { factionId, cityId };
    }
    return null;
}

/** 下一处该复国的：本局亡了国的普鲁势力先来（GameConfig MELEE_TRAITS.PURU），再补缺席的军团。暂时没有空当的留在队里，下次再试 */
export function nextMeleeRestoration(blocked: (cityId: string) => boolean): { factionId: string; cityId: string } | null {
    if (!active) return null;
    const puru = pickRestoration([...appeared].filter((f) => meleeTraitCulture(f) === 'PURU'), blocked);
    if (puru) return puru;
    pending = pending.filter((l) => !legionPresent(l));
    for (const legion of pending) {
        const hit = pickRestoration(rosterOf().usersOfLegion.get(legion) ?? [], blocked);
        if (hit) return hit;
    }
    return null;
}

/** 一家独大时，从它占着的历史据点里挑一家亡国势力复国 */
export function pickMeleeRestorationFrom(
    largestFactionId: string,
    blocked: (cityId: string) => boolean,
): { factionId: string; cityId: string } | null {
    return active ? pickRestoration([...rosterOf().factions.keys()], blocked, largestFactionId) : null;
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

/** 武将现在在哪座据点：自家在场就在首都，否则在老家 */
export function meleeStationOf(generalId: string): string | null {
    const g = rosterOf().generals.get(generalId);
    return g ? capitalOf.get(g.factionId) ?? g.homeCityId : null;
}

// ── 存档 ──────────────────────────────────────────────

export function getMeleeSaveState(): MeleeSaveState | undefined {
    if (!active) return undefined;
    const now = nowSeconds();
    return {
        appeared: [...appeared],
        pending: [...pending],
        capitals: Object.fromEntries(capitalOf),
        resting: Object.fromEntries([...restingUntil].filter(([, until]) => until > now).map(([id, until]) => [id, until - now])),
    };
}

/** 读档：归属已经照存档灌回，按现状接管，不再重抽 */
export function restoreMeleeWorld(cityManager: CityManager, save?: MeleeSaveState): void {
    takeOver(cityManager, Object.entries(save?.capitals ?? {}));
    for (const f of save?.appeared ?? []) appeared.add(f);
    pending = save?.pending ?? [];
    for (const [id, left] of Object.entries(save?.resting ?? {})) restingUntil.set(id, nowSeconds() + left);
}
