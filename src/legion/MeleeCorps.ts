/**
 * 乱斗的军团。
 *   · 出征：武将和兵都从首都出，首都留 10%，其余全部建成一支军团，最多五员；
 *     不按兵数定几员，有几员上几员；进战术模式时，武将按批出阵，兵按各自管几批来分。
 *     五员＝3 名将、1 女将、1 普将，主将优先名将；缺的依次用名将、女将、普将补，都是本势力的人；同一档里每次随机，挑法和晋级赛共用 CorpsLineup。
 *     🔴 [2026-12-27 主人令「留10%，其余建立军团……最多五个武将。AI自己形成军团也是这个逻辑」
 *     「只要军团主将，优先名将。军团设计为3名将，1女将，1普将」]
 *     🔴 [2026-12-29 主人令「正规的武将配比是3名将+1女将+1普将，如果不够了优先名将补，女将补，普将补」]
 *     🔴 [2026-12-28 主人令「一个军团可以带五个武将」「上场应该是平均分配兵马。不然其他人怎么上阵呀」]
 *   · 守城：绑定据点的武将守（归本家替本家守，被占领替占领方守），最多五员；空着的关隘要塞由派来的那一员守；其余没有绑定势力的城整局无武将，靠驻军；
 *     人多时同样按五员编制挑，几支军团会战也合起来挑五员。
 *   · 进战术模式：先算全军分几批（一批一万），名将打头阵、名将保底最后一批，其余匀在中间，见 battleOrder、Scene13WarLayer.relayBatch。
 *     兵先给主将队，满编一千人，但不超过这员武将名下的一半，其余归九队（见 Scene13Relay.sharePool）；不管带多少兵，每员武将只有一支主将队，打光他就败阵，余下的兵接着打；
 *     败阵只在这一场里不再上阵，仗打完军团还在，武将一员不少，下一场照样全上。军团溃败，武将才回城。
 *     🔴 [2026-12-28 主人「为什么军团的武将还会减少呢？武将跟着军团走，军团溃败武将才回城待命」]
 *   · 名将的史实战役在建这支军团之前打：主将一人带 2 万人，对手也 2 万；这 2 万人不从首都抽，打完就散（Army.classicBand）。
 *     打完不论输赢，玩家正式入伍，才从首都建这支军团，当场在战场上集结。见 PlayerQuestSystem.finishClassicBattle。
 *     🔴 [2026-12-29 主人「触发史实事件后，再触发加入势力，才能加入多武将军团」]
 * 敌我同一套。只在乱斗里起作用。
 */
import { getFactionIdOfGeneral, getGeneralOwnFactionId } from '../data/FactionGenerals';
import {
    idleMeleeGenerals,
    idleMeleeGuards,
    isMeleeWorld,
    remixMeleeGenerals,
} from '../events/meleeRandomOwners';
import type { City } from '../types/core';
import type { Army } from './Army';
import { battleOrder, fillCorps } from './CorpsLineup';

export interface LineupGeneral { generalId: string; factionId?: string | null }

/** 军中全部武将，主将在前 */
export function armyGenerals(army: Pick<Army, 'generalId' | 'staffGeneralIds'>): string[] {
    return army.generalId ? [army.generalId, ...army.staffGeneralIds] : [];
}

/** 给主将配齐一支军团，返回副将，连主将最多五员。编制和补缺见 CorpsLineup */
export function pickCorpsStaff(leadId: string, idle: readonly string[]): string[] {
    return fillCorps([leadId], idle).slice(1);
}

/** 起兵时从首都给军团配副将，连主将最多五员 */
export function musterMeleeCorps(army: Army, capital: City, busy: ReadonlySet<string>): void {
    if (!isMeleeWorld() || !army.generalId || capital.factionId !== army.getFactionId()) return;
    army.staffGeneralIds = pickCorpsStaff(army.generalId, idleMeleeGenerals(capital.id, new Set([...busy, army.generalId])));
    remixMeleeGenerals(capital.factionId);   // 下次出征换一批人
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
            for (const id of idleMeleeGuards(ent.id, busy)) if (!foes.has(getFactionIdOfGeneral(id))) add(id, u.factionId);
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
