/**
 * LegionBehaviors.ts
 *
 * 军团 AI 行为树节点（收复发出点 → 附近敌军团追击 → 推进锚点方向池抽签 → 沿路推进 → 攻城）
 *
 * 普通军团：
 *   · 本城正被攻城（真打起来的攻城战）且仍属己方 → 回援守城（reinforceHome）。
 *     仅「非战斗状态」的军团回援（交战中不脱离；排队攻城算在路上，可回）；敌军仅在途/迫近不触发。
 *   · 本城已失守（易主）→ 强制回师收复（HasTarget/FindTarget 内的 resolveRecaptureTarget，所有军团一致）
 *   · 否则 → 先扫附近敌军团（野战追击）→ 无则推进锚点**方向池**抽签
 *     （每条直连道路各取该方向最近 1 座敌城；无直连/无方向敌城才回退「全局最近 3」，见 TargetEvaluator）
 *     【2026-08-06】途中改追击只**挂起**攻城目标（不清 strategicTargetCityId），
 *     追击结束/失败后恢复原城，禁止半路失忆重抽导致折返。
 *     ⚠️ 这里说的是【优先级顺序】，不是【发生频率】。追击半径只有
 *        HUNT_ENEMY_LEGION_RADIUS = 0.8°(≈89km)，圈内多数时候没有敌军团，
 *        所以实机约 90% 的战斗是攻城战、野战很少。
 */

import { BTNode, BTStatus, BTContext, Condition, Action, Sequence, Selector } from './BehaviorTree';
import { gameLog } from '../../utils/GameLogger';
import {
    btLog,
    clearHuntTarget,
    clearStrategicTarget,
    formatTargetLabel,
    getStrategicTargetArmyId,
    getStrategicTargetId,
    getStrategicTargetKey,
    markTargetCooldown,
    setStrategicArmyTarget,
    setStrategicTarget,
} from './BtDecisionLog';
import { TargetEvaluator } from '../TargetEvaluator';
import {
    getArmyOriginCityId,
    isHomeCityLost,
    resolveForwardAnchor,
    resolveRecaptureTarget,
} from '../TargetAnchorResolver';
import { GameConfig } from '../../config/GameConfig';
import { getEuclideanDistance } from '../../core/DistanceUtils';
import { clampCityTroops } from '../../config/CityConfig';
import { roadRegistry } from '../../roads/RoadRegistry';
import { isGeneralOnStage, isGeneralPastCentenarianAge } from '../../data/generalOnStage';
import { getGeneralCulture } from '../../data/GeneralCulture';
import { shouldGeneralWaitInCityForFirstBattle } from '../../data/GeneralFirstBattles';
import type { Army } from '../../legion/Army';

// =====================
// 条件检查节点
// =====================

/**
 * 交战中（铁律 1：绝不脱离）。根节点第一位，故每帧必跑——顺带给野战对手的冷却续期。
 *
 * [2026-08-06] 续期是必需的，不是顺手：FAILED_TARGET_COOLDOWN_MS 只有 12s，
 * 双将野战 30s+（见 memory: battle-duration-two-band），开战时盖一次章仗还没打完就过期，
 * 脱战瞬间 HasTarget 又会挑中同一支残兵接着追，挂起的攻城目标被无限期拖着。
 * 每帧续期 ⇒ 冷却实际从**脱战那刻**开始算 12s，够军团重新上路。
 */
function settleEngagedHuntTarget(ctx: BTContext): void {
    const huntId = getStrategicTargetArmyId(ctx);
    if (huntId) {
        ctx.postBattleFoeArmyId = huntId;
        markTargetCooldown(ctx, `army:${huntId}`, 'field_battle_engaged');
        clearHuntTarget(ctx);
        ctx.army.clearSavedMarchState?.();
        ctx.army.setTargetCity(null);
    }
    const foe = ctx.postBattleFoeArmyId;
    if (foe) markTargetCooldown(ctx, `army:${foe}`, 'field_battle_engaged');
}

export const IsInCombat = new Condition('IsInCombat', (ctx) => {
    if (!ctx.army.getIsInCombat()) {
        if (!ctx.army.isPostBattleResting?.()) {
            ctx.postBattleFoeArmyId = null; // 脱战且休整结束：停止续期
        }
        return false;
    }
    settleEngagedHuntTarget(ctx);
    return true;
});

export const IsPostBattleResting = new Condition('IsPostBattleResting', (ctx) => {
    if (!(ctx.army.isPostBattleResting?.() ?? false)) return false;
    settleEngagedHuntTarget(ctx);
    return true;
});

/**
 * 🔴 [2026-10-21 主人报「子受卡住不能动了」] 老家「算自己人」的势力：
 * 历史模式军团随武将换了势力（子受＝商，出身朝歌时朝歌已归周 → 出身势力＝周）。
 * 老家后来回到**武将自己的势力**手里（妇好收复朝歌＝商），也算没丢；
 * 旧口径只认出身势力 → 判「老家失守」去收复一座己方城，到了打不了、走了又折回，原地打转。
 */
function homeOwnerFactionOf(army: BTContext['army'], cityManager: BTContext['cityManager']): string {
    const homeId = getArmyOriginCityId(army);
    const owner = homeId ? cityManager.getCity(homeId)?.factionId : undefined;
    return owner === army.getFactionId() ? owner : army.getHomeFactionId();
}

/**
 * 本城告急：正被攻城（仍我方，需回援）或已失守（需收复）。
 * 「正被攻城」取严格口径（isCityBeingSieged，真打起来才算；在途/迫近不算）。
 * 用于让「排队攻城干等」的军团在老家有事时立刻退出排队，回援/收复不受距离限制。
 */
function homeNeedsHelp(ctx: BTContext): boolean {
    const homeId = getArmyOriginCityId(ctx.army);
    if (!homeId) return false;
    // 已失守 → 收复（判据统一走 isHomeCityLost，勿再内联手写）
    // 🔴 [2026-10-20] 老家判定看出身势力（历史模式王离出长安是秦军，长安仍属唐 ≠ 失守）
    if (isHomeCityLost(homeId, homeOwnerFactionOf(ctx.army, ctx.cityManager), ctx.cityManager)) return true;
    return ctx.legionManager.isCityBeingSieged(homeId);                   // 仍我方且正被攻城 → 回援（在途/迫近不算）
}

/**
 * 第三方攻城排队中：原地待命，不打断（等战斗结束后再重新评估目标）。
 * 例外：本城告急（被攻打/已失守）→ 立即退出排队让位给回援/收复（铁律：多远都得回来）。
 * 退出排队走 dequeueArmyFromThirdPartyWaiters（重置战斗态、清碰撞、触发 onSiegeComplete 防卡队列）。
 */
export const IsWaitingSiege = new Condition('IsWaitingSiege', (ctx) => {
    if (!ctx.legionManager.isArmyWaitingSiege(ctx.army.id)) return false;
    if (homeNeedsHelp(ctx)) {
        ctx.legionManager.dequeueArmyFromThirdPartyWaiters(ctx.army.id);
        return false; // 退出排队，交由 reinforceHome（回援）或 attackSequence（收复）接手
    }
    return true;
});

/** 从 LegionManager 按 id 取现役军团（无 getArmy API 时线性扫） */
function findArmyById(ctx: BTContext, armyId: string): Army | null {
    const armies: Army[] | undefined = ctx.legionManager?.getArmies?.();
    if (!armies) return null;
    return armies.find((a) => a.id === armyId) ?? null;
}

/** 直连道路最大追击半径（度，约 165km，覆盖常规城间直连道路，排除跨洋特长航线） */
const CONNECTED_ROAD_HUNT_MAX_RADIUS = 1.5;

/** 本军所在路网位置：最近接路据点、是否我方据点、该据点的直连邻城。每次索敌只算一次。 */
interface StandRoadInfo {
    cityId: string;
    isOwn: boolean;
    neighbors: Set<string>;
}

function getStandRoadInfo(ctx: BTContext): StandRoadInfo | undefined {
    const myPos = ctx.army.getPosition();
    const cityId = roadRegistry.getNearestCityId(myPos.lat, myPos.lng);
    if (!cityId) return undefined;
    const city = ctx.cityManager.getCity(cityId);
    return {
        cityId,
        isOwn: !!city && city.factionId === ctx.army.getFactionId(),
        neighbors: new Set(roadRegistry.getConnectedCities(cityId)),
    };
}

/**
 * 敌军团是否「近处且连着路」——是则先打军团、后打据点，不受行军走廊夹角/城距过滤。
 * 🔴 [2026-11-04 主人令「不要同屏很近还连着路，明明有军团，却还去攻击据点……应该先打军团，军团是动的。
 *     不要A军在前面打，D军在后面捡漏，A军也不知道回头」]（取代 2026-08-06 走廊过滤对这类敌军的拦截）
 * 判据：
 * ① 寻敌半径内，且敌军在本军最近据点的直连道路上、或敌军最近据点就是本军最近据点 / 其直连邻城；
 * ② 本军站在我方据点（如刚攻下的 B）时放宽到 CONNECTED_ROAD_HUNT_MAX_RADIUS：
 *    敌军正来打该据点、或在该据点的直连道路上（D 军来捡漏 B）。
 */
function isEnemyOnConnectedRoad(
    myPos: { lat: number; lng: number },
    ePos: { lat: number; lng: number },
    enemy: Army,
    stand: StandRoadInfo | undefined,
): boolean {
    if (!stand) return false;
    const d = getEuclideanDistance(myPos, ePos);
    if (d <= GameConfig.AI.HUNT_ENEMY_LEGION_RADIUS) {
        if (roadRegistry.findConnectedRoadNeighborForPoint(stand.cityId, ePos, 0.25)) return true;
        const eNear = roadRegistry.getNearestCityId(ePos.lat, ePos.lng);
        if (eNear && (eNear === stand.cityId || stand.neighbors.has(eNear))) return true;
    }
    if (stand.isOwn && d <= CONNECTED_ROAD_HUNT_MAX_RADIUS) {
        if (enemy.getTargetCity()?.id === stand.cityId) return true;
        if (roadRegistry.findConnectedRoadNeighborForPoint(stand.cityId, ePos, 0.25)) return true;
    }
    return false;
}

/**
 * 解析沿路追击 enemy 时的行军目标据点：
 * - 若敌军最近据点与我军最近据点不同，直接朝敌军最近据点行军；
 * - 若双方最近据点都是同一座城 B（如 A 军刚攻下 B 据点，D 军正沿某条连接道路逼近 B 且已过半程），
 *   不能往 B 自己寻路（起点=终点会原地不动），必须取 D 军所在直连道路的对端据点迎头出击。
 */
function resolveHuntMarchCityId(ctx: BTContext, enemy: Army): string | undefined {
    const myPos = ctx.army.getPosition();
    const ePos = enemy.getPosition();
    const myNearCityId = roadRegistry.getNearestCityId(myPos.lat, myPos.lng);
    const eNearCityId = roadRegistry.getNearestCityId(ePos.lat, ePos.lng);

    if (eNearCityId && eNearCityId !== myNearCityId) {
        return eNearCityId;
    }

    const sharedCityId = eNearCityId ?? myNearCityId;
    if (!sharedCityId) return undefined;

    const sharedCity = ctx.cityManager.getCity(sharedCityId);
    const enemyRoad = roadRegistry.findConnectedRoadNeighborForPoint(sharedCityId, ePos, 0.35);
    if (enemyRoad) {
        if (sharedCity) {
            const myRoad = roadRegistry.findConnectedRoadNeighborForPoint(sharedCityId, myPos, 0.35);
            const myDistToCity = getEuclideanDistance(myPos, {
                lat: sharedCity.latitude,
                lng: sharedCity.longitude,
            });
            const enemyDistToCity = getEuclideanDistance(ePos, {
                lat: sharedCity.latitude,
                lng: sharedCity.longitude,
            });
            // 双方在同一条直连道路上，且敌军比我军更靠近 B 城（敌军在我军与 B 城之间）→ 掉头回 B 城迎击
            if (
                myRoad &&
                myRoad.neighborCityId === enemyRoad.neighborCityId &&
                myDistToCity > enemyDistToCity &&
                myDistToCity > SIEGE_REACH_RADIUS
            ) {
                return sharedCityId;
            }
        }
        return enemyRoad.neighborCityId;
    }

    const enemyTargetId = enemy.getTargetCity()?.id;
    if (enemyTargetId && enemyTargetId !== sharedCityId) {
        return enemyTargetId;
    }
    const enemyOriginId = getArmyOriginCityId(enemy);
    if (enemyOriginId && enemyOriginId !== sharedCityId) {
        return enemyOriginId;
    }

    // 兜底：在 sharedCityId 的直连邻城中，挑离敌军坐标最近的一座作为迎击方向
    const neighbors = roadRegistry.getConnectedCities(sharedCityId);
    let bestNeighbor: string | undefined;
    let bestDist = Infinity;
    for (const nbId of neighbors) {
        const nb = ctx.cityManager.getCity(nbId);
        if (!nb) continue;
        const d = getEuclideanDistance(ePos, { lat: nb.latitude, lng: nb.longitude });
        if (d < bestDist) {
            bestDist = d;
            bestNeighbor = nbId;
        }
    }
    return bestNeighbor ?? sharedCityId;
}

/** 追击目标是否仍有效；有效时刷新黑板坐标。失效时只清追击、保留挂起攻城目标。 */
function refreshHuntArmyTarget(ctx: BTContext): Army | null {
    const huntId = getStrategicTargetArmyId(ctx);
    if (!huntId) return null;
    const enemy = findArmyById(ctx, huntId);
    const abandonR = GameConfig.AI.HUNT_ENEMY_LEGION_ABANDON_RADIUS;
    if (
        !enemy ||
        enemy.isDestroyed ||
        enemy.getTroops() <= 0 ||
        enemy.getFactionId() === ctx.army.getFactionId()
    ) {
        markTargetCooldown(ctx, `army:${huntId}`, 'hunt_invalid');
        clearHuntTarget(ctx);
        ctx.army.stopMovement?.(false);
        return null;
    }
    // 🔴 [2026-11-09 主人令「只找交战中的，不要找移动中的」] 追到一半对方已脱战（又走起来了）就不追了
    if (!isEnemyFightingMyFaction(enemy, ctx.army.getFactionId())) {
        markTargetCooldown(ctx, `army:${huntId}`, 'hunt_left_combat');
        clearHuntTarget(ctx);
        ctx.army.stopMovement?.(false);
        return null;
    }
    const myPos = ctx.army.getPosition();
    const ePos = enemy.getPosition();
    const isFollowedTarget = enemy === ctx.legionManager?.getFollowedLegion?.();
    const onConnectedRoad = isEnemyOnConnectedRoad(myPos, ePos, enemy, getStandRoadInfo(ctx));
    if (!isFollowedTarget && !onConnectedRoad && getEuclideanDistance(myPos, ePos) > abandonR) {
        markTargetCooldown(ctx, `army:${huntId}`, 'hunt_out_of_range');
        clearHuntTarget(ctx);
        ctx.army.stopMovement?.(false);
        return null;
    }

    // 若追击对象正在攻打某座非己方城池，直接转为攻打该城（走第三方攻城排队坐收渔翁之利）
    const siegeCityId = ctx.legionManager?.getActiveSiegeCityIdForArmy?.(enemy);
    if (siegeCityId) {
        const siegeCity = ctx.cityManager.getCity(siegeCityId);
        if (siegeCity && siegeCity.factionId !== ctx.army.getFactionId()) {
            setStrategicTarget(ctx, siegeCity.id, { lat: siegeCity.latitude, lng: siegeCity.longitude });
            // 🔴 [2026-11-04 修颤抖] 转攻城后必须把这支敌军拉黑一阵：否则同一 tick HasTarget 落到城目标，
            //    pickNearbyEnemyLegion（直连道路例外）又把它挑回来改追 → 追击 → 又转攻城……
            //    每帧 stopMovement + 重新寻路，军团原地颤抖、镜头跟着让据点也抖。
            markTargetCooldown(ctx, `army:${huntId}`, 'hunt_to_siege');
            clearHuntTarget(ctx);
            ctx.army.stopMovement?.(false);
            return null;
        }
    }

    // 对方交战中 → 打不起来，只能等残局。计时防止永久趴窝：
    // HoldForFieldContact 会 stopMovement 并返回 SUCCESS，行为树不再往下走攻城分支，
    // 而对方若在攻城则既不会被打死也不会跑出放弃半径，没有别的出口。
    if (enemy.getIsInCombat?.()) {
        const now = performance.now();
        if (ctx.huntBlockedSinceMs === null) {
            ctx.huntBlockedSinceMs = now;
        } else if (now - ctx.huntBlockedSinceMs > GameConfig.AI.HUNT_BLOCKED_TIMEOUT_MS) {
            btLog(
                ctx,
                `hunt_blocked_timeout:${huntId}`,
                `[AI] ${ctx.army.name} 等【${enemy.name}】脱战超时，放弃追击改打据点`,
            );
            markTargetCooldown(ctx, `army:${huntId}`, 'hunt_blocked_timeout');
            clearHuntTarget(ctx);
            ctx.army.stopMovement?.(false);
            return null;
        }
    } else {
        ctx.huntBlockedSinceMs = null; // 对方脱战，卡住计时清零
    }

    ctx.targetPosition = { lat: ePos.lat, lng: ePos.lng };
    return enemy;
}

/**
 * 冷却名单：过期项顺手清理。
 * 【务必共用】HasTarget 的「途中改追击」和 FindTarget 的「选目标」必须用同一份名单——
 * 2026-08-05 修：HasTarget 那侧原先传 `new Set()`（等于没有冷却），
 * 于是 hunt_blocked_timeout 刚把打不动的敌军拉黑、下一 tick 就又被追回去，
 * 军团被一支交战中的敌军永久钉住、45 秒空转一轮，几乎不再攻城。
 */
function buildExcludeTargetIds(ctx: BTContext): Set<string> {
    const now = performance.now();
    const excludeTargetIds = new Set<string>();
    const lastDrawCityId = (ctx.army as any).lastDrawCityId as string | undefined;
    if (lastDrawCityId) {
        excludeTargetIds.add(lastDrawCityId);
    }
    // 🔴 [2026-10-20 主人令「历史模式，出城的军团是真归秦了，但长安这座城本身仍属唐国」]
    //    军团真实势力随武将、与出身势力不同时，老家据点（仍属出身势力）不许当成敌城去打。
    const originId = getArmyOriginCityId(ctx.army);
    const homeFaction = ctx.army.getHomeFactionId();
    if (originId && homeFaction !== ctx.army.getFactionId()) {
        if (ctx.cityManager.getCity(originId)?.factionId === homeFaction) excludeTargetIds.add(originId);
    }
    for (const [targetId, failedAt] of ctx.recentFailedTargets.entries()) {
        if (now - failedAt <= FAILED_TARGET_COOLDOWN_MS) {
            excludeTargetIds.add(targetId);
        } else {
            ctx.recentFailedTargets.delete(targetId);
        }
    }
    return excludeTargetIds;
}

/**
 * 🔴 [2026-11-09 主人令「改成只找交战中的」] 这支敌军是否**正在和我方势力交战**。
 *    只找交战中的、不追移动中的；而且对手必须是我方——援军编入（BattleReinforcementPoll）只认同势力，
 *    敌军若在跟第三方打，我方赶过去也编不进去，只会站在旁边等到 hunt_blocked_timeout。
 */
function isEnemyFightingMyFaction(other: Army, myFaction: string): boolean {
    if (!other.getIsInCombat?.()) return false;
    const cs = typeof window !== 'undefined' ? (window as any).game?.combatSystem : null;
    if (!cs) return false;
    for (const bf of cs.getActiveBattleFields?.() ?? []) {
        if (!bf.hasParticipant(other.id)) continue;
        const otherIsAtt = bf.getAttackerUnits().some((u: { id: string }) => u.id === other.id);
        const oppFaction: string = otherIsAtt ? bf.getDefenderFactionId() : bf.getAttackerFactionId();
        const oppUnits: { factionId?: string | null }[] = otherIsAtt ? bf.getDefenderUnits() : bf.getAttackerUnits();
        if (oppFaction === myFaction || oppUnits.some((u) => u.factionId === myFaction)) return true;
    }
    for (const b of cs.getActiveBattles?.() ?? []) {
        if (b.attacker?.id === other.id && b.defender?.factionId === myFaction) return true;
        if (b.defender?.id === other.id && b.attacker?.factionId === myFaction) return true;
    }
    return false;
}

/**
 * 在寻敌半径内找最近可野战敌军团（排除冷却中的目标）。
 * 🔴 [2026-11-09] 只找正在和我方交战的敌军（见 isEnemyFightingMyFaction），移动中的一律不追。
 * 收复本城优先于本函数；本函数优先于方向池抽签。
 */
function pickNearbyEnemyLegion(
    ctx: BTContext,
    excludeTargetIds: Set<string>,
    corridorTarget?: { latitude: number; longitude: number },
    connectedOnly = false,
): Army | null {
    const huntR = GameConfig.AI.HUNT_ENEMY_LEGION_RADIUS;
    const myPos = ctx.army.getPosition();
    const myFaction = ctx.army.getFactionId();
    const myTroops = Math.max(1, ctx.army.getTroops());

    // 同屏优先锁定跟随军团（同屏保底刷出、或选新目标时与跟随军团同屏）
    if (!corridorTarget) {
        const followed = ctx.legionManager?.getFollowedLegion?.();
        if (
            followed &&
            followed !== ctx.army &&
            !followed.isDestroyed &&
            followed.getTroops() > 0 &&
            followed.getFactionId() !== myFaction &&
            isEnemyFightingMyFaction(followed, myFaction) &&
            !excludeTargetIds.has(`army:${followed.id}`) &&
            followed.getTroops() <= myTroops * GameConfig.AI.ENEMY_STRENGTH_MAX_RATIO
        ) {
            const spawnedInVp = !!(ctx.army as { spawnedInViewport?: boolean }).spawnedInViewport;
            const bounds = typeof window !== 'undefined'
                ? (window as any).game?.map?.getLeafletMap?.()?.getBounds?.()
                : null;
            const fPos = followed.getPosition();
            const bothInVp = !!bounds && bounds.contains([myPos.lat, myPos.lng]) && bounds.contains([fPos.lat, fPos.lng]);
            if (spawnedInVp || bothInVp) {
                return followed;
            }
        }
    }

    const registry = ctx.legionManager?.getSpatialRegistry?.();
    if (!registry?.getArmiesInRadius) return null;

    // 只有站在我方据点（如刚攻下的 B）时才放宽扫描圈，平时仍按 huntR
    const stand = getStandRoadInfo(ctx);
    const scanR = stand?.isOwn ? Math.max(huntR, CONNECTED_ROAD_HUNT_MAX_RADIUS) : huntR;
    const nearby: Army[] = registry.getArmiesInRadius(myPos.lat, myPos.lng, scanR);
    let best: Army | null = null;
    let bestDist = Infinity;
    let bestOnConnectedRoad = false;

    for (const other of nearby) {
        if (!other || other === ctx.army || other.isDestroyed || other.getTroops() <= 0) continue;
        if (other.getFactionId() === myFaction) continue;
        const key = `army:${other.id}`;
        if (excludeTargetIds.has(key)) continue;
        if (!isEnemyFightingMyFaction(other, myFaction)) continue;

        // 「打不打得过」闸门（2026-08-12）：修前只判死没死/同不同阵营/距离，
        // 5 千残兵会去追 3 万大军 —— 追击的前提本来就是我打得过。
        // 只挡**主动挑衅**；被动接敌、收复不走这条路径，不受影响。
        if (other.getTroops() > myTroops * GameConfig.AI.ENEMY_STRENGTH_MAX_RATIO) {
            btLog(
                ctx,
                `skip_hunt_strong:${other.id}`,
                `[AI] ${ctx.army.name}(${myTroops}) 打不过敌军【${other.name}】(${other.getTroops()})，不追`,
            );
            continue;
        }

        const ePos = other.getPosition();
        const d = getEuclideanDistance(myPos, ePos);
        const onConnectedRoad = isEnemyOnConnectedRoad(myPos, ePos, other, stand);
        if (d > huntR && !onConnectedRoad) continue;
        if (connectedOnly && !onConnectedRoad) continue;
        // 打断路径的走廊过滤（2026-08-06 P2）：侧翼/身后/城后面的敌军不打断攻城。
        // 🔴 身后例外（2026-09-04 主人「前面的舰队应该掉头攻击后面的舰队」）：
        //    敌人在行军方向「身后」（与目标城方向夹角 >90°）且不绕远路（≤城距）时应掉头迎战，
        //    不能背着敌军赶路——否则身前先到、追兵贴脸的观感就是「蠢」。
        //    侧翼(45~90°)仍排除，保留 P2 的「拉扯」保护；贴身(<0.3°)源自 2026-09-02 仍放行。
        // 🔴 直连道路例外（2026-11-04 主人「应该先消灭能连接道路的出征军团呀」）：
        //    近处且连着路的敌方出征军团（见 isEnemyOnConnectedRoad），一律优先消灭，不受走廊夹角与城距限制。
        if (corridorTarget && !onConnectedRoad && !isEnemyInMarchCorridor(myPos, ePos, corridorTarget)) {
            const angleDeg = directionAngleDeg(myPos, ePos, corridorTarget);
            const isBehind = angleDeg > 90;
            const close = d <= GameConfig.AI.HUNT_CLOSE_EXCEPTION_RADIUS;
            // 距离目标城太远：仍按走廊排除（不绕远路，贴身例外除外）
            const cityDist = getEuclideanDistance(myPos, {
                lat: corridorTarget.latitude,
                lng: corridorTarget.longitude,
            });
            const tooFar = d > cityDist * GameConfig.AI.HUNT_MAX_DETOUR_RATIO;
            if ((!isBehind || tooFar) && !close) {
                btLog(
                    ctx,
                    `skip_hunt:${other.id}`,
                    `[AI] ${ctx.army.name} 0.8° 内敌军【${other.name}】不在行军走廊，不打断攻城`
                );
                continue;
            }
            // 身后且不绕远路 / 贴身：放行（掉头迎战），不 skip
        }
        // 直连道路上的出征敌军优先于普通圈内敌军；同级取距离最近者
        if (
            (onConnectedRoad && !bestOnConnectedRoad) ||
            (onConnectedRoad === bestOnConnectedRoad && d < bestDist)
        ) {
            bestOnConnectedRoad = onConnectedRoad;
            bestDist = d;
            best = other;
        }
    }
    return best;
}

/**
 * 追击对象的老家（出发据点）：仍是敌城、不在冷却、不是刚打平的城才算；
 * 否则退到「离敌军最近的路网城」（即追击路线的终点），同样要求是敌城。
 */
function resolveHuntHomeCity(
    ctx: BTContext,
    enemy: Army,
    excludeTargetIds: Set<string>,
    lastDrawCityId: string | undefined,
) {
    const myFaction = ctx.army.getFactionId();
    const originId = getArmyOriginCityId(ctx.army);
    const myStyle = getGeneralCulture(ctx.army.generalId) ?? (originId ? ctx.cityManager.getCity(originId)?.buildingStyle : undefined);
    const hasUnunifiedSameCulture = !!myStyle && ctx.cityManager.getCities().some(
        (c: { id: string; factionId?: string; buildingStyle?: string }) =>
            c.factionId !== myFaction && c.buildingStyle === myStyle && !excludeTargetIds.has(c.id) && c.id !== lastDrawCityId,
    );
    const ePos = enemy.getPosition();
    const candidates = [getArmyOriginCityId(enemy), roadRegistry.getNearestCityId(ePos.lat, ePos.lng)];
    for (const id of candidates) {
        if (!id || id === lastDrawCityId || excludeTargetIds.has(id)) continue;
        const city = ctx.cityManager.getCity(id);
        if (!city || city.factionId === myFaction) continue;
        if (hasUnunifiedSameCulture && city.buildingStyle !== myStyle) continue;
        return city;
    }
    return null;
}

/**
 * 「攻城途中被拉走」的量化诊断（2026-08-06）—— **只测量，不改行为**。
 *
 * 主人 2026-08-06 拍板：P2 收紧追击触发**暂不做**，先实机取数。理由是 P0 挂起落地后
 * 「拉扯」已从 bug 降级为观感取舍，没实测数据就调阈值属盲调
 * （见 memory: claims-need-measurement）。故此处只往 retarget_hunt 日志里补两个数：
 *   detour  = 敌军离我 ÷ 目标城离我。>1 表示为了这一架，绕的路比剩下的正事还长。
 *   offset  = 敌军离我多少公里（偏离量）。
 * 攒够几局后按 detour 分布再决定要不要设门槛、门槛设在哪 —— 那时才有依据。
 */
function measureHuntDetour(
    ctx: BTContext,
    targetCity: { latitude: number; longitude: number },
    enemy: Army,
): { detour: number; offsetKm: number } {
    const myPos = ctx.army.getPosition();
    const toEnemy = getEuclideanDistance(myPos, enemy.getPosition());
    const toCity = getEuclideanDistance(myPos, {
        lat: targetCity.latitude,
        lng: targetCity.longitude,
    });
    return { detour: toCity > 0 ? toEnemy / toCity : Infinity, offsetKm: toEnemy * 111 };
}

/**
 * 追击走廊判据（2026-08-06 P2 主人拍板实装）：只有挡在行军方向上的敌军才值得打断攻城。
 * 两个条件同时满足：
 *   ① 敌距 ≤ 城距 × HUNT_MAX_DETOUR_RATIO —— 不追比目标城还远的（城后面/绕远路）；
 *   ② 「我→敌」与「我→城」方向夹角 ≤ HUNT_CORRIDOR_HALF_ANGLE_DEG —— 侧翼（~90°）/身后（>90°）排除。
 * 注：用 lat/lng 欧氏近似算夹角，追击半径 0.8° 内误差可忽略（与 getEuclideanDistance 同口径）。
 */
export function isEnemyInMarchCorridor(
    myPos: { lat: number; lng: number },
    ePos: { lat: number; lng: number },
    cityPos: { latitude: number; longitude: number },
): boolean {
    const toCityLat = cityPos.latitude - myPos.lat;
    const toCityLng = cityPos.longitude - myPos.lng;
    const toEnemyLat = ePos.lat - myPos.lat;
    const toEnemyLng = ePos.lng - myPos.lng;
    const cityDist = Math.hypot(toCityLat, toCityLng);
    const enemyDist = Math.hypot(toEnemyLat, toEnemyLng);
    if (cityDist < 1e-9 || enemyDist < 1e-9) return false;

    // ① 不绕远路：敌军不得比目标城更远
    if (enemyDist > cityDist * GameConfig.AI.HUNT_MAX_DETOUR_RATIO) return false;

    // ② 方向夹角
    const cosAngle = (toCityLat * toEnemyLat + toCityLng * toEnemyLng) / (cityDist * enemyDist);
    const angleDeg = (Math.acos(Math.min(1, Math.max(-1, cosAngle))) * 180) / Math.PI;
    return angleDeg <= GameConfig.AI.HUNT_CORRIDOR_HALF_ANGLE_DEG;
}

/**
 * 我军→敌军 与 我军→目标城 的方向夹角（度）。0=正前方、90=正侧翼、180=正后方。
 * 与 isEnemyInMarchCorridor 同口径（lat/lng 欧氏近似，0.8° 内误差可忽略）。
 */
function directionAngleDeg(
    myPos: { lat: number; lng: number },
    ePos: { lat: number; lng: number },
    targetPos: { latitude: number; longitude: number },
): number {
    const toTargetLat = targetPos.latitude - myPos.lat;
    const toTargetLng = targetPos.longitude - myPos.lng;
    const toEnemyLat = ePos.lat - myPos.lat;
    const toEnemyLng = ePos.lng - myPos.lng;
    const targetDist = Math.hypot(toTargetLat, toTargetLng);
    const enemyDist = Math.hypot(toEnemyLat, toEnemyLng);
    if (targetDist < 1e-9 || enemyDist < 1e-9) return 0;
    const cosAngle = (toTargetLat * toEnemyLat + toTargetLng * toEnemyLng) / (targetDist * enemyDist);
    return (Math.acos(Math.min(1, Math.max(-1, cosAngle))) * 180) / Math.PI;
}

export const HasTarget = new Condition('HasTarget', (ctx) => {
    if ((ctx.army as { __scriptPinned?: boolean }).__scriptPinned) {
        return false;
    }
    if (
        !ctx.army.isScriptArmy &&
        !ctx.army.scriptMarchExempt &&
        shouldGeneralWaitInCityForFirstBattle(ctx.army.generalId, getArmyOriginCityId(ctx.army))
    ) {
        clearStrategicTarget(ctx);
        ctx.army.setTargetCity(null);
        ctx.army.stopMovement?.();
        return false;
    }
    if (!ctx.army.isScriptArmy && !ctx.army.scriptMarchExempt && (!ctx.army.generalId || !isGeneralOnStage(ctx.army.generalId))) {
        clearStrategicTarget(ctx);
        ctx.army.setTargetCity(null);
        ctx.army.stopMovement?.();
        ctx.army.weakCheckAfterBattle = true;
        return false;
    }

    const myFaction = ctx.army.getFactionId();
    const lastDrawCityId = (ctx.army as any).lastDrawCityId as string | undefined;
    if ((ctx.army as any).needsRetargetAfterDraw) {
        (ctx.army as any).needsRetargetAfterDraw = false;
        if (lastDrawCityId) {
            markTargetCooldown(ctx, lastDrawCityId, 'siege_draw_retarget');
        }
        const prevStrategicId = getStrategicTargetId(ctx);
        if (prevStrategicId && prevStrategicId !== lastDrawCityId) {
            markTargetCooldown(ctx, prevStrategicId, 'siege_draw_retarget');
        }
        ctx.army.lastLostTargetCityId = undefined;
        clearStrategicTarget(ctx);
        ctx.army.setTargetCity(null);
        ctx.army.stopMovement?.();
        return false;
    }

    {
        const originCityId = getArmyOriginCityId(ctx.army) ?? '';
        const recaptureId = resolveRecaptureTarget(homeOwnerFactionOf(ctx.army, ctx.cityManager), originCityId, ctx.cityManager);

        if (recaptureId && recaptureId !== lastDrawCityId) {
            const strategicId = getStrategicTargetId(ctx);
            const huntId = getStrategicTargetArmyId(ctx);
            if (strategicId !== recaptureId || huntId) {
                const prevKey = getStrategicTargetKey(ctx);
                if (prevKey) {
                    markTargetCooldown(ctx, prevKey, 'capital_recapture');
                }
                clearStrategicTarget(ctx);
                ctx.army.setTargetCity(null);
                // 目标确实变了：立即停步，让 FindTarget 马上改道收复，别走完旧路径（2026-08-05）
                ctx.army.stopMovement?.();
                
                // 已经清空了目标，必须返回 false 让行为树进入 FindTarget 重新寻找路径
                return false;
            }
            // 目标已是收复城 → 保持（true），不再每帧进 FindTarget 重复决策
            // [2026-08-05] 修复：原无条件 return false + FindTarget 无 stopMovement，
            // 本城失守时军团会先走完旧目标剩余路程才回头（延误收复）。
            return true;
        }
    }

    // 追击敌军团：仍有效则保持；已结束则落入下方，恢复挂起的攻城目标（勿直接 return false 进 FindTarget）
    if (getStrategicTargetArmyId(ctx)) {
        if (refreshHuntArmyTarget(ctx)) return true;
        // 追击已清：继续检查挂起的据点目标
    }

    const strategicId = getStrategicTargetId(ctx);
    if (!strategicId) return false;

    if (lastDrawCityId && strategicId === lastDrawCityId) {
        markTargetCooldown(ctx, strategicId, 'siege_draw_retarget');
        ctx.army.lastLostTargetCityId = undefined;
        clearStrategicTarget(ctx);
        ctx.army.setTargetCity(null);
        ctx.army.stopMovement?.();
        return false;
    }

    const city = ctx.cityManager.getCity(strategicId);
    if (!city || city.factionId === ctx.army.getFactionId()) {
        if (strategicId) {
            markTargetCooldown(ctx, strategicId, 'friendly_or_missing');
            btLog(
                ctx,
                `friendly_or_missing:${strategicId}`,
                `[AI] ${ctx.army.name} 目标【${city ? city.name : strategicId}】已失效（${
                    city ? '被己方占领' : '不存在'
                }），冷却后重抽`,
            );
        }
        // [2026-08-20 规则 3.6] 记下刚失效的这座城，供紧接着的 FindTarget 继承原方向重抽
        //   —— 本来奔那个方向走了一半，别当场调头往回走（主人：「刚路过己方据点又掉头，怪别扭」）。
        ctx.army.lastLostTargetCityId = strategicId;
        clearStrategicTarget(ctx);
        ctx.army.setTargetCity(null);
        // 目标已失效：立即停步，别继续冲向已变友军/消失的旧城（2026-08-05）
        ctx.army.stopMovement?.();
        return false;
    }

    // 关键：已锁定据点时 EnsureTarget 不会再进 FindTarget，同屏新刷敌军团会被无视。
    // 非收复的攻城途中，若寻敌半径内出现可打敌军团 → 挂起城目标并立刻改追（城 id 保留，勿 stopMovement 空窗卡死）。
    // 目标城正处于攻城战中（前去坐收渔翁之利）→ 保持向该城进军，不被途中其他野战目标拉走
    // 🔴 [2026-11-04] 但近处连着路的敌军团照样先打（「明明有军团，却还去攻击据点」不现实）
    const targetBeingSieged = ctx.legionManager.isCityBeingSieged(city.id);
    const nearbyEnemy = pickNearbyEnemyLegion(ctx, buildExcludeTargetIds(ctx), city, targetBeingSieged);
    if (!nearbyEnemy && targetBeingSieged) {
        return true;
    }
    // 🔴 [2026-11-04 修颤抖] 该敌军正在攻城：追它等于去那座城（refreshHuntArmyTarget 会立刻转回攻城）。
    //    就是本目标城 → 保持原路进军；是别的非己方城 → 直接改打那座城，不经过「追击」中转。
    const enemySiegeCityId = nearbyEnemy ? ctx.legionManager.getActiveSiegeCityIdForArmy?.(nearbyEnemy) : null;
    if (enemySiegeCityId) {
        if (enemySiegeCityId === city.id) return true;
        const siegeCity = ctx.cityManager.getCity(enemySiegeCityId);
        if (siegeCity && siegeCity.factionId !== ctx.army.getFactionId()) {
            setStrategicTarget(ctx, siegeCity.id, { lat: siegeCity.latitude, lng: siegeCity.longitude });
            ctx.army.setTargetCity(null);
            ctx.army.stopMovement?.(false);
            return true;
        }
        // 正在打我方城：照旧追击（refreshHuntArmyTarget 不会转攻城，不会来回切）
    }
    if (nearbyEnemy) {
        const ePos = nearbyEnemy.getPosition();
        // 只测不拦（P2 待实机取数后再定，见 measureHuntDetour）
        const { detour, offsetKm } = measureHuntDetour(ctx, city, nearbyEnemy);
        btLog(
            ctx,
            `retarget_hunt:${nearbyEnemy.id}`,
            `[AI] ${ctx.army.name} 途中发现敌军【${nearbyEnemy.name}】，暂停攻城【${city.name}】改追击` +
                `（偏离 ${offsetKm.toFixed(0)} km，detour=${detour.toFixed(2)}）`,
        );
        setStrategicArmyTarget(ctx, nearbyEnemy.id, { lat: ePos.lat, lng: ePos.lng });
        ctx.army.setTargetCity(null);
        ctx.army.stopMovement?.(false);
        // 沿路追击：若敌我最近据点同为 B 城，取敌军所在直连道路的对端据点迎头出击（永不离开道路）
        const huntCityId = resolveHuntMarchCityId(ctx, nearbyEnemy);
        if (huntCityId) {
            ctx.legionManager.moveLegionToCity(ctx.army, huntCityId);
        }
        return true;
    }

    return true;
});

export const IsMoving = new Condition('IsMoving', (ctx) => !ctx.army.isIdle());

const SIEGE_REACH_RADIUS = GameConfig.SIEGE.COMBAT_RADIUS + 0.1;
/** 与 LegionFieldBattle 接触半径一致：追到此距离内等碰撞开战 */
/**
 * 锚点切换滞回带（乘在 HOME_ANCHOR_TROOP_THRESHOLD 上）。
 * 上阈 1.1 = 2.2 万才切前线锚点，下阈 0.9 = 掉到 1.8 万才切回老家锚点。
 * 中间 1.8~2.2 万维持原状 —— 行军减兵的抖动不足以让战役方向翻转。
 */
const ANCHOR_HYSTERESIS_HI = 1.1;
const ANCHOR_HYSTERESIS_LO = 0.9;

const FIELD_HUNT_CONTACT_RADIUS = 0.2;
const FAILED_TARGET_COOLDOWN_MS = GameConfig.AI.FAILED_TARGET_COOLDOWN_MS;
const MOVE_FAILURE_LOG_COOLDOWN_MS = 10_000;

function markMoveFailure(ctx: BTContext, targetId: string, reason: string) {
    markTargetCooldown(ctx, targetId, reason);
    const logKey = `${ctx.army.id}:${targetId}:${reason}`;
    const now = performance.now();
    const last = ctx.moveFailureLogCooldown.get(logKey) ?? 0;
    if (now - last >= MOVE_FAILURE_LOG_COOLDOWN_MS) {
        const name = formatTargetLabel(ctx.cityManager, targetId);
        btLog(ctx, `fail:${targetId}`, `[AI] ${ctx.army.name} 无法进攻【${name}】（${reason}，冷却 ${FAILED_TARGET_COOLDOWN_MS / 1000}s）`, true);
        ctx.moveFailureLogCooldown.set(logKey, now);
    }
}

function resolveSiegeCity(ctx: BTContext) {
    return (
        ctx.army.getTargetCity() ||
        (getStrategicTargetId(ctx) ? ctx.cityManager.getCity(getStrategicTargetId(ctx)!) : null)
    );
}

export const IsNearTarget = new Condition('IsNearTarget', (ctx) => {
    // 追击军团：近到野战接触半径即可（开战由 LegionManager 碰撞触发）
    if (getStrategicTargetArmyId(ctx)) {
        const enemy = refreshHuntArmyTarget(ctx);
        if (!enemy) return false;
        const dist = getEuclideanDistance(ctx.army.getPosition(), enemy.getPosition());
        return dist <= FIELD_HUNT_CONTACT_RADIUS;
    }
    const target = resolveSiegeCity(ctx);
    if (!target || target.factionId === ctx.army.getFactionId()) return false;
    const lastDrawCityId = (ctx.army as any).lastDrawCityId as string | undefined;
    if (lastDrawCityId && target.id === lastDrawCityId) return false;
    const armyPos = ctx.army.getPosition();
    const dist = getEuclideanDistance(armyPos, { lat: target.latitude, lng: target.longitude });
    return dist <= SIEGE_REACH_RADIUS;
});

// =====================
// 动作节点
// =====================

export const FindTarget = new Action('FindTarget', (ctx) => {
    if ((ctx.army as { __scriptPinned?: boolean }).__scriptPinned) {
        return BTStatus.FAILURE;
    }
    if (
        !ctx.army.isScriptArmy &&
        !ctx.army.scriptMarchExempt &&
        shouldGeneralWaitInCityForFirstBattle(ctx.army.generalId, getArmyOriginCityId(ctx.army))
    ) {
        return BTStatus.FAILURE;
    }
    // 🔴 [2026-10-18 主人定「没有5000兵，不能出征」「没有武将不能出兵」] 兵力不足 5000 或无在场武将的非剧本军团不许再选新目标出征，转入撤退解散
    // 🔴 [2026-11-10 主人令「到年纪的武将改为，等军团完全被打败了，再退场」] 已到退场年纪仍在场领兵的武将，不因兵力不足 5000 撤退解散，一直打到军团完全战败为止
    const pastAgeKeepFighting = isGeneralPastCentenarianAge(ctx.army.generalId);
    if (
        !ctx.army.isScriptArmy &&
        !ctx.army.scriptMarchExempt &&
        ((!pastAgeKeepFighting && ctx.army.getTroops() < GameConfig.LEGION.DISBAND_TROOP_THRESHOLD) || !ctx.army.generalId || !isGeneralOnStage(ctx.army.generalId))
    ) {
        ctx.army.weakCheckAfterBattle = true;
        return BTStatus.FAILURE;
    }

    // 🔴 [2026-09-11 主人定「不交战」] 剧本行军豁免军团**不自行寻找目标**：
    //    它的去向由剧本导演（`HistoricalEventManager`）决定，不许行为树给它抽签攻城/追击。
    if (ctx.army.scriptMarchExempt) return BTStatus.FAILURE;

    const myFaction = ctx.army.getFactionId();
    const excludeTargetIds = buildExcludeTargetIds(ctx);
    const lastDrawCityId = (ctx.army as any).lastDrawCityId as string | undefined;

    const originCityId = getArmyOriginCityId(ctx.army);
    if (!originCityId) {
        btLog(ctx, 'no_home', `[AI] ${ctx.army.name} 无出发点，无法选进攻目标`, true);
        return BTStatus.FAILURE;
    }

    {
        const recaptureId = resolveRecaptureTarget(homeOwnerFactionOf(ctx.army, ctx.cityManager), originCityId, ctx.cityManager);
        if (recaptureId && recaptureId !== lastDrawCityId && !excludeTargetIds.has(recaptureId)) {
            const recaptureCity = ctx.cityManager.getCity(recaptureId);
            if (!recaptureCity) {
                return BTStatus.FAILURE;
            }
            setStrategicTarget(ctx, recaptureId, {
                lat: recaptureCity.latitude,
                lng: recaptureCity.longitude,
            });
            // 停掉旧目标残留路径，立即改道收复（2026-08-05）
            ctx.army.stopMovement?.();
            btLog(
                ctx,
                `recapture:${recaptureId}`,
                `[AI] ${ctx.army.name} 收复本军出发点【${recaptureCity.name}】`
            );
            return BTStatus.SUCCESS;
        }
    }

    // ① 先找附近敌军团（野战追击）；无则再选据点
    //    注意：这是优先级不是频率 —— 半径 0.8°(≈89km) 内多数时候没有敌军团，
    //    实机约 90% 的战斗是攻城战（见 AGENTS.md「战斗构成：90% 是攻城战」）。
    const nearbyEnemy = pickNearbyEnemyLegion(ctx, excludeTargetIds);
    (ctx.army as { spawnedInViewport?: boolean }).spawnedInViewport = false;
    if (nearbyEnemy) {
        const siegeCityId = ctx.legionManager?.getActiveSiegeCityIdForArmy?.(nearbyEnemy);
        const siegeCity = siegeCityId ? ctx.cityManager.getCity(siegeCityId) : undefined;
        if (siegeCity && siegeCity.factionId !== myFaction && siegeCity.id !== lastDrawCityId && !excludeTargetIds.has(siegeCity.id)) {
            setStrategicTarget(ctx, siegeCity.id, { lat: siegeCity.latitude, lng: siegeCity.longitude });
            clearHuntTarget(ctx);
            ctx.army.setTargetCity(null);
            ctx.army.stopMovement?.();
            btLog(
                ctx,
                `opportunistic:${siegeCity.id}`,
                `[AI] ${ctx.army.name} 趁【${nearbyEnemy.name}】攻打【${siegeCity.name}】，前往坐收渔翁之利`
            );
            return BTStatus.SUCCESS;
        }
        const ePos = nearbyEnemy.getPosition();
        // 🔴 [2026-10-30 主人令「打赢接着打」] 无城目标时起的追击，把对方老家挂起为城目标：
        //    追击路线本就通往对方所在那一带，观众看到的是「去打 A 城」；
        //    旧代码只记追击不记城，野战一赢就失忆、方向池重抽，改打别处。
        const huntHome = resolveHuntHomeCity(ctx, nearbyEnemy, excludeTargetIds, lastDrawCityId);
        if (huntHome) {
            setStrategicTarget(ctx, huntHome.id, { lat: huntHome.latitude, lng: huntHome.longitude });
        }
        setStrategicArmyTarget(ctx, nearbyEnemy.id, { lat: ePos.lat, lng: ePos.lng });
        ctx.army.setTargetCity(null);
        // 停掉旧目标残留路径，立即改追（2026-08-05）
        ctx.army.stopMovement?.();
        const distKm = getEuclideanDistance(ctx.army.getPosition(), ePos) * 111;
        btLog(
            ctx,
            `hunt:${nearbyEnemy.id}`,
            `[AI] ${ctx.army.name} 追击附近敌军【${nearbyEnemy.name}】` +
                `（约 ${distKm.toFixed(0)} km，优先于攻城）`
        );
        return BTStatus.SUCCESS;
    }

    // 锚点规则（2026-08-07 定稿）：
    //   规则 A（兵力 < 2 万）：锚点 = 本军出发点，向外蚕食本城周边直连敌城。
    //   规则 B（兵力 ≥ 2 万）：锚点 = 离军团道路距离最近的前线己方城（打完的城自动前移锚点）。
    const armyPos = ctx.army.getPosition();
    const standCityId = roadRegistry.getNearestCityId(armyPos.lat, armyPos.lng);
    // 🔴 [2026-08-12 加滞回] 硬阈值会让军团**中途变卦**：行军减兵让 2.1 万的军团跌破 2 万，
    //    战略取向当场翻转（从"继续向外推"变成"回老家周边转悠"），可能直接掉头。
    //    真实军队不会因为损失几百人就改变战役方向。改成双阈值：
    //      涨过 上阈(×1.1) 才切「前线锚点」，掉到 下阈(×0.9) 才切回「老家锚点」，中间维持原状。
    const thr = GameConfig.LEGION.HOME_ANCHOR_TROOP_THRESHOLD;
    const troopsNow = ctx.army.getTroops();
    const prevHomeAnchor = ctx.army.usingHomeAnchor ?? (troopsNow < thr);
    const useHomeAnchor = prevHomeAnchor
        ? troopsNow < thr * ANCHOR_HYSTERESIS_HI      // 之前用老家：涨过上阈才切前线
        : troopsNow < thr * ANCHOR_HYSTERESIS_LO;     // 之前用前线：掉破下阈才切回老家
    ctx.army.usingHomeAnchor = useHomeAnchor;
    let anchorId: string;
    if (useHomeAnchor) {
        anchorId = originCityId;
    } else {
        // 锚点按「军团所在路网城」出发的道路距离选，隔海飞地不会被误选（见 resolveForwardAnchor）。
        const roadDistances = standCityId
            ? roadRegistry.getRoadDistancesKmFrom(standCityId)
            : undefined;
        anchorId = resolveForwardAnchor(
            armyPos,
            myFaction,
            originCityId,
            ctx.cityManager,
            roadDistances
        );
    }

    const picked = TargetEvaluator.pickTarget(
        myFaction,
        anchorId,
        originCityId,
        ctx.cityManager.getCities(),
        {
            excludeTargetIds,
            armyStandCityId: standCityId && standCityId !== lastDrawCityId ? standCityId : undefined,
            avoidThroughCityId: lastDrawCityId,
            myTroops: ctx.army.getTroops(),   // 启用「打不打得过」闸门
            preferNearCityId: ctx.army.lastLostTargetCityId,   // 规则 3.6：继承原方向
            // 🔴 [2026-10-21 主人令] 优先同建筑文化：武将文化，无将则出发据点风格
            myBuildingStyle: getGeneralCulture(ctx.army.generalId) ?? ctx.cityManager.getCity(originCityId)?.buildingStyle,
        }
    );
    // 用完即清：只影响「目标失效」紧接着的这一次重抽，之后的选目标回到常规规则
    ctx.army.lastLostTargetCityId = undefined;

    if (!picked) {
        const anchorName = ctx.cityManager.getCity(anchorId)?.name ?? anchorId;
        btLog(
            ctx,
            'no_enemy',
            `[AI] ${ctx.army.name} 无可用敌城（自【${anchorName}】沿路均不可达或在冷却中）`,
            true
        );
        return BTStatus.FAILURE;
    }

    const target = ctx.cityManager.getCity(picked.targetId);
    if (!target) {
        return BTStatus.FAILURE;
    }

    setStrategicTarget(ctx, target.id, { lat: target.latitude, lng: target.longitude });
    // 停掉旧目标残留路径，立即改道新目标（2026-08-05）
    ctx.army.stopMovement?.();

    const anchorName = ctx.cityManager.getCity(anchorId)?.name ?? anchorId;
    btLog(
        ctx,
        `pick:${target.id}`,
        `[AI] ${ctx.army.name} 战略目标【${target.name}】` +
            `（自【${anchorName}】沿路 ${picked.distanceKm.toFixed(0)} km，方向池抽签）`
    );
    return BTStatus.SUCCESS;
});

/** 朝敌军团沿路追击（永不离开道路） */
function chaseEnemyArmy(ctx: BTContext, enemy: Army): BTStatus {
    const myPos = ctx.army.getPosition();
    const ePos = enemy.getPosition();
    const dist = getEuclideanDistance(myPos, ePos);
    if (dist <= FIELD_HUNT_CONTACT_RADIUS) {
        // 已贴身：停步等碰撞开战；若本帧仍未开战则保持 SUCCESS 不放弃
        if (!ctx.army.isIdle()) ctx.army.stopMovement?.(false);
        ctx.targetPosition = { lat: ePos.lat, lng: ePos.lng };
        return BTStatus.SUCCESS;
    }

    // 已在沿路行军：持续，不每帧重设（避免路径抖动）
    ctx.targetPosition = { lat: ePos.lat, lng: ePos.lng };
    if (ctx.army.isBlocked()) {
        markMoveFailure(ctx, `army:${enemy.id}`, 'blocked');
        return BTStatus.FAILURE;
    }

    // 沿路追击：取敌军所在直连道路方向的路网城，路由过去
    if (!ctx.army.isIdle()) return BTStatus.SUCCESS;

    const huntCityId = resolveHuntMarchCityId(ctx, enemy);
    if (!huntCityId || !ctx.legionManager.moveLegionToCity(ctx.army, huntCityId)) {
        markMoveFailure(ctx, `army:${enemy.id}`, 'no_road');
        return BTStatus.FAILURE;
    }
    ctx.lastMoveResult = 'success';
    btLog(
        ctx,
        `chase:${enemy.id}`,
        `[AI] ${ctx.army.name} 沿路追击【${enemy.name}】`
    );
    return BTStatus.SUCCESS;
}

export const MoveToTarget = new Action('MoveToTarget', (ctx) => {
    // 追击敌军团
    if (getStrategicTargetArmyId(ctx)) {
        const enemy = refreshHuntArmyTarget(ctx);
        if (!enemy) return BTStatus.FAILURE;
        return chaseEnemyArmy(ctx, enemy);
    }

    const strategicId = getStrategicTargetId(ctx);
    if (!strategicId) return BTStatus.FAILURE;

    const lastDrawCityId = (ctx.army as any).lastDrawCityId as string | undefined;
    const strategicCity = ctx.cityManager.getCity(strategicId);
    if (
        strategicCity &&
        strategicCity.id !== lastDrawCityId &&
        strategicCity.factionId !== ctx.army.getFactionId() &&
        ctx.army.isIdle()
    ) {
        const dist = getEuclideanDistance(ctx.army.getPosition(), {
            lat: strategicCity.latitude,
            lng: strategicCity.longitude,
        });
        if (dist <= SIEGE_REACH_RADIUS) {
            return BTStatus.SUCCESS;
        }
    }

    // 看似在走：若已 blocked，强制停步并重算，避免「非 idle 早退」永久卡死
    if (!ctx.army.isIdle()) {
        if (ctx.army.isBlocked()) {
            ctx.army.stopMovement?.(false);
            // 落入下方重算路径
        } else {
            return BTStatus.SUCCESS;
        }
    }

    if (ctx.army.isBlocked()) {
        markMoveFailure(ctx, strategicId, 'blocked');
        return BTStatus.FAILURE;
    }

    const success = ctx.legionManager.moveLegionToCity(ctx.army, strategicId);

    if (success) {
        ctx.lastMoveResult = 'success';
        const hop = ctx.army.getTargetCity();
        const hopLabel = hop ? formatTargetLabel(ctx.cityManager, hop.id) : strategicId;
        const finalLabel = formatTargetLabel(ctx.cityManager, strategicId);
        if (hop?.id && hop.id !== strategicId) {
            btLog(
                ctx,
                `march:${strategicId}`,
                `[AI] ${ctx.army.name} 行军 当前段【${hopLabel}】→ 终极目标【${finalLabel}】`
            );
        } else {
            btLog(ctx, `march:${strategicId}`, `[AI] ${ctx.army.name} 行军 →【${finalLabel}】`);
        }
        return BTStatus.SUCCESS;
    }

    ctx.lastMoveResult = 'failure';
    markMoveFailure(ctx, strategicId, 'no_road_path');
    return BTStatus.FAILURE;
});

export const AbandonTarget = new Action('AbandonTarget', (ctx) => {
    const abandoned = getStrategicTargetKey(ctx);
    if (!abandoned) {
        return BTStatus.FAILURE;
    }

    markTargetCooldown(ctx, abandoned, 'abandon');
    const huntId = getStrategicTargetArmyId(ctx);
    const huntName = huntId ? (findArmyById(ctx, huntId)?.name ?? huntId) : null;

    if (huntId) {
        // 只放弃追击：挂起的攻城目标保留，下一 tick 恢复行军（2026-08-06）
        clearHuntTarget(ctx);
        ctx.army.stopMovement?.(false);
        btLog(ctx, `abandon:${abandoned}`, `[AI] ${ctx.army.name} 放弃追击【${huntName}】，恢复攻城目标`);
        return BTStatus.SUCCESS;
    }

    clearStrategicTarget(ctx);
    ctx.army.setTargetCity(null);
    ctx.army.stopMovement();

    const name = formatTargetLabel(ctx.cityManager, abandoned);
    btLog(ctx, `abandon:${abandoned}`, `[AI] ${ctx.army.name} 放弃【${name}】`);
    return BTStatus.SUCCESS;
});

/** 追击贴身后：开战由碰撞系统负责；此处仅占位成功，避免误走攻城（交战态清追击与冷却续期已统一由根节点 IsInCombat 处理） */
export const HoldForFieldContact = new Action('HoldForFieldContact', (ctx) => {
    const huntId = getStrategicTargetArmyId(ctx);
    if (!huntId) return BTStatus.FAILURE;
    const enemy = refreshHuntArmyTarget(ctx);
    if (!enemy) return BTStatus.FAILURE;
    if (!ctx.army.isIdle()) ctx.army.stopMovement?.(false);
    return BTStatus.SUCCESS;
});

export const TriggerSiege = new Action('TriggerSiege', (ctx) => {
    // 军团追击目标不走攻城
    if (getStrategicTargetArmyId(ctx)) return BTStatus.FAILURE;

    const targetCity = resolveSiegeCity(ctx);
    if (!targetCity) return BTStatus.FAILURE;
    if (targetCity.factionId === ctx.army.getFactionId()) {
        clearStrategicTarget(ctx);
        ctx.army.setTargetCity(null);
        return BTStatus.SUCCESS;
    }

    const strategicId = getStrategicTargetId(ctx);
    const isMarchHop = !!(strategicId && targetCity.id !== strategicId);

    const result = ctx.legionManager.triggerSiege(ctx.army, targetCity);
    ctx.army.setTargetCity(null);

    if (result === 'skipped') {
        markTargetCooldown(ctx, targetCity.id, 'siege_skipped');
        if (!isMarchHop) {
            clearStrategicTarget(ctx);
        }
        return BTStatus.FAILURE;
    }

    if (isMarchHop) {
        return BTStatus.SUCCESS;
    }

    clearStrategicTarget(ctx);
    return BTStatus.SUCCESS;
});

export const Idle = new Action('Idle', () => BTStatus.SUCCESS);

// =====================
// 残兵撤退（军团兵力跌破阈值 → 回出发城解散、兵力并入驻军）
// =====================

/**
 * 战后残兵 < 阈值、出发城仍属己方 → 该撤回解散；已锁定撤退意图的军团途中补兵不掉头。
 *
 * 🔴 [2026-09-03 主人定] 「5000 人以下回城」只认**战后**，行军中不算。
 *    兵力阈值仅在 Army.weakCheckAfterBattle 为 true（刚打完一仗）时判一次，判完就关闸；
 *    行军减兵把兵磨到阈值以下**不会**让军团掉头回家。
 */
export const IsWeakLegion = new Condition('IsWeakLegion', (ctx) => {
    const army = ctx.army;
    // 🔴 [2026-11-27 定稿 R3.4] 编年史宿主：残兵逻辑硬豁免（只认 chronicleKeep）。
    //    不与 playerHostPowerMult 联立——等玩家会合／玩家暂离时 mult 为空，联立会漏豁免误解散。
    if (army.chronicleKeep) {
        return false;
    }
    if (
        army.isScriptArmy ||
        army.scriptMarchExempt ||
        (army as { __scriptPinned?: boolean }).__scriptPinned ||
        shouldGeneralWaitInCityForFirstBattle(army.generalId, getArmyOriginCityId(army))
    ) {
        return false;
    }

    const myFaction = army.getFactionId();
    const findFallbackFriendlyCity = () => {
        const pos = army.getPosition();
        let bestCity: ReturnType<typeof ctx.cityManager.getCity> = undefined;
        let bestDist = Infinity;
        for (const c of ctx.cityManager.getCities()) {
            if (c.factionId !== myFaction) continue;
            const d = getEuclideanDistance(pos, { lat: c.latitude, lng: c.longitude });
            if (d < bestDist) {
                bestDist = d;
                bestCity = c;
            }
        }
        return { city: bestCity, dist: bestDist };
    };

    let homeId = getArmyOriginCityId(army);
    let home = homeId ? ctx.cityManager.getCity(homeId) : undefined;
    let homeAlive = !!home && home.factionId === homeOwnerFactionOf(army, ctx.cityManager);

    // 意图锁定：已决意撤退的军团，只要有己方据点就继续撤退，不看兵力
    if (army.isRetreatingHome) {
        if (!homeAlive) {
            const fb = findFallbackFriendlyCity();
            if (fb.city) {
                army.homeCityId = fb.city.id;
                army.setSourceCityId(fb.city.id);
                return true;
            }
            clearStrategicTarget(ctx);
            army.isRetreatingHome = false;
            army.disband();
            ctx.legionManager.removeArmy(army);
            return true;
        }
        return true;
    }

    // 触发条件：无在场武将（跨年退场/无将），或刚打完一仗（weakCheckAfterBattle）/当前无目标准备重新出征时兵力 < 5000
    // 🔴 [2026-11-10 主人令「到年纪的武将改为，等军团完全被打败了，再退场」] 已满退场年纪的武将领兵时不撤退解散，直至军团完全战败
    const noOnStageGeneral = !army.generalId || !isGeneralOnStage(army.generalId);
    if (!noOnStageGeneral && isGeneralPastCentenarianAge(army.generalId)) return false;
    const noActiveTarget = !getStrategicTargetId(ctx) && !getStrategicTargetArmyId(ctx) && !army.getTargetCity();
    if (!noOnStageGeneral && !army.weakCheckAfterBattle && !noActiveTarget) return false;
    army.weakCheckAfterBattle = false;

    if (!noOnStageGeneral && army.getTroops() >= GameConfig.LEGION.DISBAND_TROOP_THRESHOLD) return false;

    const fb = findFallbackFriendlyCity();
    // 若此刻已在某座己方据点旁（如刚攻下该城后兵力不足 5000），直接就地并入该城驻军，不再跨图乱跑
    if (fb.city && fb.dist <= SIEGE_REACH_RADIUS) {
        army.homeCityId = fb.city.id;
        army.setSourceCityId(fb.city.id);
        homeAlive = true;
    } else if (!homeAlive && fb.city) {
        army.homeCityId = fb.city.id;
        army.setSourceCityId(fb.city.id);
        homeAlive = true;
    }

    if (!homeAlive) {
        clearStrategicTarget(ctx);
        army.isRetreatingHome = false;
        army.disband();
        ctx.legionManager.removeArmy(army);
        return true;
    }

    army.isRetreatingHome = true; // 打上撤退意图锁
    return true;
});

/** 已抵达出发城（到达/攻城半径内） */
export const IsAtHomeCity = new Condition('IsAtHomeCity', (ctx) => {
    const army = ctx.army;
    const homeId = getArmyOriginCityId(army);
    if (!homeId) return false;
    const home = ctx.cityManager.getCity(homeId);
    if (!home) return false;
    const dist = getEuclideanDistance(army.getPosition(), {
        lat: home.latitude,
        lng: home.longitude,
    });
    return dist <= SIEGE_REACH_RADIUS;
});

/** 抵达出发城：兵力并入驻军，军团解散 */
export const DisbandIntoHome = new Action('DisbandIntoHome', (ctx) => {
    const army = ctx.army;
    const homeId = getArmyOriginCityId(army);
    const home = homeId ? ctx.cityManager.getCity(homeId) : null;
    if (!home) return BTStatus.FAILURE;

    const merged = army.getTroops();
    home.troops = clampCityTroops(home.type, (home.troops || 0) + merged);
    ctx.cityManager.updateCityLabel?.(home.id);

    btLog(
        ctx,
        `disband:${home.id}`,
        `[AI] ${army.name}（残兵 ${merged}）撤回【${home.name}】解散，兵力并入驻军`,
    );

    clearStrategicTarget(ctx);
    army.isRetreatingHome = false; // 清除撤退意图锁
    army.disband(); // 解散立即消失（不留尸体）
    ctx.legionManager.removeArmy(army);
    return BTStatus.SUCCESS;
});

/** 本城是否正在被攻城（严格：真打起来的攻城战；敌军在途/迫近不算） */
export const IsHomeUnderAttack = new Condition('IsHomeUnderAttack', (ctx) => {
    const homeId = getArmyOriginCityId(ctx.army);
    return !!homeId && ctx.legionManager.isCityBeingSieged(homeId);
});

/** 本城仍属己方（尚未沦陷）——区分「回援守城」与「回攻收复」 */
export const IsHomeStillMine = new Condition('IsHomeStillMine', (ctx) => {
    const homeId = getArmyOriginCityId(ctx.army);
    if (!homeId) return false;
    const home = ctx.cityManager.getCity(homeId);
    return !!home && home.factionId === homeOwnerFactionOf(ctx.army, ctx.cityManager);
});

/** 本城守城战进行中：加入守城；敌军尚在途/排队则原地待命，均不解散 */
export const DefendHome = new Action('DefendHome', (ctx) => {
    const army = ctx.army;
    const homeId = getArmyOriginCityId(army);
    if (!homeId) return BTStatus.FAILURE;
    if (ctx.legionManager.tryJoinCityDefense(army, homeId)) {
        const homeName = ctx.cityManager.getCity(homeId)?.name ?? homeId;
        btLog(ctx, `defend_home:${homeId}`, `[AI] ${army.name} 加入【${homeName}】守城战`);
        return BTStatus.SUCCESS;
    }
    army.stopMovement?.(); // 敌军在途、尚未开打 → 原地待命，不解散
    return BTStatus.SUCCESS;
});

/** 撤回出发城（沿路网行军；行军中直接成功，避免每帧重设路径） */
export const MarchHome = new Action('MarchHome', (ctx) => {
    const army = ctx.army;
    const homeId = getArmyOriginCityId(army);
    if (!homeId) return BTStatus.FAILURE;

    // 锁定回家为战略目标；若原本奔向别处（攻击目标），先停下改道，避免继续冲向敌城
    if (getStrategicTargetId(ctx) !== homeId) {
        const home = ctx.cityManager.getCity(homeId);
        if (!home) return BTStatus.FAILURE;
        army.stopMovement?.();
        setStrategicTarget(ctx, homeId, { lat: home.latitude, lng: home.longitude });
    }

    if (!army.isIdle()) return BTStatus.SUCCESS; // 已在回家路上

    if (ctx.legionManager.moveLegionToCity(army, homeId)) {
        const homeName = ctx.cityManager.getCity(homeId)?.name ?? homeId;
        btLog(ctx, `march_home:${homeId}`, `[AI] ${army.name} 返回本城【${homeName}】`);
        return BTStatus.SUCCESS;
    }
    return BTStatus.FAILURE;
});

// =====================
// 组合行为树
// =====================

const giveUpUnreachable = new Sequence('GiveUpUnreachable', [
    AbandonTarget,
    new Action('MarchFailed', () => BTStatus.FAILURE),
]);

const approachOrStrike = new Selector('ApproachOrStrike', [
    // 追击敌军：贴身后等待野战碰撞；攻城链仅对城目标
    new Sequence('EngageIfNear', [
        IsNearTarget,
        new Selector('SiegeOrHoldHunt', [TriggerSiege, HoldForFieldContact]),
    ]),
    new Selector('MarchOrGiveUp', [MoveToTarget, giveUpUnreachable]),
]);

const ensureTarget = new Selector('EnsureTarget', [HasTarget, FindTarget]);

const attackSequence = new Sequence('AttackSequence', [ensureTarget, approachOrStrike]);

// 残兵撤退：抵家则解散并入，否则撤回出发城
const retreatWeakLegion = new Sequence('RetreatWeakLegion', [
    IsWeakLegion,
    new Selector('HomeOrMarch', [
        // 已抵家：本城在战 → 加入守城（先战斗）；否则解散并入
        new Sequence('AtHome', [
            IsAtHomeCity,
            new Selector('DefendOrDisband', [
                new Sequence('DefendIfSieged', [IsHomeUnderAttack, DefendHome]),
                DisbandIntoHome,
            ]),
        ]),
        MarchHome,
    ]),
]);

// 回援本城（不限兵力）：本城正被攻城（真打起来）且仍属己方（未沦陷）→
// 抵家则以援军身份中途加入守城，未抵家则星夜回援。敌军仅在途/迫近不触发。
// 比「等城破再回攻」更早救援；城一旦失守则由 attackSequence 内的收复逻辑接手。
const reinforceHome = new Sequence('ReinforceHome', [
    IsHomeUnderAttack,
    IsHomeStillMine,
    new Selector('ReinforceOrMarchHome', [
        new Sequence('AtHomeDefend', [IsAtHomeCity, DefendHome]),
        MarchHome,
    ]),
]);

export function createLegionBehaviorTree(): BTNode {
    // 顺序即优先级。[2026-08-05] IsPostBattleResting 从 reinforceHome 之前挪到之后：
    // 铁律 2「在路上行军、待命均可回援」，战后休整本质是待命，原顺序会让休整中的军团
    // 眼看着老家被攻城而不动。IsInCombat 仍在最前，交战中绝不脱离（铁律 1）不受影响。
    return new Selector('RootSelector', [
        IsInCombat,
        IsWaitingSiege,
        reinforceHome,
        IsPostBattleResting,
        retreatWeakLegion,
        attackSequence,
        Idle,
    ]);
}
