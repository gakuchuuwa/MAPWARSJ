/**
 * TargetEvaluator — 军团打哪座城，AI 军团与玩家随军同一套（2026-12-28 主人「怎么真实，合理怎么弄」）
 *
 * 从军团最近的自家据点算起，只看眼前打得到的敌城（路上隔着别的敌城的，得先打前面那座），
 * 近的、守军弱的先打；差不多的随机挑一座。不看文化，不看方向，不另设规矩。
 */
import { City } from '../types/core';
import { GameConfig } from '../config/GameConfig';
import { roadRegistry } from '../core/RoadRegistry';

export interface TargetScore {
    targetId: string;
    /** 难度＝路程 ×（1＋守军÷我军），越小越值得打 */
    score: number;
    distanceKm: number;
}

export class TargetEvaluator {
    /** 眼前打得到的敌城，难度从低到高。明显打不过的不列，除非只剩它们。 */
    public static rank(
        factionId: string,
        fromCityId: string,
        cities: readonly City[],
        myTroops: number,
        excludeIds?: ReadonlySet<string>,
    ): TargetScore[] {
        if (!fromCityId || !roadRegistry.isInitialized()) return [];
        const hero = (globalThis as any).window?.game?.playerHero;
        const owner = new Map(cities.map((c) => [c.id, c.factionId]));
        const frontier = roadRegistry.getFrontierCityIds(fromCityId, (id) => owner.has(id) && owner.get(id) !== factionId);
        const km = roadRegistry.getRoadDistancesKmFrom(fromCityId);
        const enemies = cities.filter((c) =>
            c.factionId !== factionId && km.has(c.id) && !excludeIds?.has(c.id) && !hero?.isAlliedPair?.(c.factionId, factionId));

        let pool = enemies.filter((c) => frontier.has(c.id));
        // 挡在前面的城刚打平或正在冷却：绕过去打后面的
        if (pool.length === 0) pool = enemies;
        // 「打不打得过」闸门（2026-08-12 主人批准）
        const beatable = pool.filter((c) => c.troops <= myTroops * GameConfig.AI.ENEMY_STRENGTH_MAX_RATIO);
        if (beatable.length > 0) pool = beatable;

        return pool.map((c) => {
            const distanceKm = km.get(c.id)!;
            return { targetId: c.id, distanceKm, score: distanceKm * (1 + c.troops / Math.max(1, myTroops)) };
        }).sort((a, b) => a.score - b.score);
    }

    /** 难度差不多的（最低的 1.5 倍以内）随机挑一座 */
    public static pickTarget(...args: Parameters<typeof TargetEvaluator.rank>): TargetScore | null {
        const ranked = TargetEvaluator.rank(...args);
        const near = ranked.filter((s) => s.score <= ranked[0].score * 1.5);
        return near[Math.floor(Math.random() * near.length)] ?? null;
    }
}
