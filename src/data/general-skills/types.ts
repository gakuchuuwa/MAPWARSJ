/**
 * 武将技 · 类型与效果枚举（从 GeneralSkills.ts 拆出，2026-07-13）
 * 只放 type/interface/枚举标签，不放数据；数据见 catalogs.ts / profiles.ts。
 */
import type { CityType } from '../../types/core';

export type GeneralTier = 'famous' | 'ordinary';



export type TacticalTiming = 'opening' | 'comeback';



export type TacticalEffect =

    | 'ally_add_troops'

    | 'enemy_sub_troops'

    | 'ally_mult_1_2'
    | 'ally_power_mult'
    | 'enemy_mult_0_8'

    | 'ally_invincible'

    | 'ally_casualty_reduce'
    | 'self_casualty_reduce'
    | 'ally_luck_up'

    | 'enemy_luck_down'

    | 'ally_luck_lock'

    | 'ally_recovery'

    | 'lose_effect'

    | 'ally_elite_casualty'

    | 'enemy_counter'

    | 'opening_counter'

    | 'terrain_counter'

    | 'ally_recompute';



export interface TacticalSkillDef {

    id: string;

    grid: string;

    displayName: string;

    timing: TacticalTiming;

    effect: TacticalEffect;

    magnitude: number;

    /** 一次性技能（加兵/减兵/无敌），每场每侧仅触发一次；乘区技（×1.2/×0.8）为 false，每帧重算 */

    isOncePerBattle?: boolean;

    /** ⑤⑩免伤技附带的己方掷点加成（不设则纯视觉免伤，不影响胜负） */

    rollEdge?: number;

}



export interface GeneralProfile {

    generalId: string;

    tier: GeneralTier;

    tacticalSkillId: string;

    /** 三势适性·优势局技（我强敌弱时放）；未配则开局回退 tacticalSkillId */

    advantageSkillId?: string;

    /** 三势适性·均势局技（旗鼓相当时放）；未配则回退 tacticalSkillId */

    balanceSkillId?: string;

    /** 三势适性·劣势局技（敌强我弱时放）；未配则回退 tacticalSkillId */

    disadvantageSkillId?: string;

    // ── 攻防六槽（v4 2026-07-13）──

    /** 攻城·优势局技；未配回退 advantageSkillId */

    atkAdvantageSkillId?: string;

    /** 攻城·均势局技；未配回退 balanceSkillId */

    atkBalanceSkillId?: string;

    /** 攻城·劣势局技；未配回退 disadvantageSkillId */

    atkDisadvantageSkillId?: string;

    /** 守城·优势局技；未配回退 advantageSkillId */

    defAdvantageSkillId?: string;

    /** 守城·均势局技；未配回退 balanceSkillId */

    defBalanceSkillId?: string;

    /** 守城·劣势局技；未配回退 disadvantageSkillId */

    defDisadvantageSkillId?: string;

    /** 三势天赋：造势create / 借势leverage / 逆势reverse（③整合·势×局适性系数表用） */

    aptitude?: 'create' | 'leverage' | 'reverse';

    /** 攻防风格 */

    attackStyle?: 'attack' | 'defense' | 'balanced';

}
