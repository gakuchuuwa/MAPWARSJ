/**
 * 编年史导演层（2026-11-13）：历史模式下按主线逐场推演。
 * 只管「演到第几场、这一场跟谁、打哪一仗、念哪两段」；走路、会面、开战、播报全部交给现有经典战管线。
 * 总方针见 `docs/02-design/systems/编年史自动推进-设计方案-2026-11-12.md` 〇节。
 */
import { GameConfig } from '../../config/GameConfig';
import type { GeneralFirstBattle } from '../GeneralFirstBattles';
import { getFactionIdOfGeneral } from '../FactionGenerals';
import { getGameMode } from '../generalOnStage';
import { CHRONICLE_MAINLINE } from './ChronicleMainline.generated';
import type { ChronicleMainlineEvent } from './ChronicleTypes';
import { CHRONICLE_CITY_OWNERSHIP } from './ChronicleCityOwnership';
import { FACTION_SPAN } from '../FactionLifeYears';

let active = false;
let index = 0;
/** 已播过的区域转场屏；随存档保存，读档／换场不得再播。 */
const briefedBridgeBattleIds = new Set<string>();
/**
 * 编年史改写的归属（据点 → 势力 ＋ 改写当年）：优先于同年及更早的历年归属表项。
 * route＝随行军团路过改旗：🔴 [2026-11-30 主人报障「佩拉军团经过不变、时代到了也不变」] 跨年回到历年归属表（史实）；
 * 表里下一次易手正好归改旗方（先打下、后入表）才保持到那一年。原先一直挂到表里下一行，最长卡两千年（审计 tools/chronicle/audit-route-claim-stuck.mts）。
 * 🔴 [2026-11-30 主人「变化的时候一定是要在次年，不然军团还没打呢，就变了旗帜了」] 改旗那支军团还在打（本场或同将连战／续行）就一直算数；
 *    heldTo＝最后一个仍算数的年份，打完后跨入 heldTo 的次年才回表。
 */
type CityOwnerEntry = { factionId: string; year: number; route?: true; eventId?: string; heldTo?: number };
const cityOwners = new Map<string, CityOwnerEntry>();

export function setChronicleCityOwner(cityId: string, factionId: string, opts?: { route?: boolean }): void {
    const ev = currentChronicleEvent();
    const year = ev?.year ?? Number.NEGATIVE_INFINITY;
    cityOwners.set(cityId, {
        factionId,
        year,
        ...(opts?.route ? { route: true as const, eventId: ev?.id, heldTo: year } : {}),
    });
}

/**
 * 改旗那支军团是否还在打：当前场就是改旗那一场，或从那一场起一路是同将连战／换将续行（fromPrevField）接到当前场。
 * 这期间跨年也不回表（主人「军团还没打呢，就变了旗帜了」）。
 */
function campaignStillRunning(eventId: string | undefined): boolean {
    if (!eventId || !isChronicleActive()) return false;
    const from = CHRONICLE_MAINLINE.findIndex((e) => e.id === eventId);
    if (from < 0 || from > index) return false;
    for (let i = from + 1; i <= index; i++) {
        const e = CHRONICLE_MAINLINE[i];
        if (e.leadGeneralId !== CHRONICLE_MAINLINE[i - 1].leadGeneralId && !e.fromPrevField) return false;
    }
    return true;
}

/** 路过改旗在 year 年是否还算数（见 cityOwners 头注）；eventRunning＝改旗那支军团还在打 */
export function routeClaimHolds(
    cityId: string,
    claim: { factionId: string; year: number; heldTo?: number },
    year: number,
    eventRunning = false,
): boolean {
    if (eventRunning || year <= (claim.heldTo ?? claim.year)) return true;
    const next = CHRONICLE_CITY_OWNERSHIP[cityId]?.find((r) => r[0] > claim.year);
    return !!next && next[1] === claim.factionId;
}

/** 编年史推演中某年各据点的史实归属（历年归属表 ＋ 战事改写）；不在推演中返回空 */
export function chronicleOwnershipAt(year: number): ReadonlyMap<string, string> {
    const out = new Map<string, string>();
    if (!isChronicleActive()) return out;
    const tableYear = new Map<string, number>();
    // 🔴 [2026-12-01 主人「亚历山大行军的时候，有的据点还没路过呢，就变旗了」] 跨年那一刻表里翻给本场主导势力的据点
    //    （上一场那年还没生效的行），本场打完之前先留旧主：路过的由路过改旗翻，没路过的打完这场再翻（GameApp 收场重套）。
    const ev = currentChronicleEvent();
    const prevEv = index > 0 ? CHRONICLE_MAINLINE[index - 1] : undefined;
    const lead = ev && prevEv ? resolveChronicleLeadFactionId(ev) : null;
    for (const [cityId, rows] of Object.entries(CHRONICLE_CITY_OWNERSHIP)) {
        let hit: readonly [number, string] | undefined;
        let before: readonly [number, string] | undefined;
        for (const row of rows) {
            if (row[0] < year || (row === rows[0] && row[0] === year && year <= GameConfig.TIME.TIMELINE_START_YEAR)) { before = hit; hit = row; }
        }
        if (hit && before && lead && hit[1] === lead && before[1] !== lead && hit[0] >= prevEv!.year) hit = before;
        if (hit) { out.set(cityId, hit[1]); tableYear.set(cityId, hit[0]); }
    }
    for (const [cityId, o] of cityOwners) {
        if (o.route) {
            const running = campaignStillRunning(o.eventId);
            if (running) o.heldTo = Math.max(o.heldTo ?? o.year, year);   // 仗没打完跨了年：顺延，打完后的次年才回表
            if (!routeClaimHolds(cityId, o, year, running)) continue;
        }
        if (o.year <= year && o.year >= (tableYear.get(cityId) ?? Number.NEGATIVE_INFINITY)) out.set(cityId, o.factionId);
    }
    // 🔴 [2026-11-30 主人令「没有势力了，就归文化呀」「就跟开局一样，那些没有势力的据点，都归文化」]
    //    归属的势力这一年已灭亡（或尚未建立）→ 同开局无主据点，归文化（panshu＝无势力，旗面贴据点文化符号）
    for (const [cityId, f] of out) {
        const span = FACTION_SPAN[f];
        if (span && (year < span.start || year > span.end)) out.set(cityId, 'panshu');
    }
    return out;
}
const BY_BATTLE_ID = new Map<string, ChronicleMainlineEvent>(
    CHRONICLE_MAINLINE.filter((e) => e.battle).map((e) => [e.battle!.battleId!, e]),
);

/** 新开一局历史模式：从主线第一场演起 */
export function startChronicle(): void {
    active = CHRONICLE_MAINLINE.length > 0;
    index = 0;
    cityOwners.clear();
    briefedBridgeBattleIds.clear();
}

/** 编年史正在推演（历史模式、已开演、主线未演完） */
export function isChronicleActive(): boolean {
    return active && getGameMode() === 'centenarian' && index < CHRONICLE_MAINLINE.length;
}

export function currentChronicleEvent(): ChronicleMainlineEvent | null {
    return isChronicleActive() ? CHRONICLE_MAINLINE[index] : null;
}

export function firstChronicleEvent(): ChronicleMainlineEvent | null {
    return CHRONICLE_MAINLINE[0] ?? null;
}

export interface ChronicleSaveState {
    active: boolean;
    index: number;
    /** 当前场的事件 ID（2026-11-16 起）：主线重排顺序后按 ID 恢复，序号只作旧档兜底 */
    eventId?: string;
    cityOwners: [string, CityOwnerEntry][];
    /** 已消费的区域转场屏（旧档缺省时为空） */
    briefedBridgeBattleIds?: string[];
}

export function getChronicleSaveState(): ChronicleSaveState {
    return {
        active,
        index,
        eventId: CHRONICLE_MAINLINE[index]?.id,
        cityOwners: [...cityOwners.entries()],
        briefedBridgeBattleIds: [...briefedBridgeBattleIds],
    };
}

export function restoreChronicleSaveState(state: ChronicleSaveState | null | undefined): void {
    cityOwners.clear();
    briefedBridgeBattleIds.clear();
    if (!state) {
        active = false;
        index = 0;
        return;
    }
    active = !!state.active && CHRONICLE_MAINLINE.length > 0;
    const maxIdx = CHRONICLE_MAINLINE.length;
    const byId = state.eventId ? CHRONICLE_MAINLINE.findIndex((e) => e.id === state.eventId) : -1;
    index = byId >= 0 ? byId : Math.max(0, Math.min(maxIdx, Math.floor(state.index || 0)));
    if (Array.isArray(state.cityOwners)) {
        for (const [cityId, entry] of state.cityOwners) {
            if (typeof cityId === 'string' && entry && typeof entry.factionId === 'string') {
                cityOwners.set(cityId, {
                    factionId: entry.factionId,
                    year: Number.isFinite(entry.year) ? entry.year : Number.NEGATIVE_INFINITY,
                    ...(entry.route ? {
                        route: true as const,
                        eventId: typeof entry.eventId === 'string' ? entry.eventId : undefined,
                        heldTo: Number.isFinite(entry.heldTo) ? entry.heldTo : undefined,
                    } : {}),
                });
            }
        }
    }
    if (Array.isArray(state.briefedBridgeBattleIds)) {
        for (const battleId of state.briefedBridgeBattleIds) {
            if (typeof battleId === 'string' && BY_BATTLE_ID.has(battleId)) briefedBridgeBattleIds.add(battleId);
        }
    }
}

export function stopChronicle(): void {
    active = false;
    index = 0;
    cityOwners.clear();
    briefedBridgeBattleIds.clear();
}

/** 推进到下一场；返回新的当前场（演完为 null） */
/** 🔴 [2026-11-24 主人「军情面板用文字展现战争历史，一定要真实」] 主线一场演完（正常推进）时通知；跳年跳过的场次不通知 */
const concludedListeners: ((ev: ChronicleMainlineEvent) => void)[] = [];
export function onChronicleEventConcluded(fn: (ev: ChronicleMainlineEvent) => void): void {
    concludedListeners.push(fn);
}

export function advanceChronicle(): ChronicleMainlineEvent | null {
    if (!isChronicleActive()) return null;
    const done = CHRONICLE_MAINLINE[index];
    index++;
    if (done) for (const fn of concludedListeners) {
        try { fn(done); } catch (e) { console.warn('[编年史] 场次结束通知出错', e); }
    }
    return currentChronicleEvent();
}

/**
 * 🔴 [2026-11-18 主人「跳年时主线跟着跳，跳过的场次按史实结算」] 玩家跳年：主线挪到该年（含）以后的第一场，
 * 战事改写按史实重放到那一场之前（往前跳、往后跳同一口径；路过改旗的临时归属随之作废）。
 * 返回 true＝主线进度确实变了；目标年还在当前场之前或就在当前场，不动。
 */
export function seekChronicleToYear(year: number): boolean {
    if (!isChronicleActive() && !(active && getGameMode() === 'centenarian')) return false;
    let k = CHRONICLE_MAINLINE.findIndex((e) => e.year >= year);
    if (k < 0) k = CHRONICLE_MAINLINE.length;
    if (k === index) return false;
    index = k;
    cityOwners.clear();
    for (let i = 0; i < k; i++) {
        const ev = CHRONICLE_MAINLINE[i];
        const b = ev.battle;
        if (!b) continue;
        for (const c of [...(b.chronicleCity ? [b.chronicleCity] : []), ...(b.chronicleCitiesAfter ?? []), ...(b.chronicleOccupyAfter ? [b.chronicleOccupyAfter] : [])]) {
            cityOwners.set(c.cityId, { factionId: c.after, year: ev.year });
        }
    }
    return true;
}

/** 这位武将眼下该打的编年史之战（只认当前场的随行主将） */
export function chronicleBattleFor(generalId: string | null | undefined): GeneralFirstBattle | null {
    const ev = currentChronicleEvent();
    if (!ev || ev.kind !== 'battle' || !ev.battle || ev.leadGeneralId !== generalId) return null;
    return ev.battle;
}

export function getChronicleBattleById(battleId: string | null | undefined): GeneralFirstBattle | null {
    return (battleId && BY_BATTLE_ID.get(battleId)?.battle) || null;
}

export function getChronicleEventByBattleId(battleId: string | null | undefined): ChronicleMainlineEvent | null {
    return (battleId && BY_BATTLE_ID.get(battleId)) || null;
}

/**
 * 取出当前场尚未播过的区域转场屏，并在入播队列前立刻记为已消费。
 * 这使同场重入、读档及战场等待后的 tick 都不会把转场屏重新插回队列。
 */
export function consumeChronicleBridge(battleId: string | null | undefined): string[] {
    if (!battleId || !isChronicleActive() || currentChronicleEvent()?.battle?.battleId !== battleId) return [];
    const bridge = BY_BATTLE_ID.get(battleId)?.bridge?.map((line) => line.trim()).filter(Boolean) ?? [];
    if (!bridge.length || briefedBridgeBattleIds.has(battleId)) return [];
    briefedBridgeBattleIds.add(battleId);
    return bridge;
}

/**
 * 🔴 [2026-11-27 R2.3] 本场随行势力：`leadFactionId` 优先，否则档案势力。
 * 供起兵／续行／沿途改旗／敌我判定单一入口，避免漏改穿帮。
 */
export function resolveChronicleLeadFactionId(
    evOrBattle: { leadFactionId?: string; generalId?: string; leadGeneralId?: string } | null | undefined,
    generalId?: string | null,
): string | null {
    if (evOrBattle?.leadFactionId) return evOrBattle.leadFactionId;
    const gid =
        generalId
        ?? evOrBattle?.generalId
        ?? evOrBattle?.leadGeneralId
        ?? null;
    return gid ? getFactionIdOfGeneral(gid) : null;
}

/** 只返回本场战略与战术正文；转场屏由 consumeChronicleBridge 单独领取。 */
export function getChronicleBriefing(battleId: string | null | undefined): { strategic: string[]; tactical: string[] } | null {
    const ev = battleId ? BY_BATTLE_ID.get(battleId) : undefined;
    return ev ? { strategic: [...ev.strategic], tactical: ev.tactical } : null;
}

export function isChronicleBattleId(battleId: string | null | undefined): boolean {
    return !!battleId && BY_BATTLE_ID.has(battleId);
}
