/**
 * 乱斗的势力据点绑定、武将驻守与复国。
 * 🔴 [2026-12-27 主人令「可以，按这个方案执行」] 方案见 docs/02-design/乱斗模式方案-2026-12-27.md。
 * 🔴 [2026-12-28 主人令「乱斗模式，没有亡国的逻辑……一个势力会被安排到一个据点，例如，刘汉在汉中，那么此局刘汉以及所有武将，就和汉中绑定。其他没有武将的据点，就没有武将吧……汉中被李唐占领，那么刘汉的武将就替李唐守汉中。不能出征。除非复国」]
 *   · 每局开局抽一次各家绑定的据点和其余据点的归属（meleeSeating），所有势力都在场；局中城被占照常换主，不重抽、不迁都、无亡国；
 *   · 绑定据点归本家时，本势力武将全驻在此城，能守城也能领兵出征；
 *   · 绑定据点被别家占领后，本势力武将仍留在该城替占领方守城，不能出征，直到在此复国（或夺回）；
 *   · 没有势力落脚的关隘要塞，各派一员史上有关的武将把守，关隘归他的势力；他整局守在那里，不随军出征，关隘失守就替占领方守；
 *     🔴 [2026-12-29 主人「专门给这个关隘要塞安排一个武将过来把守」]
 *   · 其余没有绑定势力的据点整局没有武将，靠驻军守城；
 *   · 军团溃败、绑定据点易主失守时在城里的武将歇一年（来去如风的文化歇半年）；
 *   · 复国只在玩家找上门时发生：失守势力的武将和别家一样有机会被玩家选中，玩家到了城下，他就据城起兵、换回本家旗号；
 *     只有普鲁文化的势力会自己复国（GameConfig MELEE_TRAITS.PURU）；
 *     🔴 [2026-12-29 主人令「先不要现在的复国系统……等以后玩家正好要去找这个武将的时候，就可以让这个武将的势力复国」]
 *   · 离开乱斗：还挂着本模块所给势力的城还原成原主；
 *   · 不走占城流程（`skipCaptureLog`）：不播报、不冒烟。
 * 远征模式用同一套，只是 16 家正统王朝的武将、据点都并进华夏一家（见 expedition.ts）。
 */
import { getCityMaxTroops } from '../config/CityConfig';
import { GameConfig } from '../config/GameConfig';
import { CITIES_V2 } from '../data/cities_v2';
import { getDefaultCityFactionId, getFactionIdOfGeneral, setFactionMerge, setMeleeCityGeneralsProvider } from '../data/FactionGenerals';
import { MELEE_LEAD_FACTIONS } from '../player/MeleeFactionPick';
import type { City, CityType } from '../types/core';
import type { CityManager } from '../world/CityManager';
import { HUAXIA, inHuaxia, toExpeditionRoster, toExpeditionSeats } from './expedition';
import {
    buildMeleeRoster,
    fillMeleeOwners,
    rollMeleePassGuards,
    rollMeleeSeats,
    weightedOrder,
    type MeleeGeneral,
    type MeleeRoster,
} from './meleeSeating';

/** 开局驻军按城里一员武将一万算；军团带多少兵与武将人数无关 */
const MELEE_CORPS_TROOPS = 10_000;
/** 军团溃败、丢了城的武将歇这么多游戏秒（一年）才能再守城、再出征 */
const DEFEATED_REST_SECONDS = 60;

export interface MeleeSaveState {
    /** 势力 → 本局绑定据点 */
    seats?: Record<string, string>;
    /** 关隘要塞 → 派去把守的武将 */
    guards?: Record<string, string>;
    /** 这一局是远征 */
    expedition?: boolean;
    /** 在歇的武将 → 还要歇多少游戏秒 */
    resting?: Record<string, number>;
}

let roster: MeleeRoster | null = null;
/** 远征的名册；这一局走不走远征看 expedition */
let expeditionRoster: MeleeRoster | null = null;
let expedition = false;
let manager: CityManager | null = null;
let active = false;
const applied = new Map<string, string>();
/** 势力 → 本局绑定据点（整局固定，不随易主改变） */
const seatOf = new Map<string, string>();
/** 本局的目标城，见 meleeTargetSeats */
let targets: { culture: string; cityId: string }[] | null = null;
/** 据点 → 本局绑定在此的势力（至多一家，整局固定） */
const boundOf = new Map<string, string>();
/** 关隘要塞 → 派去把守的武将（整局固定） */
const guardOf = new Map<string, string>();
/** 派去守关的武将 → 他守的关隘 */
const postOf = new Map<string, string>();
const restingUntil = new Map<string, number>();
let nowSeconds: () => number = () => 0;
let afield: () => ReadonlySet<string> = () => new Set();

export function setMeleeTimeSource(fn: () => number): void { nowSeconds = fn; }
/** 现在领兵在外的武将 */
export function setMeleeAfieldSource(fn: () => ReadonlySet<string>): void { afield = fn; }
/** 乱斗的世界规则在起作用：乱斗、远征都算 */
export function isMeleeWorld(): boolean { return active; }
/** 这一局是远征 */
export function isExpedition(): boolean { return active && expedition; }

function baseRoster(): MeleeRoster { return (roster ??= buildMeleeRoster()); }
function rosterOf(): MeleeRoster { return expedition ? (expeditionRoster ??= toExpeditionRoster(baseRoster())) : baseRoster(); }

/** 走不走远征：换名册，16 家的武将改算华夏的人 */
function setExpedition(on: boolean): void {
    expedition = on;
    rankedIds.clear();
    setFactionMerge(on ? inHuaxia : null);
}

function isResting(generalId: string): boolean {
    const until = restingUntil.get(generalId);
    if (until === undefined) return false;
    if (until > nowSeconds()) return true;
    restingUntil.delete(generalId);
    return false;
}

/** 军团溃败、丢了城的武将歇一年；「来去如风」的文化只歇半年 */
export function restMeleeGenerals(generalIds: Iterable<string>): void {
    if (!active) return;
    const { STEPPE_CULTURES, STEPPE_DEFEAT_REST } = GameConfig.CULTURE_COMBAT;
    for (const id of generalIds) {
        const steppe = STEPPE_CULTURES.includes(meleeCultureOfFaction(getFactionIdOfGeneral(id)) ?? '');
        restingUntil.set(id, nowSeconds() + DEFEATED_REST_SECONDS * (steppe ? STEPPE_DEFEAT_REST : 1));
    }
}

function awake(ids: readonly string[]): readonly string[] {
    return restingUntil.size ? ids.filter((id) => !isResting(id)) : ids;
}

/** 名将在前，同一档里随机 */
function idsByFame(list: readonly MeleeGeneral[]): string[] {
    return weightedOrder(list, () => 1).sort((a, b) => Number(b.famous) - Number(a.famous)).map((g) => g.id);
}

const rankedIds = new Map<string, string[]>();
/** 在本家据点的武将；派去守关的不算 */
function generalsOf(factionId: string): readonly string[] {
    let ids = rankedIds.get(factionId);
    if (!ids) rankedIds.set(factionId, ids = idsByFame((rosterOf().factions.get(factionId)?.generals ?? []).filter((g) => !postOf.has(g.id))));
    return ids;
}

/**
 * 重排这家武将的先后，下一次出征、守城就换一批人。只在起完一支兵、守完一仗时调：
 * 一场仗从开打到收场先后不变，立绘栏、战场、解说取到的才是同一批人。
 * 🔴 [2026-12-29 主人「为什么副将总是那几位？」]
 */
export function remixMeleeGenerals(factionId: string | null | undefined): void { if (factionId) rankedIds.delete(factionId); }

/** 这座城守完一仗，重排守将的先后 */
export function remixMeleeGuards(cityId: string): void { remixMeleeGenerals(boundOf.get(cityId)); }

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

/** 驻在这座城的武将：绑定势力的全部武将，或派来守关的那一员。都没有就是空 */
function stationedAt(cityId: string): readonly string[] {
    const bound = boundOf.get(cityId), guard = guardOf.get(cityId);
    return bound ? generalsOf(bound) : guard ? [guard] : [];
}

/** 守城的武将：整局驻在此城（被占领后替占领方守城） */
function guardsAt(cityId: string, away: ReadonlySet<string>): string[] {
    return awake(stationedAt(cityId)).filter((id) => !away.has(id));
}

/** 能守城的武将 */
function cityGuards(cityId: string): readonly string[] { return guardsAt(cityId, afield()); }

function bind(factionId: string, cityId: string): void {
    seatOf.set(factionId, cityId);
    targets = null;
    boundOf.set(cityId, factionId);
}

function onOwnerChanged(cityId: string, _from: string, to: string): void {
    const ids = stationedAt(cityId);
    if (!ids.length) return;
    if (to === (boundOf.get(cityId) ?? getFactionIdOfGeneral(ids[0]))) {
        for (const id of ids) restingUntil.delete(id);
        return;
    }
    // 城破时在城里的武将算败阵歇一年；领兵在外的不算
    const out = afield();
    restMeleeGenerals(ids.filter((id) => !out.has(id)));
}

/** 照地图上现在的归属与绑定据点接管乱斗世界（开局抽完、读档以后各调一次） */
function takeOver(cityManager: CityManager, seats: Iterable<readonly [string, string]>, guards: Iterable<readonly [string, string]>): void {
    const r = rosterOf();
    manager = cityManager;
    active = true;
    seatOf.clear();
    targets = null;
    boundOf.clear();
    guardOf.clear();
    postOf.clear();
    restingUntil.clear();
    applied.clear();
    rankedIds.clear();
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
    for (const [c, g] of guards) {
        if (!r.generals.has(g) || !manager.getCity(c) || boundOf.has(c) || postOf.has(g)) continue;
        guardOf.set(c, g);
        postOf.set(g, c);
    }
    cityManager.onOwnerChanged = onOwnerChanged;
    setMeleeCityGeneralsProvider(cityGenerals, meleeStationOf, cityGuards);
}

function expeditionSeats(seats: ReadonlyMap<string, string>): Map<string, string> {
    return toExpeditionSeats(seats, (id) => TYPE_OF.get(id));
}

/** mode：null 离开；乱斗、远征互换时先还原再重抽 */
export function syncMeleeRandomOwners(cityManager: CityManager, mode: 'melee' | 'expedition' | null): void {
    const exp = mode === 'expedition';
    if (active && mode && exp === expedition) return;
    if (active) {
        active = false;
        setExpedition(false);
        cityManager.onOwnerChanged = null;
        setMeleeCityGeneralsProvider(null, null, null);
        for (const [cityId, factionId] of applied) {
            const orig = getDefaultCityFactionId(cityId);
            if (factionId !== orig && cityManager.getCity(cityId)?.factionId === factionId) {
                cityManager.updateCity(cityId, { factionId: orig }, { skipCaptureLog: true });
            }
        }
        applied.clear();
    }
    if (!mode) return;
    const r = baseRoster();
    const seats = rollMeleeSeats(r);

    // 远征也先照各家分好城，再把 16 家的并给华夏
    const guards = rollMeleePassGuards(r, seats);
    const owners = fillMeleeOwners(r, seats, guards);
    if (exp) for (const [c, f] of owners) owners.set(c, inHuaxia(f));
    setExpedition(exp);
    for (const { id } of CITIES_V2) {
        const factionId = owners.get(id);
        const city = cityManager.getCity(id);
        if (!factionId || !city || city.factionId === factionId) continue;
        cityManager.updateCity(id, { factionId }, { skipCaptureLog: true });
    }
    takeOver(cityManager, exp ? expeditionSeats(seats) : seats, guards);
    for (const { id } of CITIES_V2) setMeleeOpeningGarrison(id);
}

/** 城里有几员武将：在歇的也算，领兵在外的不算 */
function generalCountAt(cityId: string): number {
    const out = afield();
    return stationedAt(cityId).filter((id) => !out.has(id)).length;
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

/** 绑定据点仍归本家时，城里现在能出征的本势力武将，名将在前。否则为空 */
export function idleMeleeGenerals(cityId: string, busy: ReadonlySet<string>): string[] {
    return active ? cityGenerals(cityId).filter((id) => !busy.has(id)) : [];
}

/** 能随远征军出征的名将，不论首都还在不在手里；在歇的、守关的、领兵在外的不算 */
export function idleExpeditionGenerals(busy: ReadonlySet<string>): string[] {
    return isExpedition() ? awake(generalsOf(HUAXIA)).filter((id) => isMeleeFamous(id) && !busy.has(id)) : [];
}

/** 城里现在能守城的武将 */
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

/** 绑定据点被别家占着时，城里歇好了、没在外领兵的本家武将，名将在前。据点还在本家手里、或没有绑定势力，都是空 */
export function captiveMeleeGenerals(cityId: string): string[] {
    const bound = active ? boundOf.get(cityId) : undefined;
    if (!bound || manager?.getCity(cityId)?.factionId === bound) return [];
    return guardsAt(cityId, afield());
}

/** 普鲁·败而复国：失守的普鲁势力，城中武将歇好了就自己在原据点复国，不等玩家找上门 */
export function nextPuruRestoration(blocked: (cityId: string) => boolean): { factionId: string; cityId: string } | null {
    if (!active) return null;
    const ready = [...seatOf].filter(([f, cityId]) =>
        meleeTraitCulture(f) === 'PURU' && !blocked(cityId) && captiveMeleeGenerals(cityId).length > 0);
    const hit = weightedOrder(ready, ([f]) => rosterOf().factions.get(f)!.generals.length)[0];
    return hit ? { factionId: hit[0], cityId: hit[1] } : null;
}

// ── 跟随要用的查询 ──────────────────────────────────────

export function meleeCultureOfFaction(factionId: string | null | undefined): string | null {
    return (factionId && rosterOf().factions.get(factionId)?.culture) || null;
}

/** 乱斗里这家势力的文化，用来查七个文化各自专属的特长（GameConfig MELEE_TRAITS）；不在乱斗里是空 */
export function meleeTraitCulture(factionId: string | null | undefined): string | null {
    return active ? meleeCultureOfFaction(factionId) : null;
}

/** 只管海外领地的势力（2026-12-29 主人令本土与海外分家）。打西班牙、葡萄牙要打本土那家，不去利马、果阿（2026-12-30 主人点头） */
const OVERSEAS_FACTIONS = new Set(['putaoya_diguo', 'xishu_meizhou', 'xishu_dongyin', 'helan_dongyin', 'helan_xiyin', 'yingshu_yindu', 'yingshu_meizhou', 'fashu_meizhou', 'faguo_dongyin']);

/** 目标城先挑大的，大城、中城算同一档 */
const CITY_SIZE: Record<CityType, number> = { big_city: 4, medium_city: 4, small_city: 3, pass: 2, stockade: 1 };
/** 同档里抽目标城的分量：一员武将算 1，名将算 3 */
const FAMOUS_WEIGHT = 3;
const TYPE_OF = new Map(CITIES_V2.map((c) => [c.id, c.type]));

/**
 * 每个文化一座目标城：在各家的绑定据点里先看城型，大城、中城同一档，其后是小城、关隘、城寨；同档按武将多少加权抽一座，整局不变。
 * 随机数从各家登场据点算出来：每局登场不同，抽中的就不同；读档以后登场据点照旧，抽中的也照旧，不用另存。
 * 优先跟的十六家（MELEE_LEAD_FACTIONS）和海外领地不算。
 * 🔴 [2026-12-30 主人令「作为目标城，就设计一个标准，要么优先大城，中城，小城。要么优先武将多少」，听了建议后定按城型；同日「同级的就随机呗。这样才有多样性」「改，大城中城同档，按武将多少加权抽」]
 * 🔴 [2026-12-30 主人令「打69文化目标据点的时候，不选这16家的势力据点，但是路过该打还打，只是不选了」]
 */
export function meleeTargetSeats(): readonly { culture: string; cityId: string }[] {
    if (!active) return [];
    if (targets) return targets;
    const roll = hashOf([...seatOf].map(([f, c]) => f + c).sort().join());
    const top = new Map<string, { size: number; luck: number; cityId: string }>();
    for (const f of rosterOf().factions.values()) {
        const cityId = seatOf.get(f.id);
        if (!cityId || MELEE_LEAD_FACTIONS.includes(f.id) || OVERSEAS_FACTIONS.has(f.id)) continue;
        const size = CITY_SIZE[TYPE_OF.get(cityId)!], best = top.get(f.culture);
        const weight = f.generals.reduce((n, g) => n + (g.famous ? FAMOUS_WEIGHT : 1), 0);
        const luck = Math.log((hashOf(cityId + roll) + 1) / 2 ** 32) / weight;   // 各抽一个数、取最大，抽中的机会正好与分量成正比
        if (!best || size > best.size || (size === best.size && luck > best.luck)) top.set(f.culture, { size, luck, cityId });
    }
    return targets = [...top].map(([culture, t]) => ({ culture, cityId: t.cityId }));
}

function hashOf(text: string): number {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
}

/** 本局绑在这座据点的势力，不论据点现在归谁 */
export function meleeBoundFactionOf(cityId: string): string | null {
    return (active && boundOf.get(cityId)) || null;
}

export function meleeLegionOfGeneral(generalId: string): string | null {
    return rosterOf().generals.get(generalId)?.legion || null;
}

export function isMeleeFamous(generalId: string): boolean {
    return !!rosterOf().generals.get(generalId)?.famous;
}

/** 武将整局固定在本势力绑定的据点；派去守关的在关隘 */
export function meleeStationOf(generalId: string): string | null {
    const post = postOf.get(generalId);
    if (post) return post;
    const g = rosterOf().generals.get(generalId);
    return g ? seatOf.get(g.factionId) ?? null : null;
}

// ── 存档 ──────────────────────────────────────────────

export function getMeleeSaveState(): MeleeSaveState | undefined {
    if (!active) return undefined;
    const now = nowSeconds();
    return {
        expedition: expedition || undefined,
        seats: Object.fromEntries(seatOf),
        guards: Object.fromEntries(guardOf),
        resting: Object.fromEntries([...restingUntil].filter(([, until]) => until > now).map(([id, until]) => [id, until - now])),
    };
}

/** 读档：归属已经照存档灌回，按现状接管，不再重抽 */
export function restoreMeleeWorld(cityManager: CityManager, save?: MeleeSaveState): void {
    const legacy = save as (MeleeSaveState & { capitals?: Record<string, string> }) | undefined;
    setExpedition(!!save?.expedition);
    takeOver(cityManager, Object.entries(save?.seats ?? legacy?.capitals ?? {}), Object.entries(save?.guards ?? {}));
    for (const [id, left] of Object.entries(save?.resting ?? {})) restingUntil.set(id, nowSeconds() + left);
}
