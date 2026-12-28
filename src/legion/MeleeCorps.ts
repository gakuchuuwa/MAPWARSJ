/**
 * 乱斗的军团。
 *   · 出征：武将和兵都从首都出，首都留 10%，其余全部建成一支军团，最多五员；
 *     不按兵数定几员，有几员上几员；进战术模式时，武将按批出阵，兵按各自管几批来分。
 *     五员＝3 名将、1 女将、1 普将，主将优先名将；哪一档缺人用普将填，都是本势力的人。
 *     🔴 [2026-12-27 主人令「留10%，其余建立军团……最多五个武将。AI自己形成军团也是这个逻辑」
 *     「只要军团主将，优先名将。军团设计为3名将，1女将，1普将，不够用普将填」]
 *     🔴 [2026-12-28 主人令「一个军团可以带五个武将」「上场应该是平均分配兵马。不然其他人怎么上阵呀」]
 *   · 守城：绑定据点的武将守（归本家替本家守，被占领替占领方守），最多五员；没有绑定势力的城整局无武将，靠驻军；
 *     人多时同样按五员编制挑，几支军团会战也合起来挑五员。
 *   · 进战术模式：先算全军分几批（一批一万），名将打头阵、名将保底最后一批，其余匀在中间，见 battleOrder、Scene13WarLayer.relayBatch。
 *     不管带多少兵，每员武将只有一支主将队，打光他就败阵，余下的兵接着打；
 *     败阵只在这一场里不再上阵，仗打完军团还在，武将一员不少，下一场照样全上。军团溃败，武将才回城。
 *     🔴 [2026-12-28 主人「为什么军团的武将还会减少呢？武将跟着军团走，军团溃败武将才回城待命」]
 *   · 名将的经典战：双方各 2 万、主将一人上阵，其余的兵和副将在后待命，打完会合（见 detachForClassic）。
 * 敌我同一套。只在乱斗里起作用。
 */
import { getGeneralOwnFactionId } from '../data/FactionGenerals';
import { isFemaleGeneral } from '../data/GeneralFemale';
import { getGeneralProfile } from '../data/general-skills/profiles';
import {
    MELEE_CORPS_MAX,
    idleMeleeGenerals,
    idleMeleeGuards,
    isMeleeWorld,
} from '../events/meleeRandomOwners';
import type { City } from '../types/core';
import type { Army } from './Army';

export interface LineupGeneral { generalId: string; factionId?: string | null }

/** 军中全部武将，主将在前 */
export function armyGenerals(army: Pick<Army, 'generalId' | 'staffGeneralIds'>): string[] {
    return army.generalId ? [army.generalId, ...army.staffGeneralIds] : [];
}

type Seat = 'famous' | 'female' | 'plain';
/** 五员的编制；上场先后见 battleOrder */
const CORPS_SEATS: readonly (readonly [Seat, number])[] = [['famous', 3], ['female', 1], ['plain', 1]];

const isFamous = (generalId: string): boolean => getGeneralProfile(generalId)?.tier === 'famous';

/** 每人只占一档，女将不论名气都占女将那一档 */
function seatOf(generalId: string): Seat {
    if (isFemaleGeneral(generalId)) return 'female';
    return isFamous(generalId) ? 'famous' : 'plain';
}

/**
 * 上场先后：头一员和最后一员都用名将，其余的名将插在中间，满编就是 名、女、名、普、名，几员凑一批时批批有名将。
 * 只有一员名将就打头阵；主将是名将就由他打头阵，不是就让名将先上。一员名将都没有，照原来的先后，主将打头。
 * 🔴 [2026-12-28 主人令「军团的武将上阵的时候，优先名将头阵和保底。武将多的话就3名将+1女将+1普将，不够的话，就用普将补」]
 * @param generals 主将在前
 */
export function battleOrder(generals: readonly string[]): string[] {
    // 有名的女将也算名将，但头阵、保底先尽着名将那一档
    const famed = generals.filter(isFamous).sort((a, b) => Number(isFemaleGeneral(a)) - Number(isFemaleGeneral(b)));
    if (!famed.length) return [...generals];
    const first = isFamous(generals[0]) ? generals[0] : famed[0];
    const last = famed.find((id) => id !== first);
    const rest = generals.filter((id) => id !== first && id !== last);
    const stars = rest.filter((id) => seatOf(id) === 'famous');
    const others = [...rest.filter((id) => seatOf(id) === 'female'), ...rest.filter((id) => seatOf(id) === 'plain')];
    const middle: string[] = [];
    while (stars.length || others.length) middle.push(...others.splice(0, 1), ...stars.splice(0, 1));
    return [first, ...middle, ...(last ? [last] : [])];
}

/** 给主将配齐一支军团，返回副将，连主将最多五员。缺的先用普将填，普将也没了才用余下的人 */
export function pickCorpsStaff(leadId: string, idle: readonly string[]): string[] {
    const corps = [leadId], n = MELEE_CORPS_MAX;
    const fill = (fits: (id: string) => boolean, upTo: number): void => {
        for (const id of idle) {
            if (corps.length >= n || corps.filter(fits).length >= upTo) return;
            if (fits(id) && !corps.includes(id)) corps.push(id);
        }
    };
    for (const [seat, count] of CORPS_SEATS) fill((id) => seatOf(id) === seat, count);
    fill((id) => seatOf(id) === 'plain', n);
    fill(() => true, n);
    return corps.slice(1);
}

/** 起兵时从首都给军团配副将，连主将最多五员 */
export function musterMeleeCorps(army: Army, capital: City, busy: ReadonlySet<string>): void {
    if (!isMeleeWorld() || !army.generalId || capital.factionId !== army.getFactionId()) return;
    army.staffGeneralIds = pickCorpsStaff(army.generalId, idleMeleeGenerals(capital.id, new Set([...busy, army.generalId])));
}

/**
 * 名将的经典战：主将率 2 万兵去打（CLASSIC_BATTLE_TROOPS，双方一样多），其余的兵和副将在后待命。
 *   · 现有的兵不够 2 万，照 2 万打，战后只扣实际战损，最多扣到 0；
 *   · 只打主将自己的史实战役，副将的不打；主将还有没打的，不论输赢都先接着打，打完才去征讨别处；
 *   · 打输了不散伙，主将回到待命的兵里继续征战，主将不换，玩家照旧跟着；一个待命的兵都没有才算军团覆灭。
 * 🔴 [2026-12-28 主人「我又想弄多将军团，又想打史实战役」「所有名将都是」「输了继续吧，和打不打史实没关系」
 *    「主将是谁，就打谁的史实战役……名将有史实战役，先打史实」]
 */
export function detachForClassic(army: Army, troops: number): void {
    army.classicCorps = { total: corpsTroops(army), sent: troops };
    army.setTroops(troops);
}

/** 全军现有多少兵，经典战在后待命的也算 */
export function corpsTroops(army: Pick<Army, 'classicCorps' | 'isDestroyed' | 'getTroops'>): number {
    const now = army.isDestroyed ? 0 : army.getTroops(), corps = army.classicCorps;
    return corps ? Math.max(0, corps.total - Math.max(0, corps.sent - now)) : now;
}

/** 经典战打输了，后面还有待命的兵可以接着打 */
export function hasStandbyCorps(army: Army | null | undefined): boolean {
    return !!army?.classicCorps && !army.wasDisbanded && corpsTroops(army) > 0;
}

/** 经典战打完：待命的兵将会合 */
export function rejoinCorps(army: Army): void {
    if (!army.classicCorps) return;
    const troops = corpsTroops(army);
    army.classicCorps = null;
    army.setTroops(troops);
}

interface SideUnit { generalId?: string | null; factionId: string | null; unitType?: string; getEntity?(): any }

function isLegionUnit(u: SideUnit): boolean { return u.unitType !== 'city'; }

/**
 * 这一方进战术模式的武将，按上场先后（见 battleOrder）。没有武将返回空。
 * 有几员上几员，最多五员；多了按 3 名将、1 女将、1 普将挑，领兵的必在其中。守城、几支军团会战同一套。
 * @param foes 对面有哪些势力：降将不替别人打自己的势力
 */
export function meleeLineup(units: readonly SideUnit[], leadGeneralId: string | null, busy: ReadonlySet<string>, foes: ReadonlySet<string | null>): LineupGeneral[] {
    const list: LineupGeneral[] = [];
    const add = (generalId: string, factionId: string | null): void => {
        if (!list.some((g) => g.generalId === generalId)) list.push({ generalId, factionId: getGeneralOwnFactionId(generalId) ?? factionId });
    };
    for (const u of units) {
        const ent = u.getEntity?.();
        if (isLegionUnit(u)) {
            const all = ent?.staffGeneralIds ? armyGenerals(ent) : u.generalId ? [u.generalId] : [];
            for (const id of all) add(id, u.factionId);
        } else if (ent?.id) {
            if (ent._siegeGarrisonGeneralId) add(ent._siegeGarrisonGeneralId, u.factionId);
            for (const id of idleMeleeGuards(ent.id, busy)) if (!foes.has(getGeneralOwnFactionId(id))) add(id, u.factionId);
        }
    }
    if (!list.length) return list;
    const lead = (list.find((g) => g.generalId === leadGeneralId) ?? list[0]).generalId;
    return battleOrder([lead, ...pickCorpsStaff(lead, list.map((g) => g.generalId))]).map((id) => list.find((g) => g.generalId === id)!);
}

/** 参战一方的单位，按攻守分好 */
export type RelayUnits = Record<'attackers' | 'defenders', readonly (SideUnit & { troops: number })[]>;

/**
 * 这一场双方各上哪几员，战术模式的接力和战略地图的立绘栏共用。没有武将的一方是空名单。
 * 经典战、剧本军团双方各 2 万、单将上阵，返回空。
 */
export function meleeSideLineups(units: RelayUnits, leads: readonly [string | null, string | null], busy: ReadonlySet<string>): [LineupGeneral[], LineupGeneral[]] | null {
    if (!isMeleeWorld()) return null;
    const scripted = [...units.attackers, ...units.defenders].some((u) => {
        const e = u.getEntity?.();
        return !!e && (e.isScriptArmy || e.isFirstBattleHero || e.isFirstBattleFieldEnemy || e.isFirstBattleSiegeEnemy
            || e._firstBattleLockedForHero || e._firstBattleDefenderGeneralId || e.classicBattleId || e.__quickBattle);
    });
    if (scripted) return null;
    const side = (list: RelayUnits['attackers'], lead: string | null, foes: RelayUnits['attackers']): LineupGeneral[] =>
        meleeLineup(list, lead, busy, new Set(foes.map((u) => u.factionId)));
    return [side(units.attackers, leads[0], units.defenders), side(units.defenders, leads[1], units.attackers)];
}
