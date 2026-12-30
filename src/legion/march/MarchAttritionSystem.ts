/**
 * 行军减兵（远输困境）v2（2026-07-21 主人定稿：时间口径·一视同仁·15 秒整跳）
 *
 * 语义：timeSinceSupply = 「最后一次途经己方据点至今的游戏秒数」（形成军团即起算；
 *   攻下敌城后该城即己方城，途经即复位；战斗胜利 = 就地进行补给，亦复位）。
 *   · 计时：LegionManager 主循环每帧 += deltaTime（战斗中照走、扣减暂停；战后休整停表停扣）；
 *   · 途经复位：距任一己方（同 factionId）据点 ≤ RESET_RADIUS_KM 即清零（不要求驻停，静止军团也生效）；
 *   · 整跳扣减（2026-11-05 改）：免费期＝整跳间隔，陆普通 15 / 陆「来去如风」60 / 海普通 30 / 海「舟楫之利」120 秒，第 N 秒首减、此后每 N 秒一减，
 *     对当前兵力按连续跳数逐次加重（当前 15%、30%、45%……），允许归零；
 *   · 豁免：战斗中暂停扣减 / 战后休整停表；
 *   · 一视同仁：不分步骑水陆——同样的时间窗，速度快者走得更远，速度优势自动转为后勤优势
 *     （骑兵得补偿；海运快捷但长途航海同样断粮）。
 *
 * 本文件为纯逻辑函数（不持状态、不碰 UI），便于沙盒复刻验证；调用与飘字在 LegionManager。
 */
import { GameConfig } from '../../config/GameConfig';
import { getEuclideanDistance } from '../../core/DistanceUtils';
import type { Army } from '../Army';
import { CITIES_V2 } from '../../data/cities_v2';
import { toCulture66 } from '../../systems/CultureHierarchy';
import { meleeTraitCulture } from '../../events/meleeRandomOwners';
import { getFactionCultureAt } from '../../data/FactionCulture';
import { isNearStrategicRiver } from '../../map/StrategicRiverProximity';
import { envZoneAt } from '../../world/environment/envZones';

const CITY_STYLE_BY_ID = new Map<string, string>();
for (const c of CITIES_V2) if (c.buildingStyle) CITY_STYLE_BY_ID.set(c.id, c.buildingStyle);

const CULTURE_BY_FACTION = new Map<string, string | null>();

/** 军团按哪个文化算行军特长：看势力自己的文化，搬到哪座城都带着；查不到文化的势力才看出兵的据点 */
export function resolveArmyCulture66Key(army: Army): string | null {
    const factionId = army.getFactionId?.();
    if (factionId) {
        let own = meleeTraitCulture(factionId) ?? CULTURE_BY_FACTION.get(factionId);
        if (own === undefined) {
            const raw = getFactionCultureAt(factionId, null);
            CULTURE_BY_FACTION.set(factionId, own = raw ? toCulture66(raw) : null);
        }
        if (own) return own;
    }
    const style = CITY_STYLE_BY_ID.get(army.homeCityId ?? army.getSourceCityId?.() ?? '') ?? army.cultureRegion;
    return style ? toCulture66(style) : null;
}

function hasTrait(army: Army, cultures: readonly string[]): boolean {
    const culture = resolveArmyCulture66Key(army);
    return !!culture && cultures.includes(culture);
}

/** 断粮减得慢的：陆上「来去如风」、海上「舟楫之利」 */
export function isArmyCultureExemptFromMarchAttrition(army: Army): boolean {
    const cfg = GameConfig.CULTURE_COMBAT;
    return hasTrait(army, army.isOnSea ? cfg.BOAT_CULTURES : cfg.STEPPE_CULTURES);
}

/** 当前整跳间隔（游戏秒）：陆 15、海 30；有对应特长的陆 60、海 120 */
export function getMarchAttritionChunkSec(army: Army): number {
    const cfg = GameConfig.MARCH_ATTRITION;
    const advantage = isArmyCultureExemptFromMarchAttrition(army);
    if (army.isOnSea) return advantage ? cfg.NAVAL_ADVANTAGE_CHUNK_SEC : cfg.NAVAL_ATTRITION_CHUNK_SEC;
    return advantage ? cfg.LAND_ADVANTAGE_CHUNK_SEC : cfg.ATTRITION_CHUNK_SEC;
}

/** 断粮了：离开自家据点太久，后方接济不上（萨拉森人在热荒漠里不断粮） */
export function isArmyOutOfSupply(army: Army): boolean {
    return !isArmyAtHomeInDesert(army) && army.timeSinceSupply > getMarchAttritionChunkSec(army);
}

/** 翻山越岭：山地按平原速度走 */
export function isArmyCultureMountainMarchImmune(army: Army): boolean {
    return hasTrait(army, GameConfig.CULTURE_COMBAT.MOUNTAIN_MARCH_IMMUNE_CULTURES);
}

/** 江河远近只在走出这么远（度，约 3 公里）后重查，查一次要扫全图河流 */
const RIVER_RECHECK_DEG = 0.03;
const riverSeen = new WeakMap<Army, { lat: number; lng: number; near: boolean }>();

function isArmyAlongRiver(army: Army): boolean {
    const { lat, lng } = army.getPosition();
    const seen = riverSeen.get(army);
    if (seen && Math.abs(seen.lat - lat) < RIVER_RECHECK_DEG && Math.abs(seen.lng - lng) < RIVER_RECHECK_DEG) return seen.near;
    const near = isNearStrategicRiver(lat, lng, GameConfig.CULTURE_COMBAT.BOAT_RIVER_KM);
    riverSeen.set(army, { lat, lng, near });
    return near;
}

/** 舟楫之利：海上、大江大河沿岸的行军倍率 */
export function getArmyBoatSpeedMultiplier(army: Army): number {
    const cfg = GameConfig.CULTURE_COMBAT;
    return hasTrait(army, cfg.BOAT_CULTURES) && (army.isOnSea || isArmyAlongRiver(army)) ? cfg.BOAT_SPEED_MULT : 1;
}

/** 平原疾行：平原上的行军倍率 */
export function getArmyCulturePlainSpeedMultiplier(army: Army): number {
    const cfg = GameConfig.CULTURE_COMBAT;
    return hasTrait(army, cfg.PLAIN_SPEED_BONUS_CULTURES) ? cfg.PLAIN_SPEED_BONUS_MULT : 1;
}

/** 萨拉森的军团正在热荒漠里走（不断粮、走得快），见 GameConfig MELEE_TRAITS.ORIE */
export function isArmyAtHomeInDesert(army: Army): boolean {
    if (army.isOnSea || meleeTraitCulture(army.getFactionId()) !== 'ORIE') return false;
    const { lat, lng } = army.getPosition();
    return envZoneAt(lat, lng) === 'HDS';
}

/** 波斯御道、马其顿乘胜疾追、萨拉森沙漠行军的陆上移速倍率，见 GameConfig MELEE_TRAITS */
export function getArmyMeleeTraitSpeedMultiplier(army: Army): number {
    const traits = GameConfig.CULTURE_COMBAT.MELEE_TRAITS;
    switch (meleeTraitCulture(army.getFactionId())) {
        case 'PERSIAN': return army.nearOwnCity ? traits.PERSIAN.speed : 1;
        case 'MACEDONIAN': return army.pursuitRemaining > 0 ? traits.MACEDONIAN.speed : 1;
        case 'ORIE': return isArmyAtHomeInDesert(army) ? traits.ORIE.desertSpeed : 1;
        default: return 1;
    }
}

/** 离任一己方据点是否在 km 公里以内 */
export function isNearOwnCity(army: Army, ownCities: readonly { latitude: number; longitude: number }[], km: number): boolean {
    const radiusDeg = km / GameConfig.MARCH_ATTRITION.KM_PER_DEGREE;
    const pos = army.getPosition();
    return ownCities.some((c) => getEuclideanDistance(pos, { lat: c.latitude, lng: c.longitude }) <= radiusDeg);
}

/**
 * 每帧减员 tick。返回本帧实际扣减的整数兵力（供 LegionManager 飘字），0 = 本帧无扣减。
 *
 * 整跳模型（主人裁定 2026-07-21）：断粮后向 attritionChunkSec 累计，攒满 ATTRITION_CHUNK_SEC
 * 一跳、一次提高 ATTRITION_CHUNK_RATE——不逐帧涓流，飘字天然 15 秒一跳、观众可读；单跳至少扣 1。
 * 一帧 dt 再大也只结一跳（余量留到下帧），避免暂停恢复后单帧暴扣。
 */
export function tickMarchAttrition(army: Army, deltaTime: number): number {
    const cfg = GameConfig.MARCH_ATTRITION;
    if (!cfg.ENABLED) return 0;
    if (army.isDestroyed) return 0;
    // 战斗暂停扣减：战斗结算按兵力锁配速（含 80% 翻盘阈值），外部掉血会搅乱六计判定（计时照走，在 LegionManager 累计）
    if (army.getIsInCombat()) return 0;
    // 战后休整：停表停扣（主人裁定：休整为战斗余韵；战斗中照走表但扣减暂停）
    if (army.isPostBattleResting?.()) return 0;
    // 🔴 [2026-09-11 主人定 / 2026-09-12 归位] 剧本军团不扣兵：**剧本武将身份（isScriptArmy）特权**，
    //    （原话「剧本军团没有 15 秒兵力消耗」）。2026-09-12 主人定「军本与乱斗分开」——
    //    这个「不扣兵」是剧本身份，不是行军豁免（scriptMarchExempt），故改判 isScriptArmy。
    //    不豁免的后果是实的：跑过 15 秒免费期后每 15 秒扣 15%/30%/45%……，
    //    剧本写死的 35000 兵会在抵达战场前被啃光，甚至归零触发「战败销毁」→ 剧本整条断掉。
    // 亚历山大恢复常规战略地图减兵（2026-09-13）。
    if (army.isScriptArmy && army.generalId !== 'gen_alexander_great') return 0;
    if ((army as { isFirstBattleMarch?: boolean }).isFirstBattleMarch || army.scriptMarchExempt) return 0;

    const troops = army.getTroops();
    if (troops <= 0) return 0;

    // 有「来去如风」「舟楫之利」的照常断粮，只是间隔拉长（陆 60 秒 / 海 120 秒）
    const chunkSec = getMarchAttritionChunkSec(army);

    // 🔴 [2026-11-05 主人定] 免费期＝整跳间隔：第 N 秒首减，之后每 N 秒一减
    //    （陆 15、海 30；有特长的陆 60、海 120）。
    const freeSupplySec = chunkSec;
    if (!isArmyOutOfSupply(army)) return 0;

    // 刚跨过免费期首帧：种子化为满 chunk，立刻触发第一次扣减（断粮即损，不等下一轮攒满）
    //
    // 🔴 [2026-08-26 修·15 秒跳变成 15+1 秒连跳] 原判据是 `attritionChunkSec === 0`，
    //    而每次扣减后 `-= ATTRITION_CHUNK_SEC` 恰好把它归零 —— 下一帧又被判成「首帧」
    //    重新种子化成满值，当场再扣一次。实测（scratch/_attr_probe.mts，dt=1s）：
    //      第 30s 扣 3825 → 第 31s 又扣 3251；第 45s / 第 46s 同样连跳……
    //    节奏成了 15s、1s、14s、1s…… 实际损耗几乎翻倍，与「15 秒整跳、飘字不刷屏」的定稿不符。
    //    改判「本帧是否**刚**跨过免费窗」：只有跨过那一刻才种子化，此后一律正常累计。
    const justRanOut = army.timeSinceSupply - deltaTime <= freeSupplySec;
    if (justRanOut) {
        army.attritionChunkSec = chunkSec + deltaTime;
    } else {
        army.attritionChunkSec += deltaTime;
    }
    if (army.attritionChunkSec < chunkSec) return 0;
    army.attritionChunkSec -= chunkSec;
    army.attritionChunkCount += 1;
    const escalatingRate = cfg.ATTRITION_CHUNK_RATE * army.attritionChunkCount;
    const loss = Math.min(
        troops,
        Math.max(1, Math.floor(troops * escalatingRate)),
    );
    if (loss <= 0) return 0;
    army.setTroops(troops - loss);
    return loss;
}

/**
 * 途经复位：距任一己方据点 ≤ RESET_RADIUS_KM 即 timeSinceSupply 与 attritionChunkSec 清零。
 * 「己方城」由调用方筛好传入（LegionManager 用 cityManager.getCitiesByFaction(army.getFactionId())，
 * 与 FollowResupplySystem 同款查询）；空 factionId 传空数组自然不命中。
 * 半径换算：km ÷ KM_PER_DEGREE → 度，用 getEuclideanDistance（与 FollowResupplySystem 口径一致）。
 * 静止军团也生效；返回是否真的发生了清零。
 */
export function resetSupplyTimerIfNearOwnCity(
    army: Army,
    ownCities: readonly { latitude: number; longitude: number }[],
): boolean {
    const cfg = GameConfig.MARCH_ATTRITION;
    if (!cfg.ENABLED) return false;
    if (army.isDestroyed) return false;
    if (army.timeSinceSupply === 0 && army.attritionChunkSec === 0 && army.attritionChunkCount === 0) return false;

    const radiusDeg = cfg.RESET_RADIUS_KM / cfg.KM_PER_DEGREE;
    const pos = army.getPosition();
    for (const city of ownCities) {
        const dist = getEuclideanDistance(pos, { lat: city.latitude, lng: city.longitude });
        if (dist <= radiusDeg) {
            army.timeSinceSupply = 0;
            army.attritionChunkSec = 0;
            army.attritionChunkCount = 0;
            return true;
        }
    }
    return false;
}
