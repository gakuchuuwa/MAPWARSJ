/** 世界推演标记可随时间轴回退，其他模式的战斗记录独立保留。 */
const worldFields = new Set<string>();
const foughtBattlefieldIds = new Set<string>();

export function battlefieldVisible(id: string, scriptYear: number, gateYear: number | null): boolean {
    return gateYear === null || gateYear > scriptYear || isBattlefieldFought(id);
}

/** 打完通知（图层订阅后重绘） */
const listeners = new Set<(id: string) => void>();

/** 标记某战场「战斗已结束」→ 允许显示形态 */
export function markBattlefieldFought(battlefieldId: string, world = false): void {
    const isNew = !isBattlefieldFought(battlefieldId);
    (world ? worldFields : foughtBattlefieldIds).add(battlefieldId);
    if (isNew) {
        for (const cb of listeners) cb(battlefieldId);
    }
}

/** 某战场这一带是否已开打（战后显示形态） */
export function isBattlefieldFought(battlefieldId: string): boolean {
    return worldFields.has(battlefieldId) || foughtBattlefieldIds.has(battlefieldId);
}

export function clearWorldBattlefields(): void {
    if (!worldFields.size) return;
    const first = worldFields.values().next().value!;
    worldFields.clear();
    for (const cb of listeners) cb(first);
}

/** 订阅「战场打完」（返回退订函数） */
export function onBattlefieldFought(cb: (battlefieldId: string) => void): () => void {
    listeners.add(cb);
    return () => listeners.delete(cb);
}

/** 仅供测试/重开一局：清空 */
export function resetBattlefieldState(): void {
    worldFields.clear();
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
