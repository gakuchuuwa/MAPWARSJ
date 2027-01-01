/**
 * 乱斗的军团。
 *   · 出征：武将和兵都从首都出，首都留 10%，其余全部建成一支军团，最多五员；
 *     不按兵数定几员，有几员上几员；进战术模式时，武将按批出阵，兵按各自管几批来分。
 *     五员一律名将，名将不够才用普将补，都是本势力的人；同是名将，先挑和主将同一代的；同一档里每次随机，挑法和晋级赛共用 CorpsLineup。
 *     🔴 [2026-12-27 主人令「留10%，其余建立军团……最多五个武将。AI自己形成军团也是这个逻辑」
 *     「只要军团主将，优先名将」]
 *     🔴 [2026-12-30 主人令「改回一律名将，优先名将，然后才是年龄」]
 *     🔴 [2026-12-28 主人令「一个军团可以带五个武将」「上场应该是平均分配兵马。不然其他人怎么上阵呀」]
 *   · 兵力保底：一员一万，五员五万，首都带出来的不够就补齐，够了照原数带走；补的兵不从城里扣。
 *     🔴 [2027-01-02 主人令「添加一条组建军团兵力，一个武将一万，五个武将五万，不够的话，自动补齐」]
 *   · 守城：绑定据点的武将守（归本家替本家守，被占领替占领方守），最多五员；空着的关隘要塞由派来的那一员守；其余没有绑定势力的城整局无武将，靠驻军；
 *     人多时同样按五员编制挑，几支军团会战也合起来挑五员。
 *   · 进战术模式：先算全军分几批（一批一万），一员打头阵、一员坐镇保底最后一批，其余匀在中间；谁在第几批开打时就排定，前面的败了也不提前来；这两位先尽名将，打完一场就换人，见 rotatedOrder、Scene13WarLayer.relayBatch。
 *     兵先给主将队，满编一千人，但不超过这员武将名下的一半，其余归九队（见 Scene13Relay.sharePool）；不管带多少兵，每员武将只有一支主将队，打光他就败阵，余下的兵接着打；
 *     败阵只在这一场里不再上阵，仗打完军团还在，武将一员不少，下一场照样全上。军团溃败，武将才回城。
 *     🔴 [2026-12-28 主人「为什么军团的武将还会减少呢？武将跟着军团走，军团溃败武将才回城待命」]
 *   · 名将的史实战役在建这支军团之前打：主将一人带 2 万人，对手也 2 万；这 2 万人不从首都抽，打完就散（Army.classicBand）。
 *     打完不论输赢，玩家正式入伍，才从首都建这支军团，当场在战场上集结。见 PlayerQuestSystem.finishClassicBattle。
 *     🔴 [2026-12-29 主人「触发史实事件后，再触发加入势力，才能加入多武将军团」]
 * 敌我同一套。只在乱斗里起作用。
 */
import { getLegionEliteLegionName } from '../data/ExpeditionLegions';
import { getFactionIdOfGeneral, getGeneralOwnFactionId, getGeneralRecordByGeneralId } from '../data/FactionGenerals';
import {
    idleMeleeGenerals,
    idleMeleeGuards,
    isMeleeWorld,
    remixMeleeGenerals,
} from '../events/meleeRandomOwners';
import type { City } from '../types/core';
import type { Army } from './Army';
import { designateVanguard, endDuty, fillCorps, isVanguard, rotatedOrder } from './CorpsLineup';

export interface LineupGeneral { generalId: string; factionId?: string | null }

/** 军中全部武将，主将在前 */
export function armyGenerals(army: Pick<Army, 'generalId' | 'staffGeneralIds'>): string[] {
    return army.generalId ? [army.generalId, ...army.staffGeneralIds] : [];
}

/**
 * 换主将：军中一员副将接掌，原主将退为副将，人数不变。立绘、旗下名牌、主将队兵模、军团名跟着新主将走，下一场由他打头阵。
 * 正在打的仗不能换：战场上的名单开打时就定了。返回换没换成。
 * 🔴 [2026-12-30 主人令「我发现一支军团主将一直是固定的，请添加一个点击立绘，换军团主将的功能」]
 */
export function changeLead(army: Army, generalId: string): boolean {
    const old = army.generalId, at = army.staffGeneralIds.indexOf(generalId);
    if (!old || at < 0 || army.isDestroyed || army.getIsInCombat()) return false;
    const nameOf = (id: string): string => getLegionEliteLegionName(army) ?? `${getGeneralRecordByGeneralId(id)?.generalName ?? ''}部`;
    const renamed = army.name !== nameOf(old);   // 玩家自己起的军团名不动
    army.staffGeneralIds = army.staffGeneralIds.map((id, i) => (i === at ? old : id));
    army.generalId = generalId;
    designateVanguard(armyGenerals(army), generalId);
    army.portraitPath = getGeneralRecordByGeneralId(generalId)?.portrait || undefined;   // 还没有立绘的不许留着原主将的脸
    if (!renamed) army.name = nameOf(generalId);
    return true;
}

/** 给主将配齐一支军团，返回副将，连主将最多五员。编制和补缺见 CorpsLineup */
export function pickCorpsStaff(leadId: string, idle: readonly string[]): string[] {
    return fillCorps([leadId], idle).slice(1);
}

/** 组建军团的兵力保底：一员一万，不够补齐 */
export function topUpMeleeCorps(army: Army): void {
    const floor = armyGenerals(army).length * TROOPS_PER_GENERAL;
    if (army.getTroops() >= floor) return;
    army.setTroops(floor);
    army.restoreMaxTroops(floor);   // 后方补兵的上限跟着走
}

/** 起兵时从首都给军团配副将，连主将最多五员，兵不够的补齐 */
export function musterMeleeCorps(army: Army, capital: City, busy: ReadonlySet<string>): void {
    if (!isMeleeWorld() || !army.generalId || capital.factionId !== army.getFactionId()) return;
    army.staffGeneralIds = pickCorpsStaff(army.generalId, idleMeleeGenerals(capital.id, new Set([...busy, army.generalId])));
    designateVanguard(armyGenerals(army));   // 上一支军团里点过名、没打成的，不带到这一支来
    remixMeleeGenerals(capital.factionId);   // 下次出征换一批人
    topUpMeleeCorps(army);
}

const TROOPS_PER_GENERAL = 10_000;

interface SideUnit { generalId?: string | null; factionId: string | null; unitType?: string; getEntity?(): any }

function isLegionUnit(u: SideUnit): boolean { return u.unitType !== 'city'; }

/**
 * 这一方进战术模式的武将，按上场先后（见 rotatedOrder）。没有武将返回空。
 * 有几员上几员，最多五员；多了先挑名将，领兵的必在其中。守城、几支军团会战同一套。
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
            for (const id of idleMeleeGuards(ent.id, busy)) if (!foes.has(getFactionIdOfGeneral(id))) add(id, u.factionId);
        }
    }
    if (!list.length) return list;
    const lead = (list.find((g) => isVanguard(g.generalId)) ?? list.find((g) => g.generalId === leadGeneralId) ?? list[0]).generalId;
    return rotatedOrder([lead, ...pickCorpsStaff(lead, list.map((g) => g.generalId))]).map((id) => list.find((g) => g.generalId === id)!);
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

/** 一场打完（分出胜负或打平），双方的头阵、坐镇换下。要在清兵、换旗之前调，这时名单还和开打时一样 */
export function endMeleeDuty(attackers: RelayUnits['attackers'], defenders: RelayUnits['defenders']): void {
    if (!isMeleeWorld()) return;
    const busy: ReadonlySet<string> = (globalThis as any).game?.legionManager?.getActiveGeneralIds?.() ?? new Set<string>();
    const leadOf = (units: RelayUnits['attackers']): string | null => units.find((u) => u.generalId)?.generalId ?? null;
    for (const side of meleeSideLineups({ attackers, defenders }, [leadOf(attackers), leadOf(defenders)], busy) ?? []) endDuty(side.map((g) => g.generalId));
}
