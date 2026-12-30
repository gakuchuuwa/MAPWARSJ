import { GameConfig } from '../../config/GameConfig';
import { PerformanceMonitor } from '../../debug/PerformanceMonitor';
import { getEuclideanDistance, dedupeLatLngPath, nearestPointOnPolyline } from '../../core/DistanceUtils';
import { roadRegistry } from '../../roads/RoadRegistry';
import { City, LatLng } from '../../types/core';
import { gameLog } from '../../utils/GameLogger';
import { Army } from '../Army';
import {
    buildRoadMarchPath,
    findFirstHostileAlongPolyline,
    logSuspiciousMarchFirstLeg,
    resolveMarchTargetOnPath,
} from '../LegionMarchPath';
import { canResumeSavedMarch, marchPathPointsFromPreview } from './marchResumePolicy';
import type { CityManager } from '../../world/CityManager';

export interface LegionRoadMarchDeps {
    cityManager: CityManager;
    roadFailureLogCooldown: Map<string, number>;
    marchDiagLogCooldown: Map<string, number>;
    triggerSiege: (army: Army, targetCity: City) => void;
}

function getPathDistance(path: LatLng[]): number {
    let total = 0;
    for (let i = 1; i < path.length; i++) {
        total += getEuclideanDistance(path[i - 1], path[i]);
    }
    return total;
}

/** 路径只留到这座城为止 */
function cutPathAtCity(
    path: Array<{ lat: number; lng: number; sea?: boolean }>,
    city: City,
): Array<{ lat: number; lng: number; sea?: boolean }> {
    const at = { lat: city.latitude, lng: city.longitude };
    const proj = nearestPointOnPolyline(at, path);
    if (!proj) return path;
    const sea = path[proj.segmentIndex + 1]?.sea;
    const end = { lat: proj.point.lat, lng: proj.point.lng, ...(sea !== undefined ? { sea } : {}) };
    return dedupeLatLngPath([...path.slice(0, proj.segmentIndex + 1), end, at]);
}

function orderRoadMarchStartCandidates(
    army: Army,
    currentPos: LatLng,
    sourceCityId: string | undefined,
    nearestStartCityId: string | null | undefined,
    cityManager: CityManager
): string[] {
    const anchorId = sourceCityId ?? army.homeCityId ?? undefined;
    const raw = [sourceCityId, nearestStartCityId, army.homeCityId].filter(
        (id, idx, arr): id is string => !!id && arr.indexOf(id) === idx
    );

    if (!nearestStartCityId || !anchorId || anchorId === nearestStartCityId) {
        return raw;
    }

    const anchorCity = cityManager.getCity(anchorId);
    if (!anchorCity) {
        return raw;
    }

    const distToAnchor = getEuclideanDistance(currentPos, {
        lat: anchorCity.latitude,
        lng: anchorCity.longitude,
    });
    if (distToAnchor <= GameConfig.AI.MARCH_PREFER_NEAREST_START_DISTANCE) {
        return raw;
    }

    return [nearestStartCityId, sourceCityId, army.homeCityId].filter(
        (id, idx, arr): id is string => !!id && arr.indexOf(id) === idx
    );
}

function resolveMarchTarget(
    deps: LegionRoadMarchDeps,
    army: Army,
    factionId: string,
    startCityId: string | undefined,
    targetCityId: string,
    marchPath: { lat: number; lng: number }[],
): string {
    let marchTargetId = targetCityId;
    let checkedPolyline = false;

    // 目标为己方城（回援守城 / 残兵撤退回家）：直取，不做「逐段清障」。
    // 否则回家路径 ZOC 内第一个敌城会被解析为行军目标——回援军团被派去攻打敌城，
    // 走到敌城脚下后 findFirstHostileAlongPolyline 的 fallback 仍指向该城（无脚下过滤兜底），
    // moveLegionToCity 判定 ≤siegeReach 直接 triggerSiege，反复冲击回不了家 = 原地摇摆
    // （2026-08-04 实测 2~3.5% 截胡）。收复失地（目标被敌方占着）不受影响：factionId 非己方仍走清障。
    const targetCity = deps.cityManager.getCity(targetCityId);
    if (targetCity && targetCity.factionId === factionId) {
        return targetCityId;
    }

    if (startCityId) {
        marchTargetId = resolveMarchTargetOnPath(
            factionId,
            startCityId,
            targetCityId,
            marchPath,
            (id) => deps.cityManager.getCity(id)?.factionId,
            deps.cityManager,
            (fid, start, target, getFaction) =>
                roadRegistry.resolveFirstHostileCityOnPath(fid, start, target, getFaction),
        );
        checkedPolyline = marchPath.length >= 2;
    }
    if (!checkedPolyline && marchPath.length >= 2) {
        marchTargetId = findFirstHostileAlongPolyline(
            factionId,
            marchPath,
            marchTargetId,
            deps.cityManager,
        );
    }
    return marchTargetId;
}

/**
 * 战前保存的路径：目标未变时优先沿原道路折线继续（野战/攻城战后通用）。
 * 须在 resumeMovement 之前校验预览路径，避免先消费存档再发现 pathPoints 为空。
 */
function tryResumeRoadMarch(
    deps: LegionRoadMarchDeps,
    army: Army,
    targetCityId: string,
    marchHopId: string,
    currentPos: LatLng
): boolean {
    if (!army.hasSavedMarchState()) {
        return false;
    }

    const savedId = army.getSavedMarchTargetCityId();
    if (!canResumeSavedMarch(savedId, targetCityId, marchHopId)) {
        army.clearSavedMarchState();
        return false;
    }

    const targetCity =
        deps.cityManager.getCity(marchHopId) ?? deps.cityManager.getCity(targetCityId);
    const isHostile = !!(targetCity && targetCity.factionId !== army.getFactionId());
    const previewPath = army.buildMarchDisplayPath();
    const pathPoints = marchPathPointsFromPreview(previewPath, isHostile);

    if (previewPath.length < 2 || pathPoints.length === 0) {
        return false;
    }

    if (!army.resumeMovement()) {
        return false;
    }

    if (targetCity) {
        army.setTargetCity(targetCity);
    }

    logSuspiciousMarchFirstLeg(
        army,
        currentPos,
        previewPath,
        savedId,
        marchHopId,
        deps.cityManager,
        deps.marchDiagLogCooldown
    );
    army.lastPath = [...previewPath];

    const dest = targetCity?.name ?? marchHopId;
    gameLog('legionMarch', `🛤️ ${army.name} 恢复行军 →【${dest}】路径点 ${previewPath.length}`);
    army.moveAlongPath(pathPoints);
    return true;
}

/** 通过道路系统移动军团到目标城市 */
export function moveLegionToCity(
    deps: LegionRoadMarchDeps,
    army: Army,
    targetCityId: string,
    sourceCityId?: string
): boolean {
    const pathfindingStart = performance.now();
    const notePathfinding = () => {
        PerformanceMonitor.getInstance().noteAsyncWork('pathfinding', performance.now() - pathfindingStart);
    };

    if (!roadRegistry.isInitialized()) {
        console.warn('[LegionManager] RoadRegistry 尚未初始化，禁止离路行军');
        notePathfinding();
        return false;
    }

    const currentPos = army.getPosition();
    const factionId = army.getFactionId();

    const nearestStartCityId =
        roadRegistry.getNearestCityId(currentPos.lat, currentPos.lng) ??
        roadRegistry.getNearestCityId(currentPos.lat, currentPos.lng, 5.0);
    if (army.hasSavedMarchState()) {
        const pathPreviewForResume = nearestStartCityId
            ? roadRegistry.getFullPathToCity(currentPos, targetCityId, nearestStartCityId)
            : [];
        const hopForResume = resolveMarchTarget(
            deps,
            army,
            factionId,
            nearestStartCityId ?? undefined,
            targetCityId,
            pathPreviewForResume,
        );
        if (tryResumeRoadMarch(deps, army, targetCityId, hopForResume, currentPos)) {
            notePathfinding();
            return true;
        }
    }

    // ── 来路折返（2026-08-04 GAKU 定）──────────────────────────────
    // 攻城战后军团停在攻城圈边（来路终点附近），若新目标在来路起点方向（北返/回程），
    // 直接沿 lastPath 倒序返回——不先绕回城锚点接入路网（旧逻辑：路网路径从城锚点出发，
    // 军团在城周非目标方向时投影 = 城锚点 → 先回城再折返，白走 2×圈半径回头路）。
    const retreatTarget = deps.cityManager.getCity(targetCityId);
    if (army.lastPath.length >= 2 && retreatTarget) {
        const startPos = army.lastPath[0];
        const tailPos = army.lastPath[army.lastPath.length - 2] ?? army.lastPath[army.lastPath.length - 1];
        const atTail =
            getEuclideanDistance(currentPos, tailPos) < GameConfig.SIEGE.COMBAT_RADIUS * 2 ||
            getEuclideanDistance(currentPos, army.lastPath[army.lastPath.length - 1]) < GameConfig.SIEGE.COMBAT_RADIUS * 2;
        const targetTowardStart =
            getEuclideanDistance(
                { lat: retreatTarget.latitude, lng: retreatTarget.longitude },
                startPos
            ) <
            getEuclideanDistance(
                { lat: retreatTarget.latitude, lng: retreatTarget.longitude },
                currentPos
            );
        if (atTail && targetTowardStart) {
            // 折返段：当前位置 → 来路倒序（跳过「军团与城锚点之间」的尾部点——
            // 收位后军团停在来路延长线上，来路末两段（城锚点前一/城锚点）在回城方向，必须跳过）
            const proj = nearestPointOnPolyline(currentPos, army.lastPath);
            const back: Array<{ lat: number; lng: number; sea?: boolean }> = [{ lat: currentPos.lat, lng: currentPos.lng }];
            const startIdx = proj ? Math.max(0, proj.segmentIndex - 1) : Math.max(0, army.lastPath.length - 2);
            for (let idx = startIdx; idx >= 0; idx--) {
                const wp = army.lastPath[idx];
                const edgeSea = army.lastPath[idx + 1]?.sea;
                back.push(edgeSea !== undefined ? { lat: wp.lat, lng: wp.lng, sea: edgeSea } : { lat: wp.lat, lng: wp.lng });
            }
            // 续接段：到来路起点后继续寻路到目标
            const rest = roadRegistry.getFullPathToCity(startPos, targetCityId, undefined);
            const restBody = rest.length >= 2 ? rest.slice(1) : [];
            const full = dedupeLatLngPath([...back, ...restBody]);
            const normalPath = roadRegistry.getFullPathToCity(
                currentPos,
                targetCityId,
                sourceCityId ?? nearestStartCityId
            );
            const reverseIsShorter =
                normalPath.length < 2 || getPathDistance(full) < getPathDistance(normalPath);
            if (full.length >= 2 && reverseIsShorter) {
                // 🔴 [2026-12-30 主人「怎么军团去目标城的时候，路过不开战呀」「不要留任何跳据点的逻辑」]
                //    折返也先打沿路头一座敌城：这一程只铺到那座城
                const hopId = resolveMarchTarget(deps, army, factionId, undefined, targetCityId, full);
                const hop = deps.cityManager.getCity(hopId) ?? retreatTarget;
                const route = hopId === targetCityId ? full : cutPathAtCity(full, hop);
                army.setTargetCity(hop);
                gameLog(
                    'legionMarch',
                    `🛤️ ${army.name} 来路折返 →【${hop.name}】路径点 ${route.length}（不回城锚点）`
                );
                army.lastPath = [...route];
                army.moveAlongPath(route.slice(1));
                notePathfinding();
                return true;
            }
        }
    }

    const startCandidates = orderRoadMarchStartCandidates(
        army,
        currentPos,
        sourceCityId,
        nearestStartCityId,
        deps.cityManager
    );

    let selectedStartCityId: string | undefined;
    let selectedPath: { lat: number; lng: number }[] | null = null;
    let marchTargetId = targetCityId;

    for (const candidateStartId of startCandidates) {
        const pathPreview = roadRegistry.getFullPathToCity(currentPos, targetCityId, candidateStartId);
        const candidateMarchTargetId = resolveMarchTarget(
            deps,
            army,
            factionId,
            candidateStartId,
            targetCityId,
            pathPreview ?? [],
        );
        const candidatePath = candidateMarchTargetId === targetCityId
            ? pathPreview
            : roadRegistry.getFullPathToCity(
                currentPos,
                candidateMarchTargetId,
                candidateStartId
            );
        if (candidatePath && candidatePath.length >= 2) {
            selectedStartCityId = candidateStartId;
            selectedPath = candidatePath;
            marchTargetId = candidateMarchTargetId;
            break;
        }
    }

    if (marchTargetId !== targetCityId) {
        const hop = deps.cityManager.getCity(marchTargetId);
        const final = deps.cityManager.getCity(targetCityId);
        gameLog(
            'legionMarch',
            `🛤️ ${army.name} 路径：先【${hop?.name ?? marchTargetId}】→ 再【${final?.name ?? targetCityId}】`
        );
    }

    if (!selectedPath || selectedPath.length < 2) {
        const key = `${army.id}:${marchTargetId}`;
        const now = performance.now();
        const lastLogAt = deps.roadFailureLogCooldown.get(key) ?? 0;
        if (now - lastLogAt >= 10_000) {
            console.warn(
                `[LegionManager] 无法找到 ${army.name} 到城市 ${marchTargetId} 的道路（10s 节流）`
            );
            deps.roadFailureLogCooldown.set(key, now);
        }
        notePathfinding();
        return false;
    }

    const targetCity = deps.cityManager.getCity(marchTargetId);
    if (targetCity) {
        army.setTargetCity(targetCity);
    }

    const isHostile = targetCity && targetCity.factionId !== factionId;
    const siegeReach = GameConfig.SIEGE.COMBAT_RADIUS + 0.1;
    if (targetCity && isHostile) {
        const distToCity = getEuclideanDistance(currentPos, {
            lat: targetCity.latitude,
            lng: targetCity.longitude,
        });
        if (distToCity <= siegeReach && army.isIdle() && !army.isPostBattleResting()) {
            deps.triggerSiege(army, targetCity);
            notePathfinding();
            return true;
        }
    }

    const finalPath = buildRoadMarchPath(currentPos, selectedPath, !!isHostile);
    logSuspiciousMarchFirstLeg(
        army,
        currentPos,
        finalPath,
        selectedStartCityId,
        marchTargetId,
        deps.cityManager,
        deps.marchDiagLogCooldown
    );

    const dest = deps.cityManager.getCity(marchTargetId)?.name ?? marchTargetId;
    gameLog('legionMarch', `🛤️ ${army.name} →【${dest}】路径点 ${finalPath.length}`);

    // 己方城去掉最后的城点；但海路倒数第二点可能远在海上（哥本哈根南 43 km 的拐点），那时保留城点，否则船停在海上永远到不了家
    const pathPoints = isHostile
        || finalPath.length < 2
        || getEuclideanDistance(finalPath[finalPath.length - 2], finalPath[finalPath.length - 1]) > 0.2
        ? finalPath.slice(1)
        : finalPath.slice(1, -1);

    if (pathPoints.length > 0) {
        army.lastPath = [...finalPath];
        army.moveAlongPath(pathPoints);
        notePathfinding();
        return true;
    }

    if (targetCity && isHostile) {
        const distToCity = getEuclideanDistance(currentPos, {
            lat: targetCity.latitude,
            lng: targetCity.longitude,
        });
        if (distToCity <= siegeReach) {
            if (army.isPostBattleResting()) {
                army.setTargetCity(targetCity);
                army.moveAlongPath([{ lat: targetCity.latitude, lng: targetCity.longitude }]);
                notePathfinding();
                return true;
            }
            army.stopMovement(true);
            army.setTargetCity(targetCity);
            deps.triggerSiege(army, targetCity);
            notePathfinding();
            return true;
        }
    }

    notePathfinding();
    return false;
}
