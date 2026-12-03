/**
 * 战场显示状态（全局单例）。
 *
 * 🔴 [2026-12-03 主人定「战场据点有两种显示方式，1是战后显示，2是年代显示」]
 *   战场（`src/data/Battlefields.ts` 里的 `bf_*`，单独存表）到年份显示地名；形态（拒马/尸体/骨骸…）：
 *   ① 战后显示＝本模块记的「这一带已开打」；② 年代显示＝发生年的次年起（`BattlefieldLayer` 按年份判，不经本模块）。
 *
 * 写入：`GameAppCombatHooks` onBattleStart（任何模式，在战场 25km 内开打即标记，2026-12-01 主人定「触发战斗后显示」）；
 *       `HistoricalEventManager`（旧剧本战斗结束时也标记）。
 * 读取：`src/map/BattlefieldLayer.ts`（未打完 → 只画地名；打完 → 画形态）。
 *
 * ⚠️ 历史教训：本模块原先存的是「`battlefield: true` 的**据点 id**」，
 *    因为那会儿战场还混在 `cities_v2` 里。战场独立成 `bf_*` 之后，
 *    这里存的是**战场 id**，与据点再无关系。
 */

/** 已打完、允许显示形态的战场 id */
const foughtBattlefieldIds = new Set<string>();

/** 打完通知（图层订阅后重绘） */
const listeners = new Set<(id: string) => void>();

/** 标记某战场「战斗已结束」→ 允许显示形态 */
export function markBattlefieldFought(battlefieldId: string): void {
    const isNew = !foughtBattlefieldIds.has(battlefieldId);
    foughtBattlefieldIds.add(battlefieldId);
    if (isNew) {
        for (const cb of listeners) cb(battlefieldId);
    }
}

/** 某战场这一带是否已开打（战后显示形态） */
export function isBattlefieldFought(battlefieldId: string): boolean {
    return foughtBattlefieldIds.has(battlefieldId);
}

/** 订阅「战场打完」（返回退订函数） */
export function onBattlefieldFought(cb: (battlefieldId: string) => void): () => void {
    listeners.add(cb);
    return () => listeners.delete(cb);
}

/** 仅供测试/重开一局：清空 */
export function resetBattlefieldState(): void {
    foughtBattlefieldIds.clear();
}

/**
 * 🔴 [2026-09-14 主人报障「玩家面板中没有战役名称，应该是XXX战役」]
 *    当前正在打的那场战役的名字（如「格拉尼库斯河战役」）。
 *    开战时由 HistoricalEventManager 设上，打完清掉；13 顶部的玩家面板读它来显示。
 *    乱斗里的普通遭遇战没有战役名，此时恒为 null，面板照旧不显示。
 */
let activeBattleTitle: string | null = null;

export function setActiveBattleTitle(title: string | null): void {
    activeBattleTitle = title;
}

export function getActiveBattleTitle(): string | null {
    return activeBattleTitle;
}
