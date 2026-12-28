/**
 * 武将技 · 技能目录（从 GeneralSkills.ts 拆出，2026-07-13）
 * 旧 tac_* 存档兼容定义 / 守军·援军系统技。
 * ⚠ 批量脚本不得写本文件——武将档案在 profiles.ts。
 */
import type { TacticalSkillDef } from './types';

/**
 * @deprecated 仅供读取旧存档中的 tac_01…tac_10。
 * 新武将不得再分配 tac_*；现行战术技唯一目录是 TacticalSkillCatalog.ts 的 ts_* 条目。
 */

export const TACTICAL_SKILL_CATALOG: Record<string, TacticalSkillDef> = {

    // 【2026-07-03】①以逸待劳改为「己方有效战力×1.2」（原 ally_add_troops +20%真实兵会让满编名将军团越打越滚越多）。

    //   现与③侵掠如火同机制（掷色乘区，不写真实兵力）：≈×1.2≈85% 胜率、与②④⑤同档，且零兵力膨胀。

    tac_01: { id: 'tac_01', grid: '①', displayName: '以逸待劳', timing: 'opening', effect: 'ally_mult_1_2', magnitude: 1.2 },

    tac_02: { id: 'tac_02', grid: '②', displayName: '避实击虚', timing: 'opening', effect: 'enemy_sub_troops', magnitude: 0.167, isOncePerBattle: true },

    tac_03: { id: 'tac_03', grid: '③', displayName: '侵掠如火', timing: 'opening', effect: 'ally_mult_1_2', magnitude: 1.2 },

    tac_04: { id: 'tac_04', grid: '④', displayName: '不战而屈', timing: 'opening', effect: 'enemy_mult_0_8', magnitude: 0.833 },

    tac_05: { id: 'tac_05', grid: '⑤', displayName: '不动如山', timing: 'opening', effect: 'ally_invincible', magnitude: 3, rollEdge: 1.2, isOncePerBattle: true },

    tac_06: { id: 'tac_06', grid: '⑥', displayName: '哀兵必胜', timing: 'comeback', effect: 'ally_add_troops', magnitude: 0.12, isOncePerBattle: true },

    tac_07: { id: 'tac_07', grid: '⑦', displayName: '攻其不备', timing: 'comeback', effect: 'enemy_sub_troops', magnitude: 0.167, isOncePerBattle: true },

    tac_08: { id: 'tac_08', grid: '⑧', displayName: '置之死地', timing: 'comeback', effect: 'ally_mult_1_2', magnitude: 1.2, isOncePerBattle: true },

    tac_09: { id: 'tac_09', grid: '⑨', displayName: '釜底抽薪', timing: 'comeback', effect: 'enemy_mult_0_8', magnitude: 0.833, isOncePerBattle: true },

    tac_10: { id: 'tac_10', grid: '⑩', displayName: '深沟高垒', timing: 'comeback', effect: 'ally_invincible', magnitude: 3, rollEdge: 1.2, isOncePerBattle: true },

};



/** 守军系统技 effect（非武将战术技） */

export type GarrisonSystemEffect = 'pass_garrison_mult';



export interface GarrisonSystemSkillDef {

    displayName: string;

}



export const PASS_GARRISON_DEFENSE_SKILL: GarrisonSystemSkillDef = {

    displayName: '据险而守',

};



export type ReinforcementSystemEffect = 'reinforcement_join_luck';



export interface ReinforcementJoinSkillDef {

    displayName: string;

    luckMin: number;

    luckMax: number;

}



export const REINFORCEMENT_JOIN_SKILL: ReinforcementJoinSkillDef = {

    displayName: '合兵一处',

    luckMin: 0.9,

    luckMax: 1.1,

};



/** 全员通用系统技（每将皆有，不占技能槽，静默生效不飘字；战斗结算引擎直引） */

/** 整编归伍：胜后收编败军。普通取胜 = 敌开战总兵 15%，以少胜多（胜方开战兵 < 败方）= 30%；
 *  全侧按兵力分摊，逐军团封顶军团上限（maxTroops）。 */
export interface ConscriptDefeatedSkillDef {
    displayName: string;
    baseRate: number;
    underdogRate: number;
}

export const CONSCRIPT_DEFEATED_SKILL: ConscriptDefeatedSkillDef = {
    displayName: '整编归伍',
    baseRate: 0.15,
    underdogRate: 0.30,
};

/** 裹创复战：胜方恢复本场战损（比例走 GameConfig.COMBAT.POST_BATTLE_RECOVERY_RATE）。
 *  本常量只提供技能名，数值不在此重复，避免两处漂移。 */
export const POST_BATTLE_RECOVERY_SKILL: { displayName: string } = {
    displayName: '裹创复战',
};
