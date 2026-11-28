import { firstChronicleEvent, isChronicleActive } from './ChronicleDirector';
import { gameLog } from '../../utils/GameLogger';

/**
 * 🔴 [2026-11-14 / 2026-11-25] 编年史全自动开场（模式一：单骑入世 · 边走边讲）
 * 不跨区跳切镜头：开局镜头直接锁在**君士坦丁堡城东官道**上的玩家单骑
 * （出生据点见 `PLAYER_START_CITY_ID`／`PLAYER_START_OFFSET`；开播前 5 秒原地完成整幅视口渲染）。
 * 开播解开暂停瞬间，居鲁士二世拔营出征、玩家自君士坦丁堡附近官道策马东行追赶，趁赶路先念本段总起开篇词，
 * 念完无缝接上首战《帕萨尔加德之战》战略播报 → 会合入伍 → 抵达山隘进战术战场念战术播报。
 */
export const CHRONICLE_OPENING_PROLOGUE =
    '公元前六世纪中叶，天下旧邦渐露疲态。米底王阿斯提阿格斯治下贵族离心，吕底亚、巴比伦与埃及各自守成，希腊诸邦散处爱琴海隅，中原晋楚亦争盟未息。正值四方相持之际，伊朗高原南麓的波斯却在居鲁士二世手中悄然聚拢诸部、蓄势待起。公元前五五〇年秋，高原风云骤紧，米底与波斯之间战端将启。';

/** 开局初始暂停窗内按住首场发令，防止 tick 提前解开暂停与自动开播冲突 */
let bootHold = false;
/** 是否待在首场战略播报前并入单骑入世开篇词（单局一次性消费） */
let prologuePending = false;

/** 装填编年史单骑入世开场（新开历史模式时调用） */
export function armChronicleOpening(currentlyPaused = true): void {
    bootHold = currentlyPaused;
    prologuePending = true;
}

/** 开播解开暂停时释放开局发令闸；若本次确实从锁态释放则返回 true */
export function releaseChronicleOpeningBootHold(): boolean {
    if (!bootHold) return false;
    bootHold = false;
    return true;
}

/** 取消或作废未消费的开场状态（读档、切离历史模式、中止行程时调用） */
export function cancelChronicleOpening(): void {
    bootHold = false;
    prologuePending = false;
}

/** 开播前暂停期内阻止首场提前起兵与提前解暂停 */
export function isChronicleOpeningBlocking(): boolean {
    return bootHold && isChronicleActive();
}

/** 首场开念时一次性取出总起开篇词（非首场或已消费返回 null） */
export function consumeChronicleOpeningPrologue(battleId?: string): string | null {
    if (!prologuePending || !isChronicleActive()) return null;
    const first = firstChronicleEvent();
    if (!first) {
        prologuePending = false;
        return null;
    }
    if (battleId !== undefined && first.battle?.battleId !== battleId) {
        prologuePending = false;
        return null;
    }
    prologuePending = false;
    gameLog('expedition', '[编年史] 单骑入世开篇词并入首场播报');
    return CHRONICLE_OPENING_PROLOGUE;
}
