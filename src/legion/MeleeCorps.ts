/**
 * 乱斗的军团。
 *   · 出征：武将和兵都从首都出，首都留 10%，其余全部建成一支军团，最多五员；
 *     先给每员配满一万，五员都满了还有多的再平均分；有几员上几员，不凑数。
 *     五员＝3 名将、1 女将、1 普将，主将优先名将；哪一档缺人用普将填，都是本势力的人。
 *     🔴 [2026-12-27 主人令「留10%，其余建立军团……最多五个武将。AI自己形成军团也是这个逻辑」「可以，改成优先一万」
 *     「只要军团主将，优先名将。军团设计为3名将，1女将，1普将，不够用普将填」]
 *   · 守城：城里的武将守（首都是自家武将，别处是降将），最多五员；没有武将的城靠驻军；
 *   · 进战术模式：武将一批批上场，败阵的这一趟不再上场。
 * 敌我同一套。只在乱斗里起作用，经典战照史实兵力、单将上阵。
 */
import { getGeneralOwnFactionId } from '../data/FactionGenerals';
import { isFemaleGeneral } from '../data/GeneralFemale';
import { getGeneralProfile } from '../data/general-skills/profiles';
import {
    MELEE_CORPS_MAX,
    MELEE_CORPS_TROOPS,
    idleMeleeGenerals,
    idleMeleeGuards,
    isMeleeWorld,
    restMeleeGenerals,
} from '../events/meleeRandomOwners';
import type { City } from '../types/core';
import type { Army } from './Army';

export interface LineupGeneral { generalId: string; factionId?: string | null; /** 他带全军的几成（乱斗） */ share?: number }

/** 这么多兵上几员：一员一万，最多五员 */
function generalsFor(troops: number): number {
    return Math.max(1, Math.min(MELEE_CORPS_MAX, Math.ceil(troops / MELEE_CORPS_TROOPS)));
}

/** 军中全部武将，主将在前 */
export function armyGenerals(army: Pick<Army, 'generalId' | 'staffGeneralIds'>): string[] {
    return army.generalId ? [army.generalId, ...army.staffGeneralIds] : [];
}

type Seat = 'famous' | 'female' | 'plain';
/** 五员的编制，也是上场先后；兵不够五员时从前往后取 */
const CORPS_SEATS: readonly (readonly [Seat, number])[] = [['famous', 3], ['female', 1], ['plain', 1]];

/** 每人只占一档，女将不论名气都占女将那一档 */
function seatOf(generalId: string): Seat {
    if (isFemaleGeneral(generalId)) return 'female';
    return getGeneralProfile(generalId)?.tier === 'famous' ? 'famous' : 'plain';
}

/** 给主将配齐一支 n 员的军团，返回副将。缺的先用普将填，普将也没了才用余下的人 */
export function pickCorpsStaff(leadId: string, idle: readonly string[], n: number): string[] {
    const corps = [leadId];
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
    army.staffGeneralIds = pickCorpsStaff(army.generalId, idleMeleeGenerals(capital.id, new Set([...busy, army.generalId])), generalsFor(army.getTroops()));
}

interface SideUnit { generalId?: string | null; factionId: string | null; unitType?: string; getEntity?(): any }

function isLegionUnit(u: SideUnit): boolean { return u.unitType !== 'city'; }

/**
 * 这一方进战术模式的武将先后：领兵的在前，败过阵的不上。没有武将返回空。
 * 先给每员配满一万，兵不够就少上几员；都满了还有多的再平均分。
 * @param foes 对面有哪些势力：降将不替别人打自己的势力
 */
export function meleeLineup(units: readonly SideUnit[], leadGeneralId: string | null, troops: number, busy: ReadonlySet<string>, foes: ReadonlySet<string | null>): LineupGeneral[] {
    const list: LineupGeneral[] = [];
    const add = (generalId: string, factionId: string | null): void => {
        if (!list.some((g) => g.generalId === generalId)) list.push({ generalId, factionId: getGeneralOwnFactionId(generalId) ?? factionId });
    };
    for (const u of units) {
        const ent = u.getEntity?.();
        if (isLegionUnit(u)) {
            const all = ent?.staffGeneralIds ? armyGenerals(ent) : u.generalId ? [u.generalId] : [];
            const fit = all.filter((id) => !ent?.fallenGeneralIds?.has(id));
            for (const id of fit.length ? fit : all) add(id, u.factionId);
        } else if (ent?.id) {
            if (ent._siegeGarrisonGeneralId) add(ent._siegeGarrisonGeneralId, u.factionId);
            for (const id of idleMeleeGuards(ent.id, busy)) if (!foes.has(getGeneralOwnFactionId(id))) add(id, u.factionId);
        }
    }
    const lead = list.findIndex((g) => g.generalId === leadGeneralId);
    if (lead > 0) list.unshift(...list.splice(lead, 1));
    const n = Math.min(list.length, generalsFor(troops));
    return list.slice(0, n).map((g, i) => ({
        ...g,
        share: troops > n * MELEE_CORPS_TROOPS ? 1 / n : Math.min(MELEE_CORPS_TROOPS, troops - i * MELEE_CORPS_TROOPS) / troops,
    }));
}

/** 参战一方的单位，按攻守分好 */
export type RelayUnits = Record<'attackers' | 'defenders', readonly (SideUnit & { troops: number })[]>;

/**
 * 这一场双方各上哪几员，战术模式的接力和战略地图的立绘栏共用。没有武将的一方是空名单。
 * 经典战、剧本军团照史实兵力、单将上阵，返回空。
 * @param everyone 不管兵够几员，能上的都列出来（只用来显示立绘）
 */
export function meleeSideLineups(units: RelayUnits, leads: readonly [string | null, string | null], busy: ReadonlySet<string>, everyone = false): [LineupGeneral[], LineupGeneral[]] | null {
    if (!isMeleeWorld()) return null;
    const scripted = [...units.attackers, ...units.defenders].some((u) => {
        const e = u.getEntity?.();
        return !!e && (e.isScriptArmy || e.isFirstBattleHero || e.isFirstBattleFieldEnemy || e.isFirstBattleSiegeEnemy
            || e._firstBattleLockedForHero || e._firstBattleDefenderGeneralId || e.classicBattleId || e.__quickBattle);
    });
    if (scripted) return null;
    const side = (list: RelayUnits['attackers'], lead: string | null, foes: RelayUnits['attackers']): LineupGeneral[] =>
        meleeLineup(list, lead, everyone ? Infinity : list.reduce((s, u) => s + (u.troops ?? 0), 0), busy, new Set(foes.map((u) => u.factionId)));
    return [side(units.attackers, leads[0], units.defenders), side(units.defenders, leads[1], units.attackers)];
}

/** 战术模式打完：记下谁败了阵。军中的这一趟不再上场，守城的歇一年 */
export function noteMeleeFallen(units: readonly SideUnit[], fallen: readonly string[]): void {
    if (!fallen.length) return;
    const left = new Set(fallen);
    for (const u of units) {
        const ent = u.getEntity?.();
        if (!isLegionUnit(u) || !ent?.staffGeneralIds) continue;
        for (const id of armyGenerals(ent)) if (left.delete(id)) ent.fallenGeneralIds.add(id);
    }
    restMeleeGenerals(left);
}
