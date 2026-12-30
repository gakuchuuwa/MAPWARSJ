import { GameConfig } from '../config/GameConfig';
import { isBlankRebelFaction } from '../data/RebelFaction';

/**
 * 普通仗够不够格进战术模式，全游戏只有这一条：双方都有武将，双方合计兵力（连援军）各 ≥ SCENE13_MIN_TROOPS；玩家随军的出征目标城例外（isGoalSiege）。
 * 野战、攻城、海战同一条；战略地图上够格的仗也不许不战而降（SiegeManager）。
 * 史实战役、快速对战另走各自入口，不看这里。
 */
export type TacticalGateUnit = { id?: string; troops?: number; generalId?: string | null; unitType?: string; factionId?: string | null; getEntity?(): any };

export function isStoryOrFirstBattleUnit(u: { getEntity?(): any } | null | undefined): boolean {
    const ent = u?.getEntity?.();
    if (!ent) return false;
    return ent.isScriptArmy === true
        || ent.isFirstBattleMarch === true
        || ent.isFirstBattleHero === true
        || ent.isFirstBattleFieldEnemy === true
        || ent.isFirstBattleSiegeEnemy === true
        || ent._firstBattleLockedForHero === true
        || !!ent._firstBattleDefenderGeneralId;
}

/** 这一方有没有实名武将（军团主将、经典战守将、城池守将）；无主据点不算 */
function sideHasRealGeneral(u: TacticalGateUnit): boolean {
    if (isBlankRebelFaction(u.factionId) && !isStoryOrFirstBattleUnit(u)) return false;
    const e = u.getEntity?.();
    return !!(u.generalId || e?._firstBattleDefenderGeneralId || e?._siegeGarrisonGeneralId);
}

export const sumTroops = (units: { troops?: number }[]): number => units.reduce((s, u) => s + (u.troops ?? 0), 0);

/**
 * 玩家随军去打的出征目标城（Army.expeditionCityId）：不管守军多少、有没有武将，都进战术模式。
 * 🔴 [2026-12-30 主人「要完成一个目标，是不是应该进入战术模式才对」] 武将出征后小城只留四千守军，够不上五千，原先就在战略地图上打完了。
 */
function isGoalSiege(attackers: TacticalGateUnit[], defenders: TacticalGateUnit[]): boolean {
    return sumTroops(defenders) > 0
        && attackers.some((a) => { const goal = a.getEntity?.()?.expeditionCityId; return !!goal && defenders.some((d) => d.id === goal); });
}

export function meetsTacticalGate(attackers: TacticalGateUnit[], defenders: TacticalGateUnit[]): boolean {
    if (isGoalSiege(attackers, defenders)) return true;
    const min = GameConfig.COMBAT.SCENE13_MIN_TROOPS;
    return [attackers, defenders].every((side) => sumTroops(side) >= min && side.some(sideHasRealGeneral));
}
