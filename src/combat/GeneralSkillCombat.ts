/**
 * 武将技战斗挂载：门禁、开局战术、普将逆局、战后整编
 */
import type { IBattleUnit, BattleType } from './CombatSystem';
import type { Army } from '../legion/Army';
import type { LegionManager } from '../legion/LegionManager';
import { GameConfig } from '../config/GameConfig';
import {
    getGeneralProfile,
    getTacticalSkillDef,
    CONSCRIPT_DEFEATED_SKILL,
    PASS_GARRISON_DEFENSE_SKILL,
    REINFORCEMENT_JOIN_SKILL,
    type TacticalSkillDef,
} from '../data/GeneralSkills';
import {
    buildTacticalConditionContext,
    resolveGeneralTacticalEntry,
    resolveOpeningFateEntry,
    resolveOpeningLuckMultiplier,
    resolveMidBattleCasualtyReduction,
    resolvePostBattleRecoveryRate,
    resolveLoserBiteWinnerLossMult,
    resolveWinnerRecoveryBlockedByLoser,
    resolveOpeningTroopEffect,
    resolveOpeningTroopCutCounter, resolveEnemyTerrainBuffCounter,
    isTacticalSkillActive,
    resolveSkillCountersForSide,
    type TacticalSkillEntry,
} from './TacticalSkillResolver';
import { getTacticalSkillEntry, EFFECT_TO_SIX_SET, TACTICAL_SKILL_ENTRIES_V1, getUnregisteredPoolBySix, type TacticalSixSet } from '../data/TacticalSkillCatalog';
import { sumCultureAdjustedTroops, getUnitEliteTier } from '../systems/CultureCombat';
import { LandSeaSystem, LandTerrainSystem, type LandTerrainKind } from '../world/land-sea';
import { COMEBACK_TROOP_THRESHOLD, APTITUDE_POWER_MULT, APTITUDE_LOSER_BITE_FLOOR, ATTACK_STYLE_POWER_MULT, FAMOUS_GENERAL_MULT } from './TacticalConstants';
import { readSiegeGarrisonEliteName } from './SiegeGarrisonTier';
import { gameLog } from '../utils/GameLogger';
export { COMEBACK_TROOP_THRESHOLD, APTITUDE_POWER_MULT, APTITUDE_LOSER_BITE_FLOOR, ATTACK_STYLE_POWER_MULT, FAMOUS_GENERAL_MULT };

export function getActiveTacticalSkillId(unit: IBattleUnit): string | null {
    if (unit.stolenSkillId) return unit.stolenSkillId;
    if (unit.battleOverriddenSkillId !== undefined) {
        return unit.battleOverriddenSkillId;
    }
    if (!unit.generalId) return null;
    const profile = getGeneralProfile(unit.generalId);
    return profile?.tacticalSkillId ?? null;
}

/**
 * [2026-08-06] 六计角标专用：本方**自己**放的那一计，**不认夺来的敌技**。
 *
 * 与 getActiveTacticalSkillId 的唯一差别 = 跳过 stolenSkillId。
 * 夺取系（混战计）把敌技挂到自己身上当「效果载荷」，但本方出的计始终是自己那记混战计。
 * 角标若跟着夺来技走，攻守双方必然显示同一个字（夺谁的就显示谁的类别），
 * 看上去像违反了「攻守六计硬分开」（BattleField.assignSituationalSkills），
 * 实际分配是分开的（例：攻方 ts_366 夜渡袭城=混战 夺走 守方 ts_293 壅水灌垒=胜战 → 旧角标 胜/胜）。
 *
 * 技被看破时 battleOverriddenSkillId=null，回落 negatedSkillId，仍按本方原技类别显示。
 * 局技未分配（undefined）时回落招牌技，保持 2026-07-31「角标不留空」的修复。
 */
export function getOwnSixSetSkillId(unit: IBattleUnit): string | null {
    if (unit.battleOverriddenSkillId) return unit.battleOverriddenSkillId;
    if (unit.negatedSkillId) return unit.negatedSkillId;
    if (unit.battleOverriddenSkillId === null) return null; // 被看破且无原技记录
    if (!unit.generalId) return null;
    const profile = getGeneralProfile(unit.generalId);
    return profile?.tacticalSkillId ?? null;
}

/** 战斗局势（开局按兵力比判定） */
export type BattleSituation = 'advantage' | 'balance' | 'disadvantage';

export interface SituationalSkillResult {
    skillId: string | null;
}

/** 局势匹配加成系数 */

/**
 * 六计随机·四/四/六（2026-07-20 主人定稿）：
 *   优势 → 攻战/胜战/敌战/混战 四计随机（不含劣势组，优势方摸不到败战翻盘计，保「只有劣势方能翻盘」悬念铁律）
 *   劣势 → 并战/败战/敌战/混战 四计随机（不含优势组）
 *   均势 → 全六计随机
 * 攻守双方同池，_isAttacker 已作废（攻守数值差归第四层攻防环，不在技能层重复表达）。
 */
export function resolveSituationalSkillId(unit: IBattleUnit, situation: BattleSituation, _isAttacker: boolean, excludeSkillIds?: string[]): SituationalSkillResult {
    const available = getSituationalSkillPool(unit, situation, excludeSkillIds);
    if (available.length === 0) return { skillId: null };
    // 池内等概率取一，同将同势也能打出不同花样
    return { skillId: available[Math.floor(Math.random() * available.length)] };
}

/**
 * 取该武将在当前局势下的**全部**候选技（与 resolveSituationalSkillId 同一套三势选池规则）。
 *
 * [2026-08-04 主人定稿] 选池 = 【当前势】对应六计的全部不在册通用技 + 本人专属在册技（ownerGeneralId 匹配）。
 * 六槽字段（atk/def 六槽）不再驱动选技。优势=攻战/胜战/敌战/混战、劣势=并战/败战/敌战/混战、均势=全六计。
 * 专属技进池后因池大稀释为稀有彩蛋（专属出现率 ≈ 专属数/池大小），属设计意图。
 */
export function getSituationalSkillPool(unit: IBattleUnit, situation: BattleSituation, excludeSkillIds?: string[]): string[] {
    if (!unit.generalId) return [];
    const p = getGeneralProfile(unit.generalId);
    if (!p) return [];

    const gid = unit.generalId;
    // 三势选池（2026-09-24 主人定「兵力优势的时候，不应该用敌战计吧？」严格对齐三势与六战计）：
    //   优势 = 攻战 / 胜战（居优主动压制，绝不使用相持敌战计或劣势计）
    //   均势 = 敌战 / 混战（双方势均力敌、相持抗衡与错综乱局）
    //   劣势 = 并战 / 败战（逆境借力与绝境翻盘）
    // 攻守双方同池，_isAttacker 不参与选技（攻守数值差由第四层攻防环负责）。
    const advGrp = ['gongzhan', 'shengzhan'] as const;
    const balGrp = ['dizhan', 'hunzhan'] as const;
    const disGrp = ['bingzhan', 'baizhan'] as const;
    const bySituation: Record<BattleSituation, readonly string[]> = {
        advantage: [...advGrp],
        balance: [...balGrp],
        disadvantage: [...disGrp],
    };
    const sixClasses = bySituation[situation];
    const sixSet = new Set(sixClasses);

    // 1) 本人专属在册技（按当前势的六计过滤；惰性缓存 gid → 专属技列表）
    const own = getOwnSkillsForGeneral(gid).filter(id => {
        const cls = getSkillSixClass(id);
        return cls ? sixSet.has(cls) : false;
    });

    // 2) 不在册通用池（按当前势的六计取全部）
    const unregPool = getUnregisteredPoolBySix();
    const generic: string[] = [];
    for (const c of sixClasses) {
        const list = unregPool[c];
        if (list) generic.push(...list);
    }

    // 合并：专属在前（等概率随机由调用方保证，顺序无关）
    let pool = [...own, ...generic];

    // 防重兜底：排除已用 ID（调用方 BattleField 还会二次 filter，这里是双保险）
    if (excludeSkillIds && excludeSkillIds.length > 0) {
        const ex = new Set(excludeSkillIds);
        pool = pool.filter(id => !ex.has(id));
    }

    // 去重（专属与通用池无交集，防御性保留）
    return [...new Set(pool)];
}

let _ownSkillsByGid: Map<string, string[]> | undefined;

/** 惰性构建「武将 gid → 全部专属在册技 ID」映射（2026-08-04 新选池用） */
function getOwnSkillsForGeneral(gid: string): string[] {
    if (!_ownSkillsByGid) {
        const m = new Map<string, string[]>();
        for (const e of TACTICAL_SKILL_ENTRIES_V1) {
            if (e.ownerGeneralId) {
                const arr = m.get(e.ownerGeneralId);
                if (arr) arr.push(e.id);
                else m.set(e.ownerGeneralId, [e.id]);
            }
        }
        _ownSkillsByGid = m;
    }
    return _ownSkillsByGid.get(gid) ?? [];
}

/** 查技能六类（攻战/胜战/敌战/混战/并战/败战），不在目录返回 null */
export function getSkillSixClass(skillId: string | null | undefined): string | null {
    if (!skillId) return null;
    const entry = getTacticalSkillEntry(skillId);
    if (!entry) return null;
    return (EFFECT_TO_SIX_SET[entry.baseEffect] as string) ?? null;
}

function sideIsFirstSortie(units: IBattleUnit[]): boolean {
    return units.some(u => u.isFirstSortieSinceDepart === true);
}


/** 名将开局战术 UI 延迟（秒）：无时长信息时的兜底 */
export const OPENING_TACTICAL_UI_DELAY_SEC = 3;

// 三幕分界已移至 TacticalConstants（零依赖叶子），供 map 层等直接取用；此处原样再导出保持旧引用可用
export { PHASE_STALEMATE_START, PHASE_COLLAPSE_START } from './TacticalConstants';
import { PHASE_STALEMATE_START, PHASE_COLLAPSE_START } from './TacticalConstants';

// 开局脉冲按本场目标时长比例后移；慢直播：短战略提早亮相留错开窗，长战对齐第一幕末。
const OPENING_UI_DELAY_RATIO = PHASE_STALEMATE_START;
const OPENING_UI_DELAY_MAX_SEC = 20;
/** 慢直播：双方技能 Cut-in 理想错开（秒），与 skill-cut-in 动画同长 */
export const SKILL_PULSE_STAGGER_IDEAL_SEC = 3;
/** 慢直播：最短错开（秒）；🔴 [2026-09-24] 下限给足 2.5 秒，保证前一个 Cut-in 视觉展示收尾后再放后手，绝不重叠叠字 */
export const SKILL_PULSE_STAGGER_MIN_SEC = 2.5;
/** 低于此目标时长（秒）视为短战。🔴 [2026-09-24] 短战**不再**允许双方脉冲叠放（见 resolveSkillPulseStaggerSec），此常量仅作时长档位参考。 */
export const SKILL_PULSE_SHORT_BATTLE_SEC = 10;

/** 本场战斗基础目标时长（秒），由 BattleField 开战时注入 */
let currentBattleTargetDurationSec = 0;
export function setBattleTargetDurationForSkillUi(sec: number): void {
    currentBattleTargetDurationSec = Number.isFinite(sec) && sec > 0 ? sec : 0;
}

/** 相持第二幕结束时刻（游戏内秒）= 目标时长 × PHASE_COLLAPSE_START */
export function resolvePhase2EndSec(targetDurationSec: number): number {
    return targetDurationSec * PHASE_COLLAPSE_START;
}

/** 自当前时刻起，相持段还剩多少秒（供直播错开/是否播守方脉冲） */
export function resolvePhase2RemainingSec(targetDurationSec: number, elapsedSec: number): number {
    return Math.max(0, resolvePhase2EndSec(targetDurationSec) - elapsedSec);
}

/**
 * 相持段武将技亮相时刻（游戏内秒）= 第一幕末 ≈ 时长×40%。
 */
export function resolveStalemateUiThresholdSec(targetDurationSec: number): number {
    if (targetDurationSec <= 0) return 3.5;
    const T = targetDurationSec;
    const cap = (v: number) => Math.min(OPENING_UI_DELAY_MAX_SEC, v);
    if (T <= 12) {
        return cap(Math.max(3.0, T * 0.38));
    }
    return cap(Math.max(6.0, T * OPENING_UI_DELAY_RATIO));
}

/**
 * 双方脉冲错开间隔（秒）。
 *
 * 🔴 [2026-09-24 主人定「战略模式下的战斗界面中，两个武将怎么同时释放技能，这是不对的」]
 *    双方 Cut-in 绝不重叠叠放：
 *    首发攻方完整展示（立绘放大+大字Cut-in+语音音效）约 3 秒后，守方再出招接招；
 *    保证至少有 2.5 秒错开下限。
 */
export function resolveSkillPulseStaggerSec(targetDurationSec: number, elapsedSec: number): number {
    const room = resolvePhase2RemainingSec(targetDurationSec, elapsedSec);
    const want = Math.min(
        SKILL_PULSE_STAGGER_IDEAL_SEC,
        Math.max(SKILL_PULSE_STAGGER_MIN_SEC, room * 0.48),
    );
    return Math.max(SKILL_PULSE_STAGGER_MIN_SEC, room > 0 ? Math.min(want, room) : SKILL_PULSE_STAGGER_IDEAL_SEC);
}

/** @deprecated 仅兼容旧调用；新逻辑以 BattleField.elapsed 与 resolveStalemateUiThresholdSec 为准 */
function resolveOpeningUiDelaySec(): number {
    return resolveStalemateUiThresholdSec(currentBattleTargetDurationSec);
}

/** 开战战术脉冲入队目标（由 BattleField 在相持段统一释放） */
export interface IOpeningPulseSink {
    queueOpeningSkillPulse(trigger: TacticalSkillTrigger, audioUnitId?: string): void;
}

let activeOpeningPulseSink: IOpeningPulseSink | null = null;

export function setActiveOpeningPulseSink(sink: IOpeningPulseSink | null): void {
    activeOpeningPulseSink = sink;
}

function fireOpeningPulse(trigger: TacticalSkillTrigger, audioUnitId?: string): void {
    // unitId 随事件下发：CombatUI 钩子据此过滤异场事件（全图多战并行，异场技能曾借同名标签冒名顶替）
    onTacticalSkillTriggered?.(audioUnitId ? { ...trigger, unitId: audioUnitId } : trigger);
    // 技能音效改由语音 onStart 驱动（与 Cut-in 同刻）；无语音兜底见 CombatUI.run
}

/** BattleField 在相持段阈值到达时统一释放已排队脉冲 */
export function dispatchOpeningSkillPulse(trigger: TacticalSkillTrigger, audioUnitId?: string): void {
    fireOpeningPulse(trigger, audioUnitId);
}

/** 开局/相持亮相：入队等 BattleField.elapsed 达阈值再播，禁止 setTimeout 抢跑第一幕 */
function scheduleOpeningTacticalUi(unit: IBattleUnit, trigger: TacticalSkillTrigger): void {
    const delay = resolveStalemateUiThresholdSec(currentBattleTargetDurationSec);
    trigger.uiDelaySec = delay;
    if (activeOpeningPulseSink) {
        activeOpeningPulseSink.queueOpeningSkillPulse(trigger, unit.id);
        return;
    }
    window.setTimeout(() => fireOpeningPulse(trigger, unit.id), delay * 1000);
}

export type TacticalSkillTrigger = {
    displayName: string;
    generalId: string;
    skillId: string;
    /** 0 = 立即；名将开局默认 OPENING_TACTICAL_UI_DELAY_SEC */
    uiDelaySec?: number;
    /** 释放单位 id（fireOpeningPulse 下发时填）：CombatUI 钩子据此过滤异场事件 */
    unitId?: string;
};

export type ComebackTacticalContext = {
    battleElapsed: number;
    triggeredSkillIds: Set<string>;
    scheduleInvincible: (unit: IBattleUnit, startElapsed: number, durationSec: number) => void;
    /** opts.ownerSkill：触发技是否在册（有 ownerGeneralId）——败战翻盘重掷按此选 [0.25,0.45] / [0.30,0.40] */
    onSidesChanged: (opts?: { ownerSkill?: boolean }) => void;
    emitUi: boolean;
};

let legionManagerRef: LegionManager | null = null;
let onTacticalSkillTriggered: ((info: TacticalSkillTrigger) => void) | null = null;

export function setGeneralSkillLegionManager(manager: LegionManager | null): void {
    legionManagerRef = manager;
}

export function setOnTacticalSkillTriggered(
    handler: ((info: TacticalSkillTrigger) => void) | null,
): void {
    onTacticalSkillTriggered = handler;
}

function getArmyEntity(unit: IBattleUnit): Army | null {
    if (unit.unitType !== 'legion' && unit.unitType !== 'army') return null;
    const entity = unit.getEntity?.();
    return (entity as Army) ?? null;
}

/**
 * 名将归势力：军团带 generalId 且档案存在即生效，AI 同样触发。
 */
export function canUnitUseGeneralSkills(unit: IBattleUnit): boolean {
    void legionManagerRef;
    if (unit.unitType === 'city') {
        return !!unit.generalId && !!getGeneralProfile(unit.generalId);
    }
    const army = getArmyEntity(unit);
    if (!army) return false;
    if (!getGeneralProfile(unit.generalId)) return false;
    return true;
}

/** 与 CombatUI.pickPrimaryDisplayUnit 同权：战斗机制与侧栏立绘/脉冲须同一将领 */
function scoreSideGeneralPickPriority(u: IBattleUnit): number {
    let score = 0;
    if (u.unitType === 'legion' || u.unitType === 'army') score += 10_000;
    if (u.generalId && getGeneralProfile(u.generalId)) score += 1_000;
    const army = getArmyEntity(u);
    if (army?.isElite) score += 500;
    if (u.unitType === 'city' && readSiegeGarrisonEliteName(u.getEntity?.())) score += 500;
    score += Math.min(Math.max(0, u.troops) / 1000, 99);
    return score;
}

/** 该侧「放技将领」：脉冲/机制/侧栏名牌与技能展示须同一单位 */
export function pickSideSkillGeneralUnit(units: IBattleUnit[]): IBattleUnit | null {
    return findEligibleGeneralUnit(units);
}

function findEligibleGeneralUnit(units: IBattleUnit[], commander?: IBattleUnit | null): IBattleUnit | null {
    if (commander && canUnitUseGeneralSkills(commander)) return commander;
    if ((globalThis as any).__HOLLOW_NULL__ && commander && !canUnitUseGeneralSkills(commander)) return null; // 仅无头 A/B 测试钩子，生产恒不设置
    // [2026-08-06 修] 指挥官失效（reconcile 剥将致空壳）时**回退扫描**侧内带将单位，不再直接 return null——
    //   此前空壳指挥官让整侧 三势/攻防/名将/精锐/战术技 全部 ×1（引擎真少算战力，面板闸却回退显示加成 = 虚报）。
    //   修复后引擎与 UI（resolvePowerBadgeUnit 同判据）同源：有效锁指挥官，失效回退。
    let best: IBattleUnit | null = null;
    let bestScore = Number.NEGATIVE_INFINITY;
    for (const u of units) {
        if (!canUnitUseGeneralSkills(u)) continue;
        const score = scoreSideGeneralPickPriority(u);
        if (score > bestScore) {
            bestScore = score;
            best = u;
        }
    }
    return best;
}

/** 侧栏技能卡展示名（与 getGeneralSkillDisplayTags 战术条一致） */
function getActiveTacticalSkillDisplayName(unit: IBattleUnit): { displayName: string; skillId: string } | null {
    const tacId = getActiveTacticalSkillId(unit);
    if (tacId) {
        const tac = getTacticalSkillDef(tacId);
        if (tac) return { displayName: tac.displayName, skillId: tac.id };
        const v1 = resolveGeneralTacticalEntry(tacId);
        if (v1) return { displayName: v1.displayName, skillId: v1.id };
    }
    if (unit.battleOverriddenSkillId === null && unit.negatedSkillId) {
        const neg = getTacticalSkillDef(unit.negatedSkillId);
        const negName = neg?.displayName ?? resolveGeneralTacticalEntry(unit.negatedSkillId)?.displayName;
        if (negName) return { displayName: negName, skillId: unit.negatedSkillId };
    }
    return null;
}

/**
 * 相持阶段保底脉冲：机制未触发 UI 时，仍按侧栏当前战术技亮相（与开局比例延迟对齐）。
 * 与效果路径重复时由 CombatUI 按「侧+技名」去重。
 * @param firstSide 先放侧（劣势方 / 均势随机一侧）；入队顺序与 BattleField 排序一致。
 * @param skipSides 该侧已有存活武将的机制/援军脉冲在队时跳过保底（一将一战一技：
 *        防止援军换将后，同侧既放原将真技、又放新将保底技的双亮相）
 * @param openingUiShown 保底亮相同样占用本侧「开局已亮相」名额，
 *        否则相持段之后才入场的援军会再放一次同侧 Cut-in。
 */
export function scheduleStalemateSkillShowcasePulses(
    attackerUnits: IBattleUnit[],
    defenderUnits: IBattleUnit[],
    firstSide: 'attacker' | 'defender' = 'attacker',
    skipSides?: { attacker: boolean; defender: boolean },
    openingUiShown?: { attacker: boolean; defender: boolean },
): void {
    const delay = resolveStalemateUiThresholdSec(currentBattleTargetDurationSec);
    const sides =
        firstSide === 'attacker'
            ? ([{ units: attackerUnits, isAttacker: true }, { units: defenderUnits, isAttacker: false }] as const)
            : ([{ units: defenderUnits, isAttacker: false }, { units: attackerUnits, isAttacker: true }] as const);
    for (const { units, isAttacker } of sides) {
        if (isAttacker ? skipSides?.attacker : skipSides?.defender) continue;
        const unit = findEligibleGeneralUnit(units);
        if (!unit?.generalId) continue;
        const info = getActiveTacticalSkillDisplayName(unit);
        if (!info) continue;
        if (openingUiShown) {
            if (isAttacker) openingUiShown.attacker = true;
            else openingUiShown.defender = true;
        }
        const trigger: TacticalSkillTrigger = {
            displayName: info.displayName,
            generalId: unit.generalId,
            skillId: info.skillId,
            uiDelaySec: delay,
        };
        if (activeOpeningPulseSink) {
            activeOpeningPulseSink.queueOpeningSkillPulse(trigger, unit.id);
            continue;
        }
        window.setTimeout(() => fireOpeningPulse(trigger, unit.id), delay * 1000);
    }
}

function sideHasFamousGeneral(units: IBattleUnit[]): boolean {
    const unit = findEligibleGeneralUnit(units);
    if (!unit?.generalId) return false;
    return getGeneralProfile(unit.generalId)?.tier === 'famous';
}

function emitTacticalUiV1(
    unit: IBattleUnit,
    entry: TacticalSkillEntry,
    sideLabel: string,
    options?: { uiDelaySec?: number; immediate?: boolean },
): void {
    let delay: number;
    if (options?.immediate === true) {
        delay = 0;
    } else if (options?.uiDelaySec != null && options.uiDelaySec !== OPENING_TACTICAL_UI_DELAY_SEC) {
        delay = options.uiDelaySec; // 显式指定的非默认延迟（特殊调用）→ 尊重之
    } else {
        delay = resolveOpeningUiDelaySec(); // 开局默认延迟 → 按本场目标时长比例后移
    }
    const trigger: TacticalSkillTrigger = {
        displayName: entry.displayName,
        generalId: unit.generalId ?? '',
        skillId: entry.id,
        uiDelaySec: delay,
    };
    if (options?.immediate === true) {
        fireOpeningPulse(trigger, unit.id);
        gameLog(
            'battle',
            `⚔️ [战术技] ${unit.generalId} 【${entry.displayName}】 ${sideLabel}`,
        );
        return;
    }
    if (activeOpeningPulseSink && delay > 0) {
        activeOpeningPulseSink.queueOpeningSkillPulse(trigger, unit.id);
        gameLog(
            'battle',
            `⚔️ [战术技] ${unit.generalId} 【${entry.displayName}】 ${sideLabel}`,
        );
        return;
    }
    if (delay <= 0) {
        fireOpeningPulse(trigger, unit.id);
    } else {
        window.setTimeout(() => fireOpeningPulse(trigger, unit.id), delay * 1000);
    }
    gameLog(
        'battle',
        `⚔️ [战术技] ${unit.generalId} 【${entry.displayName}】 ${sideLabel}`,
    );
}

/**
 * 一侧开战命运 luck 解析（不含 base）：返回乘数并按需触发飘字。
 * 供 BattleField 缓存 luck 后在 refresh 时回放（P0：避免援军/逆局重算抹掉命运技掷点）。
 */
export function resolveSideOpeningFateLuck(
    sideUnits: IBattleUnit[],
    opponentUnits: IBattleUnit[],
    battleType: BattleType,
    terrain: LandTerrainKind | null,
    sideIsAttacker: boolean,
    options?: {
        emitUi?: boolean;
        openingUiShown?: { attacker: boolean; defender: boolean };
    },
    selfCommander?: IBattleUnit | null,
    oppCommander?: IBattleUnit | null,
): { luck: number } {
    const selfTroops = sideUnits.reduce((s, u) => s + Math.max(0, u.troops), 0);
    const enemyTroops = opponentUnits.reduce((s, u) => s + Math.max(0, u.troops), 0);
    const ctx = buildTacticalConditionContext({ isFirstSortieSinceDepart: sideIsFirstSortie(sideUnits),
        battleType,
        terrain,
        selfTroops,
        enemyTroops,
        selfInitialTroops: selfTroops,
        enemyInitialTroops: enemyTroops,
        selfIsAttacker: sideIsAttacker,
        enemyHasFamousGeneral: sideHasFamousGeneral(opponentUnits),
    });

    const selfUnit = findEligibleGeneralUnit(sideUnits, selfCommander);
    const oppUnit = findEligibleGeneralUnit(opponentUnits, oppCommander);
    const selfProfile = selfUnit?.generalId ? getGeneralProfile(selfUnit.generalId) : null;
    const oppProfile = oppUnit?.generalId ? getGeneralProfile(oppUnit.generalId) : null;
    const selfFate = resolveOpeningFateEntry(selfUnit ? (getActiveTacticalSkillId(selfUnit) ?? undefined) : undefined);
    const oppFate = resolveOpeningFateEntry(oppUnit ? (getActiveTacticalSkillId(oppUnit) ?? undefined) : undefined);

    const luck = resolveOpeningLuckMultiplier(ctx, selfFate, oppFate);
    const sideLabel = sideIsAttacker ? '攻方' : '守方';

    if (options?.emitUi !== false) {
        const shown = options?.openingUiShown;
        const markShown = () => {
            if (!shown) return;
            if (sideIsAttacker) shown.attacker = true;
            else shown.defender = true;
        };
        if (luck.appliedSelfEntry && selfUnit) {
            markShown();
            emitTacticalUiV1(selfUnit, luck.appliedSelfEntry, sideLabel, {
                uiDelaySec: OPENING_TACTICAL_UI_DELAY_SEC,
            });
        } else if (luck.appliedEnemyPressureEntry && oppUnit) {
            markShown();
            const oppLabel = sideIsAttacker ? '守方' : '攻方';
            emitTacticalUiV1(oppUnit, luck.appliedEnemyPressureEntry, oppLabel, {
                uiDelaySec: OPENING_TACTICAL_UI_DELAY_SEC,
            });
        }
    }

    const rangeLabel = luck.appliedSelfEntry
        ? `命运技 ${luck.appliedSelfEntry.displayName}`
        : luck.appliedEnemyPressureEntry
            ? `扰敌 ${luck.appliedEnemyPressureEntry.displayName}`
            : `[${GameConfig.COMBAT.LUCK_MIN},${GameConfig.COMBAT.LUCK_MAX}]`;
    gameLog('battle', `⚔️ [luck] ${sideLabel} ×${luck.multiplier.toFixed(3)} (${rangeLabel})`);

    return { luck: luck.multiplier };
}

/** 一侧 base（文化修正兵力；全 0 时退回原兵力） */
export function sideBasePower(units: IBattleUnit[]): number {
    const adjusted = sumCultureAdjustedTroops(units);
    if (adjusted > 0) return adjusted;
    return units.reduce((s, u) => s + Math.max(0, u.troops), 0);
}

// ─────────────────────────────────────────────────────────────
// 战损系战斗挂载（Step2）：沿用 findEligibleGeneralUnit「一侧一将一技」，
// 数组接口只作宽容入参，不授权整侧叠乘（见 Resolver 契约规则1）。
// ─────────────────────────────────────────────────────────────

/**
 * 战中被动减损：该侧作为（预判）强方/胜方时的战损减免比例。
 * win_casualty_reduction（游刃有余/兵不血刃/众志成城/穷寇勿迫）+ elite_casualty_reduction（如臂使指）。
 *
 * ctx 兵力用「实时」值以支持穷寇勿迫（enemy_troops_below_pct 需当前敌兵/敌开战兵）：
 *   overrides.enemyTroops = 当前敌方兵、overrides.enemyInitialTroops = 敌开战兵。
 * 其余条件（always/守城/精锐）与实时兵力无关，开战/翻转时求值即可。
 */
export function resolveSideMidBattleCasualtyReduction(
    sideUnits: IBattleUnit[],
    opponentUnits: IBattleUnit[],
    battleType: BattleType,
    terrain: LandTerrainKind | null,
    sideIsAttacker: boolean,
    overrides?: { enemyTroops?: number; enemyInitialTroops?: number },
    selfCommander?: IBattleUnit | null,
): { lossReduction: number; entry?: TacticalSkillEntry } {
    const selfUnit = findEligibleGeneralUnit(sideUnits, selfCommander);
    const profile = selfUnit?.generalId ? getGeneralProfile(selfUnit.generalId) : null;
    if (!profile?.tacticalSkillId) return { lossReduction: 0 };

    const selfTroops = sideUnits.reduce((s, u) => s + Math.max(0, u.troops), 0);
    const enemyTroopsNow = opponentUnits.reduce((s, u) => s + Math.max(0, u.troops), 0);
    const selfHasElite = sideUnits.some(u => getUnitEliteTier(u) !== null);
    const ctx = buildTacticalConditionContext({ isFirstSortieSinceDepart: sideIsFirstSortie(sideUnits),
        battleType,
        terrain,
        selfTroops,
        enemyTroops: overrides?.enemyTroops ?? enemyTroopsNow,
        selfInitialTroops: selfTroops,
        enemyInitialTroops: overrides?.enemyInitialTroops ?? enemyTroopsNow,
        selfIsAttacker: sideIsAttacker,
        selfHasEliteLegion: selfHasElite,
    });
    const res = resolveMidBattleCasualtyReduction(
        [selfUnit ? getActiveTacticalSkillId(selfUnit) : null],
        ctx,
    );
    return { lossReduction: res.lossReduction, entry: res.entries[0] };
}

/**
 * 战后战损结算：一次求出恢复率 / 咬人倍率 / 斩根，供 BattleField.resolve 按契约顺序施加。
 * 判据用【开战初始兵力】（战后败方已清零，绝不用残兵）。
 * 契约顺序（调用方遵守）：①斩根(恢复归零) → ②恢复 → ③咬人 → ④胜方保底10%。
 */
export function resolvePostBattleCasualtyOutcome(
    winnerUnits: IBattleUnit[],
    loserUnits: IBattleUnit[],
    battleType: BattleType,
    terrain: LandTerrainKind | null,
    winnerIsAttacker: boolean,
    baseRecoveryRate: number,
    winnerInitialTroops: number,
    loserInitialTroops: number,
    winCommander?: IBattleUnit | null,
    loseCommander?: IBattleUnit | null,
): {
    recoveryRate: number;
    biteWinnerLossMult: number;
    recoveryBlocked: boolean;
    recoveryEntry?: TacticalSkillEntry;
    biteEntry?: TacticalSkillEntry;
    blockEntry?: TacticalSkillEntry;
} {
    const winnerUnit = findEligibleGeneralUnit(winnerUnits, winCommander);
    const winnerProfile = winnerUnit?.generalId ? getGeneralProfile(winnerUnit.generalId) : null;
    const loserUnit = findEligibleGeneralUnit(loserUnits, loseCommander);
    const loserProfile = loserUnit?.generalId ? getGeneralProfile(loserUnit.generalId) : null;

    const winnerCtx = buildTacticalConditionContext({ isFirstSortieSinceDepart: sideIsFirstSortie(winnerUnits),
        battleType, terrain,
        selfTroops: winnerInitialTroops,
        enemyTroops: loserInitialTroops,
        selfInitialTroops: winnerInitialTroops,
        enemyInitialTroops: loserInitialTroops,
        selfIsAttacker: winnerIsAttacker,
    });
    const loserCtx = buildTacticalConditionContext({ isFirstSortieSinceDepart: sideIsFirstSortie(loserUnits),
        battleType, terrain,
        selfTroops: loserInitialTroops,
        enemyTroops: winnerInitialTroops,
        selfInitialTroops: loserInitialTroops,
        enemyInitialTroops: winnerInitialTroops,
        selfIsAttacker: !winnerIsAttacker,
    });

    // ① 斩草除根优先：败方持技 → 胜方恢复归零（压过胜方休养生息）
    const block = resolveWinnerRecoveryBlockedByLoser([loserUnit ? getActiveTacticalSkillId(loserUnit) : null], loserCtx);
    let recoveryRate = baseRecoveryRate;
    let recoveryEntry: TacticalSkillEntry | undefined;
    if (block.blocked) {
        recoveryRate = 0;
    } else {
        const rr = resolvePostBattleRecoveryRate([winnerUnit ? getActiveTacticalSkillId(winnerUnit) : null], winnerCtx, baseRecoveryRate);
        recoveryRate = rr.rate;
        recoveryEntry = rr.entry;
    }
    // ③ 咬人倍率（败方视角）
    const bite = resolveLoserBiteWinnerLossMult([loserUnit ? getActiveTacticalSkillId(loserUnit) : null], loserCtx);
    // ③b 三势适性·败不垒保底：逆势将在劣势(兵不到敌67%)战败 → 放大对方战损(让它惨胜)，即使未持败不垒技
    let biteMult = bite.mult;
    if (loserProfile?.aptitude === 'reverse' && loserInitialTroops < winnerInitialTroops * 0.67) {
        biteMult = Math.max(biteMult, APTITUDE_LOSER_BITE_FLOOR);
    }
    // ③c 并战计·劣势方失败：初始兵力少的一方输了，加敌损 ×1.5
    if (biteMult > 1 && loserInitialTroops < winnerInitialTroops) {
        biteMult = Math.min(4.0, biteMult * 1.5);
        gameLog('battle', `[并战计] 劣势方战败！加敌损 ×1.5 → ${biteMult.toFixed(2)}`);
    }

    return {
        recoveryRate,
        biteWinnerLossMult: biteMult,
        recoveryBlocked: block.blocked,
        recoveryEntry,
        biteEntry: bite.entry,
        blockEntry: block.entry,
    };
}

/**
 * 一侧有效战力：文化修正兵力 × 命运系 luck（#12–#20；默认 [0.9,1.1]）
 */
export function rollSideEffectivePowerWithOpeningFate(
    sideUnits: IBattleUnit[],
    opponentUnits: IBattleUnit[],
    battleType: BattleType,
    terrain: LandTerrainKind | null,
    sideIsAttacker: boolean,
    options?: {
        emitUi?: boolean;
        openingUiShown?: { attacker: boolean; defender: boolean };
    },
    selfCommander?: IBattleUnit | null,
    oppCommander?: IBattleUnit | null,
): number {
    const base = sideBasePower(sideUnits);
    const { luck } = resolveSideOpeningFateLuck(
        sideUnits, opponentUnits, battleType, terrain, sideIsAttacker, options, selfCommander, oppCommander,
    );
    return base * luck;
}

function getTacticalSkill(unit: IBattleUnit): TacticalSkillDef | null {
    const profile = getGeneralProfile(unit.generalId);
    if (!profile) return null;
    // 有档案但无战术技（战术技未分配）时 getActiveTacticalSkillId 返回 null，
    // 不可用 ! 强断言传入——否则 getTacticalSkillDef 对 null 调 startsWith 会崩（每帧攻城战崩溃）。
    const skillId = getActiveTacticalSkillId(unit);
    return skillId ? (getTacticalSkillDef(skillId) ?? null) : null;
}

function getTacticalSkillForTiming(
    unit: IBattleUnit,
    timing: 'opening' | 'comeback',
): TacticalSkillDef | null {
    const skill = getTacticalSkill(unit);
    if (!skill || skill.timing !== timing) return null;
    return skill;
}

function isOncePerBattleTactical(skill: TacticalSkillDef): boolean {
    return skill.isOncePerBattle === true;
}

function emitTacticalUi(
    unit: IBattleUnit,
    skill: TacticalSkillDef,
    sideLabel: string,
    options?: { uiDelaySec?: number; immediate?: boolean; fixedDelay?: boolean },
): void {
    // 与 emitTacticalUiV1 同约定：传默认常量 = 开局语义 → 按本场时长比例延迟；
    // fixedDelay=true（援军入场亮相）例外——入场后尽快亮相，不等全场相持门槛。
    const delay =
        options?.immediate === true
            ? 0
            : options?.fixedDelay === true
                ? (options?.uiDelaySec ?? 0)
                : options?.uiDelaySec === OPENING_TACTICAL_UI_DELAY_SEC
                    ? resolveOpeningUiDelaySec()
                    : (options?.uiDelaySec ?? 0);
    const trigger: TacticalSkillTrigger = {
        displayName: skill.displayName,
        generalId: unit.generalId!,
        skillId: skill.id,
        uiDelaySec: delay > 0 ? delay : undefined,
    };
    gameLog(
        'battle',
        `⚔️ [武将技] ${unit.generalId} 【${skill.displayName}】 ${sideLabel}`,
    );
    if (options?.immediate === true) {
        fireOpeningPulse(trigger, unit.id);
        return;
    }
    if (activeOpeningPulseSink && delay > 0 && !options?.fixedDelay) {
        activeOpeningPulseSink.queueOpeningSkillPulse(trigger, unit.id);
        return;
    }
    if (delay > 0) {
        window.setTimeout(() => fireOpeningPulse(trigger, unit.id), delay * 1000);
    } else {
        fireOpeningPulse(trigger, unit.id);
    }
}

function sideMeetsComebackThreshold(currentTroops: number, initialTroops: number): boolean {
    if (initialTroops <= 0) return false;
    return currentTroops <= initialTroops * COMEBACK_TROOP_THRESHOLD;
}

function applyTroopAddToUnits(
    units: IBattleUnit[],
    ratio: number,
    opts?: { openingCap?: number },
): number {
    let added = 0;
    // ⑥哀兵必胜/百折不挠(openingCap>0)：逆局归队，补员基数与封顶均为【开战总兵力】，非 maxTroops 满编。
    //   （2026-07-04 修复：原以 maxTroops 为基数→大编制军团每次触发补员过量、续航滚雪球；
    //    与本技 note「封顶开战上限」不符。改为按开战兵力 × ratio 补员，且全侧不超过开战上限。）
    //   注：①以逸待劳已于 2026-07-03 改为战力乘区(ally_mult_1_2)，不再走本加兵路径。
    const openingCap = opts?.openingCap;
    if (openingCap && openingCap > 0) {
        const sideNow = units.reduce((s, u) => s + Math.max(0, u.troops), 0);
        const budget = Math.min(
            Math.floor(openingCap * ratio),        // 本次补员额度（按开战兵力）
            Math.max(0, openingCap - sideNow),     // 封顶开战上限：全侧不超过开战兵力
        );
        if (budget <= 0) return 0;
        const alive = units.filter((u) => u.troops > 0);
        const denom = alive.reduce((s, u) => s + u.troops, 0) || 1;
        for (const u of alive) {
            const share = Math.floor(budget * (u.troops / denom));
            if (share <= 0) continue;
            const before = u.troops;
            u.setTroops(Math.min(u.troops + share, u.maxTroops));
            added += u.troops - before;
        }
        return added;
    }
    for (const u of units) {
        if (u.troops <= 0) continue;
        const bonus = Math.floor(u.troops * ratio);
        if (bonus <= 0) continue;
        u.setTroops(Math.min(u.troops + bonus, u.maxTroops));
        added += bonus;
    }
    return added;
}

function applyTroopSubToUnits(units: IBattleUnit[], ratio: number): number {
    let removed = 0;
    for (const u of units) {
        if (u.troops <= 0) continue;
        const loss = Math.floor(u.troops * ratio);
        if (loss <= 0) continue;
        u.setTroops(Math.max(0, u.troops - loss));
        removed += loss;
    }
    return removed;
}

function canTriggerTactical(
    skill: TacticalSkillDef,
    triggeredSkillIds: Set<string>,
): boolean {
    // 战术技不按品阶限制；触发时机由 skill.timing / v1 phase 与 condition 决定。
    if (isOncePerBattleTactical(skill) && triggeredSkillIds.has(skill.id)) return false;
    return true;
}

/** 战场锚点地形（攻城取城坐标，野战取首个存活单位） */
export function getBattleTerrainKind(
    units: IBattleUnit[],
    battleType: BattleType,
): LandTerrainKind | null {
    const alive = units.filter((u) => u.troops > 0);
    if (alive.length === 0) return null;
    const city = alive.find((u) => u.unitType === 'city');
    const anchor = (battleType === 'siege' && city ? city : alive[0]).getPosition();
    if (LandSeaSystem.isSeaAt(anchor)) return 'sea';
    return LandTerrainSystem.classifyAt(anchor) ?? 'plain';
}

/**
 * 开局战术战力乘区（UI 徽章 / 赔率显示；开局 ③ 侵掠如火类，名将/普将通用）。
 * 【条件门控】与真实掷色 applyAllyMult / bridgedOpeningEnhanceActive 完全对齐：
 *   条件技（敌有名将 ts_051 / 以少 ts_057 / 首次出击 ts_052 / 地形等）在条件不满足时返回 1，
 *   避免屏幕胜率把加成无条件计入而与真实结算不符。
 * 侧级判定：取该侧 findEligibleGeneralUnit 的开局强化技，与引擎「每侧一将一技」一致。
 * （bridgedOpeningEnhanceActive 为同文件 function 声明，已提升，前向引用安全。）
 */
export function getOpeningTacticalPowerMultiplier(
    sideUnits: IBattleUnit[],
    opponentUnits: IBattleUnit[],
    isAttacker: boolean,
    opts?: { battleType?: BattleType; terrain?: LandTerrainKind | null },
    selfCommander?: IBattleUnit | null,
    oppCommander?: IBattleUnit | null,
    overrideSelfTroops?: number,
    overrideEnemyTroops?: number,
): number {
    const unit = findEligibleGeneralUnit(sideUnits, selfCommander);
    if (!unit || !canUnitUseGeneralSkills(unit)) return 1;
    const skill = getTacticalSkillForTiming(unit, 'opening');
    if (!skill) return 1;

    // 攻战计（ally_mult_1_2）：加己攻/减敌攻，受条件门控 + 对手地形反制
    if (skill.effect === 'ally_power_mult') {
        if (!bridgedOpeningEnhanceActive(sideUnits, opponentUnits, isAttacker, opts, selfCommander, overrideSelfTroops, overrideEnemyTroops)) return 1;
        let mult = skill.magnitude;
        // 对手地形反制（与引擎 applyAllyMult 一致：传入对手锁定的指挥官）
        const oppUnit = findEligibleGeneralUnit(opponentUnits, oppCommander);
        if (oppUnit && mult > 1) {
            const oppActiveId = getActiveTacticalSkillId(oppUnit);
            if (oppActiveId) {
                const selfTroops = overrideSelfTroops ?? sideUnits.reduce((s, u) => s + Math.max(0, u.troops), 0);
                const oppTroops = overrideEnemyTroops ?? opponentUnits.reduce((s, u) => s + Math.max(0, u.troops), 0);
                const oppCtx = buildTacticalConditionContext({
                    battleType: opts?.battleType ?? 'field',
                    terrain: opts?.terrain ?? null,
                    selfTroops: oppTroops,
                    enemyTroops: selfTroops,
                    selfInitialTroops: oppTroops,
                    enemyInitialTroops: selfTroops,
                    selfIsAttacker: !isAttacker,
                    enemyHasFamousGeneral: sideHasFamousGeneral(sideUnits),
                    isFirstSortieSinceDepart: sideIsFirstSortie(opponentUnits),
                });
                const counter = resolveEnemyTerrainBuffCounter(oppActiveId, mult, oppCtx);
                if (counter.adjustedMult < mult) {
                    mult = counter.adjustedMult;
                }
            }
        }
        return mult;
    }

    // 摧锋（ally_invincible）：己方掷点 ×rollEdge，无条件（与引擎 applyInvRollEdge 一致）
    if (skill.effect === 'ally_invincible' && skill.rollEdge) {
        return skill.rollEdge;
    }

    return 1;
}

// ── 三势适性：势×局×计 开战战力系数（三势统一：兵力局势 + 武将天赋 + 技能六类）──
/** 按该侧带将单位的 文化修正有效兵力局势 × 天赋 × 技能六类 返回开战战力系数 */
export function getAptitudePowerMult(sideUnits: IBattleUnit[], oppUnits: IBattleUnit[], selfCommander?: IBattleUnit | null, overrideSelfTroops?: number, overrideEnemyTroops?: number): number {
    const unit = findEligibleGeneralUnit(sideUnits, selfCommander);
    if (!unit?.generalId) return 1;
    const apt = getGeneralProfile(unit.generalId)?.aptitude;
    if (!apt) return 1;
    const st = overrideSelfTroops ?? sumCultureAdjustedTroops(sideUnits);
    const ot = overrideEnemyTroops ?? sumCultureAdjustedTroops(oppUnits);
    const r = st / Math.max(1, ot);
    const sit: 'advantage'|'balance'|'disadvantage' = r > 1.5 ? 'advantage' : r < 0.67 ? 'disadvantage' : 'balance';
    
    return APTITUDE_POWER_MULT[apt]?.[sit] ?? 1;
}

/**
 * 攻防环（第5环）—— 武将 attackStyle × 攻/守角色
 *   善攻：攻城×1.20 / 守城×1.00
 *   善防：攻城×1.00 / 守城×1.20
 *   双行：攻城×1.20 / 守城×1.20（既能攻又能守）
 */
export function getAttackStylePowerMult(unit: IBattleUnit | null, isAttacker: boolean): number {
    if (!unit?.generalId) return 1;
    const style = getGeneralProfile(unit.generalId)?.attackStyle;
    if (!style) return 1;
    const row = ATTACK_STYLE_POWER_MULT[style];
    if (!row) return 1;
    return isAttacker ? row.attack : row.defense;
}

/**
 * 第 6 环·名将光环 —— 名将 (tier='famous') ×1.30，普将 ×1.00（值见 TacticalConstants.FAMOUS_GENERAL_MULT）。
 */
export function getFamousGeneralMult(unit: IBattleUnit | null): number {
    if (!unit?.generalId) return 1;
    return getGeneralProfile(unit.generalId)?.tier === 'famous' ? FAMOUS_GENERAL_MULT : 1;
}

/**
 * 第7环·精锐光环 — elite tier → 阶梯乘数
 * T0=1.50 T1=1.40 T2=1.30 T3=1.20 T4=1.10  无精锐=1.00
 */
export function getElitePowerMult(unit: IBattleUnit): number {
    const tier = getUnitEliteTier(unit);
    if (tier === null) return 1;
    return GameConfig.COMBAT.ELITE_TIER_MULT[tier] ?? 1;
}

/**
 * 第8环·玩家官阶 —— 玩家入伍的军团整体战力 × 官阶乘数（斥候1.1 → 元帅1.5）。
 * 乘数由 PlayerHero.attachTo 写入军团的 playerHostPowerMult；无玩家入伍返回 1。
 */
export function getPlayerHostPowerMult(units: IBattleUnit[]): number {
    for (const u of units) {
        const p = (u as { playerHostPowerMult?: number | null } | undefined)?.playerHostPowerMult;
        if (typeof p === 'number' && p > 1) return p;
    }
    return 1;
}

export function unitQualifiesForPassGarrisonDefenseSkill(unit: IBattleUnit): boolean {
    if (unit.unitType !== 'city') return false;
    const city = unit.getEntity?.() as { type?: string } | undefined;
    return city?.type === 'pass';
}

export function getPassGarrisonDefenseSkillDisplay(
    unit: IBattleUnit,
): { name: string; effectLabel: string } | null {
    if (!unitQualifiesForPassGarrisonDefenseSkill(unit)) return null;
    const mult = GameConfig.CULTURE_COMBAT.PASS_GARRISON_MULT;
    return {
        name: PASS_GARRISON_DEFENSE_SKILL.displayName,
        effectLabel: '加城防',
    };
}

export function getReinforcementJoinSkillDisplay(
    joinLuck: number | null,
): { name: string; effectLabel: string } | null {
    if (joinLuck === null) return null;
    return {
        name: REINFORCEMENT_JOIN_SKILL.displayName,
        effectLabel: `×${parseFloat(joinLuck.toFixed(2))}`,
    };
}

export function getGeneralSkillDisplayTags(
    unit: IBattleUnit,
): { name: string; effectLabel: string; isFamous: boolean; skillType: 'tactical'; sixSetChar?: string }[] {
    const profile = getGeneralProfile(unit.generalId);
    if (!profile) return [];
    const tags: { name: string; effectLabel: string; isFamous: boolean; skillType: 'tactical'; sixSetChar?: string }[] = [];
    const famous = profile.tier === 'famous';

    const getSixChar = (skillId: string | null): string | undefined => {
        if (!skillId) return undefined;
        const v1 = resolveGeneralTacticalEntry(skillId);
        if (!v1) return undefined;
        const cls = EFFECT_TO_SIX_SET[v1.baseEffect] as TacticalSixSet;
        const TAC_MAP: Record<TacticalSixSet, string> = {
            gongzhan: '攻', shengzhan: '胜', dizhan: '敌',
            hunzhan: '混', bingzhan: '并', baizhan: '败',
        };
        return TAC_MAP[cls];
    };

    // [2026-08-06] 局技未分配（undefined）时回落招牌技，与角标 getOwnSixSetSkillId 对齐。
    //   原来直接 `battleOverriddenSkillId ?? null`：援军入场走懒分配、predictedStronger/Weaker
    //   未就绪时该字段停在 undefined，于是引擎照常拿招牌技结算、六计角标也照常显字，
    //   唯独技能卡返回空数组——同一单位「角标有字、卡片空白」。实测见
    //   scratch/verify_defender_tags_missing.mts。
    //   注意 null（技被看破）≠ undefined（没分配）：null 仍走下方 negatedSkillId 分支显示「克夺反」。
    const tacId = unit.battleOverriddenSkillId === undefined
        ? (profile.tacticalSkillId ?? null)
        : unit.battleOverriddenSkillId;
    const tac = tacId ? getTacticalSkillDef(tacId) : null;
    if (tac) {
        tags.push({
            name: tac.displayName,
            effectLabel: formatTacticalEffectLabel(tac),
            isFamous: famous,
            skillType: 'tactical',
            sixSetChar: getSixChar(tacId),
        });
    } else if (tacId) {
        const v1 = resolveGeneralTacticalEntry(tacId);
        if (v1) {
            tags.push({
                name: v1.displayName,
                effectLabel: formatV1NativeTacticalDisplayLabel(v1),
                isFamous: famous,
                skillType: 'tactical',
                sixSetChar: getSixChar(tacId),
            });
        }
    } else if (unit.battleOverriddenSkillId === null && unit.negatedSkillId) {
        // 战术技被对抗系(混战计)看破/夺走 → 显示原技名+「克夺反」
        const neg = getTacticalSkillDef(unit.negatedSkillId);
        const negName = neg ? neg.displayName : resolveGeneralTacticalEntry(unit.negatedSkillId)?.displayName;
        if (negName) {
            tags.push({
                name: negName,
                effectLabel: '克夺反',
                isFamous: famous,
                skillType: 'tactical',
                sixSetChar: getSixChar(unit.negatedSkillId),
            });
        }
    }

    return tags;
}

function formatTacticalEffectLabel(skill: TacticalSkillDef): string {
    switch (skill.effect) {
        case 'ally_power_mult':   return '加己攻';
        case 'enemy_mult_0_8':  return '克夺反';
        case 'ally_add_troops': return '克夺反';
        case 'enemy_sub_troops':return '减敌兵';
        case 'ally_invincible': return '减己损';
        case 'ally_casualty_reduce': return '减己损';
        case 'ally_luck_up':    return '变随机';
        case 'enemy_luck_down': return '变随机';
        case 'ally_luck_lock':  return '变随机';
        case 'ally_recovery':   return '加己攻';
        case 'lose_effect':     return '挽败局';
        case 'ally_elite_casualty': return '减己损';
        case 'enemy_counter':   return '克夺反';
        case 'opening_counter': return '克夺反';
        case 'terrain_counter': return '克夺反';
        case 'ally_recompute':  return '挽败局';
        default: return '';
    }
}

/**
 * v1 原生路径战术技（无 V1_EFFECT_BRIDGE 映射，getTacticalSkillDef 返回 null）的常驻卡片标签。
 * 纯显示用，不参与任何战斗机制——机制仍由原生路径（tryApplyV1OpeningTroop 等）实现。
 */
function formatV1NativeTacticalDisplayLabel(entry: { baseEffect: string; magnitude: number }): string {
    const be = entry.baseEffect ?? '';
    if (be.includes('power_mult')) return '加己攻';
    if (be.includes('enemy_sub_troops') || be.includes('dual_sub_troops')) return '减敌兵';
    if (be.includes('luck')) return '变随机';
    if (be.includes('negate') || be.includes('counter') || be.includes('steal')
        || be.includes('nullify') || be.includes('reflect') || be.includes('cancel_')
        || be.includes('ally_add_troops')) return '克夺反';
    if (be.includes('casualty') || be.includes('post_recovery')) return '减己损';
    if (be.includes('comeback') || be.includes('lose_effect') || be.includes('recompute')
        || be.includes('battle_duration')) return '挽败局';
    return '';
}

/**
 * 名将开局：①②⑤ 改兵力 / 免伤（在掷色前调用一次）
 * v1 兵力系走 resolveOpeningTroopEffect（含条件门控）；旧免伤等未迁移技仍走桥接路径。
 */
export function applyOpeningTacticalPreRoll(
    attackerUnits: IBattleUnit[],
    defenderUnits: IBattleUnit[],
    battleElapsed: number,
    scheduleInvincible: (unit: IBattleUnit, startElapsed: number, durationSec: number) => void,
    triggeredSkillIds: { attacker: Set<string>; defender: Set<string> },
    emitUi: boolean,
    openingUiShown?: { attacker: boolean; defender: boolean },
    opts?: { battleType?: BattleType; terrain?: LandTerrainKind | null },
    attCommander?: IBattleUnit | null,
    defCommander?: IBattleUnit | null,
): void {
    const battleType = opts?.battleType ?? 'field';
    const terrain =
        opts?.terrain ??
        getBattleTerrainKind([...attackerUnits, ...defenderUnits], battleType);

    const markOpeningUiShown = (sideLabel: string) => {
        if (!openingUiShown) return;
        if (sideLabel === '攻方') openingUiShown.attacker = true;
        else openingUiShown.defender = true;
    };

    const buildSideCtx = (
        units: IBattleUnit[],
        opponents: IBattleUnit[],
        isAttacker: boolean,
    ) => {
        const selfTroops = units.reduce((s, u) => s + Math.max(0, u.troops), 0);
        const enemyTroops = opponents.reduce((s, u) => s + Math.max(0, u.troops), 0);
        return buildTacticalConditionContext({
            isFirstSortieSinceDepart: sideIsFirstSortie(units),
            battleType,
            terrain,
            selfTroops,
            enemyTroops,
            selfInitialTroops: selfTroops,
            enemyInitialTroops: enemyTroops,
            selfIsAttacker: isAttacker,
            enemyHasFamousGeneral: sideHasFamousGeneral(opponents),
        });
    };

    const tryApplyV1OpeningTroop = (
        unit: IBattleUnit,
        units: IBattleUnit[],
        opponents: IBattleUnit[],
        sideLabel: string,
        isAttacker: boolean,
        triggered: Set<string>,
    ): boolean => {
        // 用 getActiveTacticalSkillId 而非 profile：尊重对抗系否决(置 null)/夺取(替换)结果
        const activeId = getActiveTacticalSkillId(unit);
        if (!activeId) return false;
        const ctx = buildSideCtx(units, opponents, isAttacker);
        const effect = resolveOpeningTroopEffect(activeId, ctx);
        if (!effect.entry) return false;
        if (triggered.has(effect.entry.id)) return false;

        let logMsg = '';
        let applied = false;
        let selfLossTotal = 0;
        let enemyLossTotal = 0;

        // 双向削兵：先削己再削敌（肉薄骨并）
        if (effect.selfCutMagnitude > 0) {
            selfLossTotal = applyTroopSubToUnits(units, effect.selfCutMagnitude);
            if (selfLossTotal > 0) applied = true;
        }

        if (effect.enemyCutMagnitude > 0) {
            if (!isAttacker) {
                // 守方胜战计: 减敌兵 → 加己兵
                const added = applyTroopAddToUnits(units, effect.enemyCutMagnitude);
                if (added > 0) {
                    applied = true;
                    logMsg = `⚔️ [武将技] ${unit.generalId} 【${effect.entry.displayName}】 ${sideLabel} +${added} 兵（守方加己）`;
                }
            } else {
                // 攻方胜战计: 减敌兵（原有逻辑）
                const oppUnit = findEligibleGeneralUnit(opponents, isAttacker ? defCommander : attCommander);
                const oppActiveId = oppUnit ? getActiveTacticalSkillId(oppUnit) : null;
                const oppCtx = buildSideCtx(opponents, units, !isAttacker);
                const counter = resolveOpeningTroopCutCounter(
                    oppActiveId,
                    effect.enemyCutMagnitude,
                    oppCtx,
                );
                if (counter.selfCutMagnitude > 0) {
                    enemyLossTotal = applyTroopSubToUnits(opponents, counter.selfCutMagnitude);
                }
                if (counter.reflectBackMagnitude > 0) {
                    const reflectLoss = applyTroopSubToUnits(units, counter.reflectBackMagnitude);
                    if (reflectLoss > 0) {
                        selfLossTotal += reflectLoss;
                        applied = true;
                    }
                }
                if (enemyLossTotal > 0) applied = true;
                else if (counter.entry && counter.selfCutMagnitude === 0) applied = true;
            }
        }

        if (effect.allyAddMagnitude > 0) {
            const added = applyTroopAddToUnits(units, effect.allyAddMagnitude);
            if (added > 0) {
                applied = true;
                logMsg = `⚔️ [武将技] ${unit.generalId} 【${effect.entry.displayName}】 ${sideLabel} +${added} 兵`;
            }
        }

        if (!logMsg && applied) {
            if (selfLossTotal > 0 && enemyLossTotal > 0) {
                logMsg = `⚔️ [武将技] ${unit.generalId} 【${effect.entry.displayName}】 ${sideLabel} 自损 ${selfLossTotal} / 削敌 ${enemyLossTotal} 兵`;
            } else if (enemyLossTotal > 0) {
                logMsg = `⚔️ [武将技] ${unit.generalId} 【${effect.entry.displayName}】 ${sideLabel} 削敌 ${enemyLossTotal} 兵`;
            } else if (selfLossTotal > 0) {
                logMsg = `⚔️ [武将技] ${unit.generalId} 【${effect.entry.displayName}】 ${sideLabel} 自损 ${selfLossTotal} 兵`;
            } else {
                logMsg = `⚔️ [武将技] ${unit.generalId} 【${effect.entry.displayName}】 ${sideLabel} 削敌被抵消`;
            }
        }

        if (!applied) return false;

        triggered.add(effect.entry.id);
        gameLog('battle', logMsg);
        if (emitUi) {
            markOpeningUiShown(sideLabel);
            emitTacticalUiV1(unit, effect.entry, sideLabel, {
                uiDelaySec: OPENING_TACTICAL_UI_DELAY_SEC,
            });
        }
        return true;
    };

    const applySide = (
        units: IBattleUnit[],
        opponents: IBattleUnit[],
        sideLabel: string,
        triggered: Set<string>,
        isAttacker: boolean,
    ) => {
        const unit = findEligibleGeneralUnit(units, isAttacker ? attCommander : defCommander);
        if (!unit?.generalId) return;

        if (tryApplyV1OpeningTroop(unit, units, opponents, sideLabel, isAttacker, triggered)) {
            return;
        }

        const skill = getTacticalSkillForTiming(unit, 'opening');
        if (!skill) return;
        if (!canTriggerTactical(skill, triggered)) return;

        let logMsg: string;
        switch (skill.effect) {
            case 'ally_add_troops': {
                const added = applyTroopAddToUnits(units, skill.magnitude);
                if (added <= 0) return;
                logMsg = `⚔️ [武将技] ${unit.generalId} 【${skill.displayName}】 ${sideLabel} +${added} 兵`;
                break;
            }
            case 'enemy_sub_troops': {
                const removed = applyTroopSubToUnits(opponents, skill.magnitude);
                if (removed <= 0) return;
                logMsg = `⚔️ [武将技] ${unit.generalId} 【${skill.displayName}】 ${sideLabel} 削敌 ${removed} 兵`;
                break;
            }
            case 'ally_invincible': {
                // 免伤窗口与脉冲亮相同刻开始（比例延迟），字亮=免伤起，视觉因果一致
                const startAt = battleElapsed + (emitUi ? resolveOpeningUiDelaySec() : 0);
                scheduleInvincible(unit, startAt, skill.magnitude);
                logMsg = `⚔️ [武将技] ${unit.generalId} 【${skill.displayName}】 ${sideLabel} 免伤 ${skill.magnitude} 秒`;
                break;
            }
            case 'ally_casualty_reduce': {
                // 检查 v1 条件：仅条件匹配时才发射脉冲
                const activeId = getActiveTacticalSkillId(unit);
                const v1Entry = activeId ? resolveGeneralTacticalEntry(activeId) : null;
                if (v1Entry) {
                    const condCtx = buildSideCtx(units, opponents, isAttacker);
                    if (!isTacticalSkillActive(v1Entry, condCtx)) return;
                }
                logMsg = `⚔️ [武将技] ${unit.generalId} 【${skill.displayName}】 ${sideLabel} 战中减损生效`;
                break;
            }
            case 'self_casualty_reduce': {
                logMsg = `⚔️ [武将技] ${unit.generalId} 【${skill.displayName}】 ${sideLabel} 减己损 ${(skill.magnitude * 100).toFixed(0)}%`;
                break;
            }
            default:
                return;
        }

        triggered.add(skill.id);
        gameLog('battle', logMsg);
        if (emitUi) {
            markOpeningUiShown(sideLabel);
            emitTacticalUi(unit, skill, sideLabel, {
                uiDelaySec: OPENING_TACTICAL_UI_DELAY_SEC,
            });
        }
    };

    applySide(attackerUnits, defenderUnits, '攻方', triggeredSkillIds.attacker, true);
    applySide(defenderUnits, attackerUnits, '守方', triggeredSkillIds.defender, false);
}

/**
 * 跟拍侧开局战术 + 战略战力乘区（开战掷色）
 */
export function applyGeneralSkillSideRollMultipliers(
    attackerUnits: IBattleUnit[],
    defenderUnits: IBattleUnit[],
    attRoll: number,
    defRoll: number,
    battleType: BattleType,
    options?: {
        emitTacticalUi?: boolean;
        terrain?: LandTerrainKind | null;
        openingUiShown?: { attacker: boolean; defender: boolean };
    },
    attCommander?: IBattleUnit | null,
    defCommander?: IBattleUnit | null,
): { attRoll: number; defRoll: number } {
    const emitUi = options?.emitTacticalUi !== false;
    const terrain =
        options?.terrain ??
        getBattleTerrainKind([...attackerUnits, ...defenderUnits], battleType);
    return applyOpeningTacticalToRolls(
        attackerUnits,
        defenderUnits,
        attRoll,
        defRoll,
        emitUi,
        options?.openingUiShown,
        { battleType, terrain },
        attCommander,
        defCommander,
    );
}

/**
 * 援军编入：名将首次入战补发开局战术 UI（机制已在开战结算）
 */
export function tryEmitOpeningTacticalOnReinforcementJoin(
    joinedUnit: IBattleUnit,
    isAttacker: boolean,
    attackerUnits: IBattleUnit[],
    defenderUnits: IBattleUnit[],
    openingUiShown: { attacker: boolean; defender: boolean },
    pulseSink?: IOpeningPulseSink | null,
    stalemateSkillUiReleased?: boolean,
    selfCommander?: IBattleUnit | null,
    oppCommander?: IBattleUnit | null,
): void {
    if (!canUnitUseGeneralSkills(joinedUnit)) return;
    const sideUnits = isAttacker ? attackerUnits : defenderUnits;
    const eligible = findEligibleGeneralUnit(sideUnits, selfCommander);
    if (eligible?.id !== joinedUnit.id) return;

    const skill = getTacticalSkillForTiming(joinedUnit, 'opening');
    if (!skill) return;

    const shown = isAttacker ? openingUiShown.attacker : openingUiShown.defender;
    if (shown) return;

    if (isAttacker) openingUiShown.attacker = true;
    else openingUiShown.defender = true;

    const sideLabel = isAttacker ? '攻方' : '守方';
    if (pulseSink && !stalemateSkillUiReleased) {
        const trigger: TacticalSkillTrigger = {
            displayName: skill.displayName,
            generalId: joinedUnit.generalId!,
            skillId: skill.id,
            uiDelaySec: OPENING_TACTICAL_UI_DELAY_SEC,
        };
        pulseSink.queueOpeningSkillPulse(trigger, joinedUnit.id);
        gameLog(
            'battle',
            `⚔️ [武将技] ${joinedUnit.generalId} 【${skill.displayName}】 ${sideLabel}（援军入队，相持段亮相）`,
        );
        return;
    }

    emitTacticalUi(joinedUnit, skill, sideLabel, {
        uiDelaySec: OPENING_TACTICAL_UI_DELAY_SEC,
        fixedDelay: true, // 援军将领入场后 3s 内亮相，不等全场时长比例
    });
}

/**
 * 桥接的 v1 opening 强化技（ally_power_mult→ally_mult_1_2）可能带环境条件
 * （battle_field / terrain_* / battle_siege_* 等），旧 def 无法表达。此处按 v1 condition 门控：
 * 条件不满足 → 该桥接技本次不生效。旧 tac 技（无 v1 entry）或 always 一律放行；
 * comeback 类已由 bridgeV1PhaseToTiming 分流到 comeback timing，不进本 opening 路径。
 */
function bridgedOpeningEnhanceActive(
    sideUnits: IBattleUnit[],
    opponentUnits: IBattleUnit[],
    isAttacker: boolean,
    opts?: { battleType?: BattleType; terrain?: LandTerrainKind | null },
    selfCommander?: IBattleUnit | null,
    overrideSelfTroops?: number,
    overrideEnemyTroops?: number,
): boolean {
    const unit = findEligibleGeneralUnit(sideUnits, selfCommander);
    if (!unit?.generalId) return true;
    const tacId = (unit ? getActiveTacticalSkillId(unit) : null);
    if (!tacId) return true;
    const entry = resolveGeneralTacticalEntry(tacId);
    if (!entry || entry.condition === 'always') return true;
    const selfTroops = overrideSelfTroops ?? sideUnits.reduce((s, u) => s + Math.max(0, u.troops), 0);
    const enemyTroops = overrideEnemyTroops ?? opponentUnits.reduce((s, u) => s + Math.max(0, u.troops), 0);
    const ctx = buildTacticalConditionContext({ isFirstSortieSinceDepart: sideIsFirstSortie(sideUnits),
        battleType: opts?.battleType ?? 'field',
        terrain: opts?.terrain ?? null,
        selfTroops,
        enemyTroops,
        selfInitialTroops: selfTroops,
        enemyInitialTroops: enemyTroops,
        selfIsAttacker: isAttacker,
        enemyHasFamousGeneral: sideHasFamousGeneral(opponentUnits),
    });
    return isTacticalSkillActive(entry, ctx);
}

/**
 * 名将开局战术掷色乘区（③ 己×1.2、④ 敌×0.8）
 */
export function applyOpeningTacticalToRolls(
    attackerUnits: IBattleUnit[],
    defenderUnits: IBattleUnit[],
    attRoll: number,
    defRoll: number,
    emitUi = true,
    openingUiShown?: { attacker: boolean; defender: boolean },
    opts?: { battleType?: BattleType; terrain?: LandTerrainKind | null },
    attCommander?: IBattleUnit | null,
    defCommander?: IBattleUnit | null,
): { attRoll: number; defRoll: number; trigger?: TacticalSkillTrigger } {
    let lastTrigger: TacticalSkillTrigger | undefined;

    const markShown = (isAttacker: boolean) => {
        if (!openingUiShown) return;
        if (isAttacker) openingUiShown.attacker = true;
        else openingUiShown.defender = true;
    };

    const applyAllyMult = (
        units: IBattleUnit[],
        opponentUnits: IBattleUnit[],
        roll: number,
        sideLabel: string,
        isAttacker: boolean,
    ): { roll: number; enemyDebuff: number } => {
        const unit = findEligibleGeneralUnit(units, isAttacker ? attCommander : defCommander);
        if (!unit?.generalId) return { roll, enemyDebuff: 1 };
        const skill = getTacticalSkillForTiming(unit, 'opening');
        if (!skill) return { roll, enemyDebuff: 1 };

        if (skill.effect === 'ally_power_mult') {
            if (!bridgedOpeningEnhanceActive(units, opponentUnits, isAttacker, opts, isAttacker ? attCommander : defCommander)) return { roll, enemyDebuff: 1 };
            const selfTroops = units.reduce((s, u) => s + Math.max(0, u.troops), 0);
            const oppTroops = opponentUnits.reduce((s, u) => s + Math.max(0, u.troops), 0);
            let mult = skill.magnitude;
            const oppUnit = findEligibleGeneralUnit(opponentUnits, isAttacker ? defCommander : attCommander);
            const oppActiveId = oppUnit ? getActiveTacticalSkillId(oppUnit) : null;
            // 混战·克/夺（enemy_counter）：否掉本侧加己攻
            if (oppActiveId && mult > 1) {
                const oppSkill = getTacticalSkill(oppUnit!);
                if (oppSkill?.effect === 'enemy_counter') {
                    // 检查本侧是否有混战·反（opening_counter）护盾
                    const selfSkill = getTacticalSkill(unit);
                    if (selfSkill?.effect !== 'opening_counter') {
                        mult = 1;
                        gameLog('battle', `⚔️ [武将技] ${oppUnit!.generalId} 【${oppSkill.displayName}】否掉了${sideLabel}加己攻`);
                    } else {
                        gameLog('battle', `⚔️ [武将技] ${unit.generalId} 【${selfSkill.displayName}】反制，${sideLabel}加己攻保全`);
                    }
                }
            }
            if (oppActiveId && mult > 1) {
                const oppCtx = buildTacticalConditionContext({
                    battleType: opts?.battleType ?? 'field',
                    terrain: opts?.terrain ?? null,
                    selfTroops: oppTroops,
                    enemyTroops: selfTroops,
                    selfInitialTroops: oppTroops,
                    enemyInitialTroops: selfTroops,
                    selfIsAttacker: !isAttacker,
                    enemyHasFamousGeneral: sideHasFamousGeneral(units),
                    isFirstSortieSinceDepart: sideIsFirstSortie(opponentUnits),
                });
                const counter = resolveEnemyTerrainBuffCounter(oppActiveId, mult, oppCtx);
                if (counter.adjustedMult < mult) {
                    mult = counter.adjustedMult;
                    if (counter.entry && oppUnit) {
                        gameLog(
                            'battle',
                            `⛰️ [对抗系] ${oppUnit.generalId} 触发【${counter.entry.displayName}】，压制了${sideLabel}地形优势！`,
                        );
                    }
                }
            }
            if (isAttacker) {
                // 攻方攻战计: 加己攻
                const next = roll * mult;
                gameLog(
                    'battle',
                    `⚔️ [武将技] ${unit.generalId} 【${skill.displayName}】 ${sideLabel}加己攻 ×${parseFloat(mult.toFixed(2))} (${roll.toFixed(0)}→${next.toFixed(0)})`,
                );
                if (emitUi) {
                    markShown(isAttacker);
                    const trigger: TacticalSkillTrigger = {
                        displayName: skill.displayName,
                        generalId: unit.generalId,
                        skillId: skill.id,
                        uiDelaySec: OPENING_TACTICAL_UI_DELAY_SEC,
                    };
                    scheduleOpeningTacticalUi(unit, trigger);
                    lastTrigger = trigger;
                }
                return { roll: next, enemyDebuff: 1 };
            } else {
                // 守方攻战计: 减敌攻
                gameLog(
                    'battle',
                    `⚔️ [武将技] ${unit.generalId} 【${skill.displayName}】 ${sideLabel}减敌攻 ÷${parseFloat(mult.toFixed(2))}`,
                );
                if (emitUi) {
                    markShown(isAttacker);
                    const trigger: TacticalSkillTrigger = {
                        displayName: skill.displayName,
                        generalId: unit.generalId,
                        skillId: skill.id,
                        uiDelaySec: OPENING_TACTICAL_UI_DELAY_SEC,
                    };
                    scheduleOpeningTacticalUi(unit, trigger);
                    lastTrigger = trigger;
                }
                return { roll, enemyDebuff: mult };
            }
        }
        return { roll, enemyDebuff: 1 };
    };

    const applyEnemyDebuff = (
        units: IBattleUnit[],
        opponentRoll: number,
        sideLabel: string,
        isAttacker: boolean,
    ): number => {
        const unit = findEligibleGeneralUnit(units, isAttacker ? attCommander : defCommander);
        if (!unit?.generalId) return opponentRoll;
        const skill = getTacticalSkillForTiming(unit, 'opening');
        if (!skill) return opponentRoll;

        if (skill.effect === 'enemy_mult_0_8') {
            const next = opponentRoll * skill.magnitude;
            gameLog(
                'battle',
                `⚔️ [武将技] ${unit.generalId} 【${skill.displayName}】 ${sideLabel}压制敌战力 ×${skill.magnitude}`,
            );
            if (emitUi) {
                markShown(isAttacker);
                const trigger: TacticalSkillTrigger = {
                    displayName: skill.displayName,
                    generalId: unit.generalId,
                    skillId: skill.id,
                    uiDelaySec: OPENING_TACTICAL_UI_DELAY_SEC,
                };
                scheduleOpeningTacticalUi(unit, trigger);
                lastTrigger = trigger;
            }
            return next;
        }
        // 并战·乱（enemy_luck_down）：随机搅乱对手 roll
        if (skill.effect === 'enemy_luck_down') {
            const variance = skill.magnitude || 1;
            const lo = 0.7, hi = 1.3;
            const r = lo + Math.random() * (hi - lo);
            const next = opponentRoll * r;
            gameLog(
                'battle',
                `⚔️ [武将技] ${unit.generalId} 【${skill.displayName}】 ${sideLabel}搅乱敌运 ×${r.toFixed(2)}`,
            );
            return next;
        }
        return opponentRoll;
    };

    const applyInvRollEdge = (
        units: IBattleUnit[],
        roll: number,
        sideLabel: string,
        isAttacker: boolean,
    ): number => {
        const unit = findEligibleGeneralUnit(units, isAttacker ? attCommander : defCommander);
        if (!unit?.generalId) return roll;
        const skill = getTacticalSkillForTiming(unit, 'opening');
        if (!skill) return roll;
        if (skill.effect !== 'ally_invincible' || !skill.rollEdge) return roll;

        const next = roll * skill.rollEdge;
        gameLog(
            'battle',
            `⚔️ [武将技] ${unit.generalId} 【${skill.displayName}】 ${sideLabel}掷点 ×${skill.rollEdge} (${roll.toFixed(0)}→${next.toFixed(0)})`,
        );
        return next;
    };

    const attAlly = applyAllyMult(attackerUnits, defenderUnits, attRoll, '攻方', true);
    const defAlly = applyAllyMult(defenderUnits, attackerUnits, defRoll, '守方', false);
    let outAtt = attAlly.roll / defAlly.enemyDebuff;  // 守方攻战计减敌攻
    let outDef = defAlly.roll;
    outDef = applyEnemyDebuff(attackerUnits, outDef, '攻方', true);
    outAtt = applyEnemyDebuff(defenderUnits, outAtt, '守方', false);
    outAtt = applyInvRollEdge(attackerUnits, outAtt, '攻方', true);
    outDef = applyInvRollEdge(defenderUnits, outDef, '守方', false);

    // 三势适性：势×局 开战战力系数（造势顺风↑ / 逆势逆风↑提翻盘机会；初值待模拟器调 APTITUDE_POWER_MULT）
    outAtt *= getAptitudePowerMult(attackerUnits, defenderUnits, attCommander);
    outDef *= getAptitudePowerMult(defenderUnits, attackerUnits, defCommander);

    // 第5环·攻防风格（attackStyle → 攻/守角色系数）
    const attGen = findEligibleGeneralUnit(attackerUnits, attCommander);
    const defGen = findEligibleGeneralUnit(defenderUnits, defCommander);
    outAtt *= getAttackStylePowerMult(attGen, true);
    outDef *= getAttackStylePowerMult(defGen, false);

    // 第6环·名将光环（tier='famous' ×1.30，普将 ×1.00）
    outAtt *= getFamousGeneralMult(attGen);
    outDef *= getFamousGeneralMult(defGen);

    // 第7环·精锐光环（T0–T4 阶梯）
    const attEliteUnit = findEligibleGeneralUnit(attackerUnits, attCommander);
    const defEliteUnit = findEligibleGeneralUnit(defenderUnits, defCommander);
    outAtt *= (attEliteUnit ? getElitePowerMult(attEliteUnit) : 1);
    outDef *= (defEliteUnit ? getElitePowerMult(defEliteUnit) : 1);

    // 第8环·玩家官阶（玩家入伍的军团整体战力 × 官阶乘数 1.1~1.5）
    outAtt *= getPlayerHostPowerMult(attackerUnits);
    outDef *= getPlayerHostPowerMult(defenderUnits);

    return { attRoll: outAtt, defRoll: outDef, trigger: lastTrigger };
}

/** 逆局战术（达到 COMEBACK_TROOP_THRESHOLD 后按当前局技触发） */
export function tryApplyComebackTacticalForSide(
    sideUnits: IBattleUnit[],
    opponentUnits: IBattleUnit[],
    sideTotalTroops: number,
    sideInitialTroops: number,
    sideLabel: string,
    ctx: ComebackTacticalContext,
    selfCommander?: IBattleUnit | null,
    oppCommander?: IBattleUnit | null,
): boolean {
    const unit = findEligibleGeneralUnit(sideUnits, selfCommander);
    if (!unit?.generalId) return false;

    const v1 = resolveGeneralTacticalEntry((unit ? getActiveTacticalSkillId(unit) : null) ?? '');
    if (v1?.phase === 'mid_battle_comeback' && v1.baseEffect === 'recompute_comeback') {
        const threshold = v1.comebackThreshold ?? COMEBACK_TROOP_THRESHOLD;
        if (sideInitialTroops <= 0 || sideTotalTroops > sideInitialTroops * threshold) {
            return false;
        }
        if (ctx.triggeredSkillIds.has(v1.id)) return false;
        ctx.triggeredSkillIds.add(v1.id);
        gameLog(
            'battle',
            `⚔️ [战术技·逆局] ${unit.generalId} 【${v1.displayName}】 ${sideLabel} 重算强弱（兵力≤${(threshold * 100).toFixed(0)}%）`,
        );
        ctx.onSidesChanged({ ownerSkill: !!v1.ownerGeneralId });
        if (ctx.emitUi) {
            emitTacticalUiV1(unit, v1, sideLabel, { immediate: true });
        }
        return true;
    }

    if (!sideMeetsComebackThreshold(sideTotalTroops, sideInitialTroops)) return false;
    const skill = getTacticalSkillForTiming(unit, 'comeback');
    if (!skill) return false;
    if (!canTriggerTactical(skill, ctx.triggeredSkillIds)) return false;

    let applied = false;

    switch (skill.effect) {
        case 'ally_add_troops': {
            const added = applyTroopAddToUnits(sideUnits, skill.magnitude, { openingCap: sideInitialTroops });
            if (added <= 0) return false;
            ctx.triggeredSkillIds.add(skill.id);
            applied = true;
            gameLog(
                'battle',
                `⚔️ [武将技·逆局] ${unit.generalId} 【${skill.displayName}】 ${sideLabel} +${added} 兵（兵力≤${COMEBACK_TROOP_THRESHOLD * 100}%）`,
            );
            ctx.onSidesChanged();
            break;
        }
        case 'enemy_sub_troops': {
            const removed = applyTroopSubToUnits(opponentUnits, skill.magnitude);
            if (removed <= 0) return false;
            ctx.triggeredSkillIds.add(skill.id);
            applied = true;
            gameLog(
                'battle',
                `⚔️ [武将技·逆局] ${unit.generalId} 【${skill.displayName}】 ${sideLabel} 削敌 ${removed} 兵`,
            );
            ctx.onSidesChanged();
            break;
        }
        case 'ally_invincible': {
            ctx.triggeredSkillIds.add(skill.id);
            applied = true;
            ctx.scheduleInvincible(unit, ctx.battleElapsed, skill.magnitude);
            gameLog(
                'battle',
                `⚔️ [武将技·逆局] ${unit.generalId} 【${skill.displayName}】 ${sideLabel} 免伤 ${skill.magnitude} 秒`,
            );
            break;
        }
        case 'ally_power_mult':
        case 'enemy_mult_0_8':
            ctx.triggeredSkillIds.add(skill.id);
            applied = true;
            gameLog(
                'battle',
                `⚔️ [武将技·逆局] ${unit.generalId} 【${skill.displayName}】 ${sideLabel} 战力乘区生效`,
            );
            ctx.onSidesChanged();
            break;
        default:
            return false;
    }

    if (applied && ctx.emitUi) {
        emitTacticalUi(unit, skill, sideLabel, { immediate: true });
    }
    return applied;
}

/** 逆局 ⑧⑨⑩：对已触发的乘区/免伤技能做掷色修正（在 onSidesChanged 内调用） */
export function applyComebackRollMultipliersForSide(
    sideUnits: IBattleUnit[],
    opponentUnits: IBattleUnit[],
    sideRoll: number,
    opponentRoll: number,
    triggeredSkillIds: Set<string>,
    selfCommander?: IBattleUnit | null,
): { sideRoll: number; opponentRoll: number } {
    const unit = findEligibleGeneralUnit(sideUnits, selfCommander);
    if (!unit?.generalId) return { sideRoll, opponentRoll };
    const skill = getTacticalSkillForTiming(unit, 'comeback');
    if (!skill || !triggeredSkillIds.has(skill.id)) return { sideRoll, opponentRoll };

    if (skill.effect === 'ally_power_mult') {
        return { sideRoll: sideRoll * skill.magnitude, opponentRoll };
    }
    if (skill.effect === 'enemy_mult_0_8') {
        return { sideRoll, opponentRoll: opponentRoll * skill.magnitude };
    }
    if (skill.effect === 'ally_invincible' && skill.rollEdge) {
        return { sideRoll: sideRoll * skill.rollEdge, opponentRoll };
    }
    return { sideRoll, opponentRoll };
}

/**
 * 整编归伍（全员通用系统技，静默不飘字）：胜方战后收编败军。
 * rate = 以少胜多 ? 30% : 15%（敌开战总兵为基数），全侧按存活军团兵力分摊，逐军团封顶 maxTroops。
 * 须在战后恢复之后调用，作为收编与统一封顶的最后一步。
 */
export function applyPostBattleConscription(
    winnerSurvivingUnits: IBattleUnit[],
    loserInitialTotalTroops: number,
    isUnderdogWin: boolean,
): number {
    const alive = winnerSurvivingUnits.filter((u) => u.troops > 0);
    if (alive.length === 0) return 0;

    const rate = isUnderdogWin
        ? CONSCRIPT_DEFEATED_SKILL.underdogRate
        : CONSCRIPT_DEFEATED_SKILL.baseRate;
    const pool = Math.floor(Math.max(0, loserInitialTotalTroops) * rate);
    const denom = alive.reduce((s, u) => s + u.troops, 0) || 1;

    let added = 0;
    for (const u of alive) {
        const share = pool > 0 ? Math.floor(pool * (u.troops / denom)) : 0;
        const before = u.troops;
        // min(…, maxTroops)：收编不突破军团上限；share=0 时仍执行封顶
        u.setTroops(Math.min(u.troops + share, u.maxTroops));
        added += u.troops - before;
    }
    return added;
}

/**
 * 开战判定：对抗系否决/夺取技能
 */
export function applySkillCountersToUnits(
    attackerUnits: IBattleUnit[],
    defenderUnits: IBattleUnit[],
    battleType: BattleType,
    terrain: LandTerrainKind | null,
    attCommander?: IBattleUnit | null,
    defCommander?: IBattleUnit | null,
): void {
    const attUnit = findEligibleGeneralUnit(attackerUnits, attCommander);
    const defUnit = findEligibleGeneralUnit(defenderUnits, defCommander);

    const attSkillId = attUnit ? getActiveTacticalSkillId(attUnit) : null;
    const defSkillId = defUnit ? getActiveTacticalSkillId(defUnit) : null;

    if (!attSkillId && !defSkillId) return;

    const attTroops = attackerUnits.reduce((s, u) => s + Math.max(0, u.troops), 0);
    const defTroops = defenderUnits.reduce((s, u) => s + Math.max(0, u.troops), 0);

    const attCtx = buildTacticalConditionContext({
        battleType, terrain,
        selfTroops: attTroops, enemyTroops: defTroops,
        selfInitialTroops: attTroops, enemyInitialTroops: defTroops,
        selfIsAttacker: true,
        enemyHasFamousGeneral: sideHasFamousGeneral(defenderUnits),
        isFirstSortieSinceDepart: sideIsFirstSortie(attackerUnits),
    });

    const defCtx = buildTacticalConditionContext({
        battleType, terrain,
        selfTroops: defTroops, enemyTroops: attTroops,
        selfInitialTroops: defTroops, enemyInitialTroops: attTroops,
        selfIsAttacker: false,
        enemyHasFamousGeneral: sideHasFamousGeneral(attackerUnits),
        isFirstSortieSinceDepart: sideIsFirstSortie(defenderUnits),
    });

    const attCounter = resolveSkillCountersForSide(attSkillId, attCtx);
    const defCounter = resolveSkillCountersForSide(defSkillId, defCtx);

    // Defender counters attacker
    if (defCounter.isNegated && attUnit) {
        attUnit.negatedSkillId = attSkillId;
        attUnit.battleOverriddenSkillId = null;
        if (defCounter.isStolen && defUnit) {
            defUnit.stolenSkillId = attSkillId;
        }
        gameLog('battle', `⚔️ [对抗系] ${defUnit?.generalId} 触发【${defCounter.entry?.displayName}】，看破了攻方战术技！`);
        if (defUnit && defCounter.entry) {
            emitTacticalUiV1(defUnit, defCounter.entry, '守方');
        }
    }

    // Attacker counters defender
    if (attCounter.isNegated && defUnit) {
        defUnit.negatedSkillId = defSkillId;
        defUnit.battleOverriddenSkillId = null;
        if (attCounter.isStolen && attUnit) {
            attUnit.stolenSkillId = defSkillId;
        }
        gameLog('battle', `⚔️ [对抗系] ${attUnit?.generalId} 触发【${attCounter.entry?.displayName}】，看破了守方战术技！`);
        if (attUnit && attCounter.entry) {
            emitTacticalUiV1(attUnit, attCounter.entry, '攻方');
        }
    }
}
