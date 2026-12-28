/**
 * 推进锚点、军队发出点（homeCityId）丢失判定（军团目标选择）
 */
import { getEuclideanDistance } from '../core/DistanceUtils';
import type { City } from '../types/core';
import type { Army } from '../legion/Army';

export interface TargetAnchorCityAccess {
    getCity(id: string): City | undefined;
    getCitiesByFaction(factionId: string): City[];
}

/**
 * homeCityId 已不属于本势力（含不存在）。
 * 入参只要求 getCity，供行为树统一判定家城是否失守。
 */
export function isHomeCityLost(
    homeCityId: string,
    factionId: string,
    cityManager: { getCity(id: string): { factionId: string } | undefined }
): boolean {
    const home = cityManager.getCity(homeCityId);
    if (!home) return true;
    return home.factionId !== factionId;
}

/** 该军唯一出发点（募兵时写入，之后不改） */
export function getArmyOriginCityId(army: {
    homeCityId?: string | null;
    getSourceCityId?: () => string | null;
}): string | null {
    return army.homeCityId ?? army.getSourceCityId?.() ?? null;
}

/**
 * 🔴 [2026-10-21 主人报「子受卡住不能动了」] 老家「算自己人」的势力：
 * 历史模式军团随武将换了势力（子受＝商，出身朝歌时朝歌已归周 → 出身势力＝周）。
 * 老家后来回到**武将自己的势力**手里（妇好收复朝歌＝商），也算没丢；
 * 旧口径只认出身势力 → 判「老家失守」去收复一座己方城，到了打不了、走了又折回，原地打转。
 */
export function homeOwnerFactionOf(army: Army, cityManager: { getCity(id: string): { factionId: string } | undefined }): string {
    const homeId = getArmyOriginCityId(army);
    const owner = homeId ? cityManager.getCity(homeId)?.factionId : undefined;
    return owner === army.getFactionId() ? owner : army.getHomeFactionId();
}

/** 老家告急：已失守（要收复），或仍是我方但正被攻城（要回援；敌军在途、迫近不算） */
export function armyHomeNeedsHelp(
    army: Army,
    cityManager: { getCity(id: string): { factionId: string } | undefined },
    isBesieged: (cityId: string) => boolean,
): boolean {
    const homeId = getArmyOriginCityId(army);
    if (!homeId) return false;
    // 🔴 [2026-10-20] 老家判定看出身势力（历史模式王离出长安是秦军，长安仍属唐 ≠ 失守）
    return isHomeCityLost(homeId, homeOwnerFactionOf(army, cityManager), cityManager) || isBesieged(homeId);
}

/**
 * 仅收复「本军」出发点：入参 originCityId 必须来自 getArmyOriginCityId(army)。
 * 不收复友军出发点、不读 STARTING_CAPITALS、不共用势力级首都。
 */
export function resolveRecaptureTarget(
    factionId: string,
    originCityId: string,
    cityManager: TargetAnchorCityAccess
): string | null {
    if (!originCityId) return null;
    if (isHomeCityLost(originCityId, factionId, cityManager)) {
        return originCityId;
    }
    return null;
}

/**
 * 军团选目标从哪座城算起：距军团最近的己方据点；若无 → homeCityId。
 *
 * [FIX 2026-08-05] 传 roadDistances（军团所在路网城出发的道路距离表）时按**道路**距离选，
 * 不在表里的城 = 走不到 → 直接排除。原先只比直线距离，会把隔海飞地（如日本的城）
 * 选成大陆军团的锚点，于是从飞地周边挑出一座实际根本走不到的目标城，
 * 白跑一轮决策（有 giveUpUnreachable 兜底，不会卡死，但行军路线会绕）。
 * 不传则退回直线距离（保留旧行为，供不便取路网的调用方）。
 */
export function resolveForwardAnchor(
    armyPos: { lat: number; lng: number },
    factionId: string,
    homeCityId: string,
    cityManager: TargetAnchorCityAccess,
    roadDistances?: ReadonlyMap<string, number>
): string {
    const friendly = cityManager.getCitiesByFaction(factionId);
    if (friendly.length === 0) {
        return homeCityId;
    }

    let bestId: string | null = null;
    let bestDist = Infinity;

    for (const city of friendly) {
        // [FIX 2026-08-05] 不再跳过出生城：新编军团出生坐标 = 老家，跳过老家会把锚点
        // 推到另一条战线的己方城（实测 洛阳新军 → 开封 207km 外），新军团被派去跨区
        // 打另一条战线（交叉换线）。距离最近者自然当选：在老家 = 老家(0km)、
        // 在前线城脚下 = 前线城、深入敌境 = 最近己方城。飞地仍由 roadDistances 排除。
        let dist: number;
        if (roadDistances) {
            const roadKm = roadDistances.get(city.id);
            if (roadKm === undefined) continue; // 路网不可达（飞地/断路）→ 不能当锚点
            dist = roadKm;
        } else {
            dist = getEuclideanDistance(armyPos, {
                lat: city.latitude,
                lng: city.longitude,
            });
        }
        if (dist < bestDist) {
            bestDist = dist;
            bestId = city.id;
        }
    }

    return bestId ?? homeCityId;
}
