import { Army } from './Army';
import { getLegionEliteLegionName, isCityGeneralEliteAnchor } from '../data/ExpeditionLegions';
import {
    getCityAnchoredGeneral,
    getCityAnchoredGenerals,
    getCityAnchoredGeneralsFast,
    isGeneralAnchoredAtCity,
} from '../data/CityGeneralBridge';
import { isGeneralOnStage } from '../data/generalOnStage';
import {getCityAnchoredStrategicMagnitude, emitFollowedLongDriveDeepBypassFx, getLongDriveDeepBypassChance, emitFollowedCityAnchoredDefensePulse} from '../combat/GeneralSkillCombat';
import {
    applyLegionSpawnTierToArmy,
    attachFactionGeneralToArmy,
    hasAvailableCityGeneral,
    makeArmyElite,
    markSpawnTierConsumed,
    noteCitySpawnTierFromLegion,
    setActiveLegionGeneralIdsProvider,
    type CitySpawnTierState,
} from './LegionSpawnTier';
import {
    lockGeneralAfterDefeat,
    lockEliteAfterDefeat,
    tickAndApplyDefeatCooldowns,
    isGeneralOnCooldown,
    isEliteOnCooldown,
} from './DefeatCooldown';
import { CityManager } from '../world/CityManager';
import { GameMap } from '../map/GameMap';
import { GameConfig } from '../config/GameConfig';
import { getCityMaxTroops } from '../config/CityConfig';
import { City, LatLng, SiegeData } from '../types/core';
import { cityToLatLng, getEuclideanDistance } from '../core/DistanceUtils';
import { getFollowedArmyId, spawnMapFloatingSmallText } from '../utils/MapFloatingText';
import {
    releaseFieldBattleCombatState,
    tryEngageFieldBattle,
    type LegionFieldBattleDeps,
} from './field/LegionFieldBattle';
import {
    moveLegionToCity as roadMarchMoveLegionToCity,
    type LegionRoadMarchDeps,
} from './march/LegionRoadMarch';
import {
    isArmyAtHomeInDesert,
    isNearOwnCity,
    resetSupplyTimerIfNearOwnCity,
    tickMarchAttrition,
} from './march/MarchAttritionSystem';
import { SpatialRegistry } from '../world/SpatialRegistry';
import { CombatSystem } from '../combat/CombatSystem';
import { LegionType } from '../types/UnitTypes';
import { roadRegistry } from '../roads/RoadRegistry';
import { buildingStyleToRegionType, getCityRegion, RegionType } from '../systems/RegionSystem';
import { getFactionCultureAt } from '../data/FactionCulture';
import { getGeneralCulture } from '../data/GeneralCulture';
import {
    applyLegionCultureComposition,
    getLegionTypeForCulture,
} from '../types/CultureFormations';
import { gameLog } from '../utils/GameLogger';
import { speechAnnouncer } from '../audio/SpeechAnnouncer';
import { getGeneralRecordByGeneralId, getGeneralStationCityId } from '../data/FactionGenerals';
import { meleeCapitalOf, meleeTraitCulture, restMeleeGenerals } from '../events/meleeRandomOwners';
import { armyGenerals } from './MeleeCorps';
import { FollowResupplySystem } from './FollowResupplySystem';
import { tickDeploy } from './DeployGate';
import { tickStuckLegionWatchdog } from '../debug/StuckLegionWatchdog';

export class LegionManager {
    private cityManager: CityManager;
    private map: GameMap;
    private armies: Army[] = [];
    private spatialRegistry: SpatialRegistry;

    private combatSystem: CombatSystem | null = null;
    private readonly roadMarchDeps: LegionRoadMarchDeps;
    private readonly fieldBattleDeps: LegionFieldBattleDeps;
    
    /** 相机跟随中的军团 id（用于 UI 高亮/定位） */
    private followedLegionId: string | null = null;
    /** 道路失败日志节流（armyId:targetId -> timestamp） */
    private roadFailureLogCooldown: Map<string, number> = new Map();
    /** 行军首段异常日志节流（armyId -> timestamp） */
    private marchDiagLogCooldown: Map<string, number> = new Map();
    /** 行军减兵复位查城的每帧缓存（factionId -> 己方城列表；update 开头清空，同帧归属变化最坏下一帧才复位，无感） */
    private ownCitiesFrameCache: Map<string, { latitude: number; longitude: number }[]> = new Map();
    private ownCitiesFrameCacheReady = false;

    constructor(cityManager: CityManager, map: GameMap) {
        this.cityManager = cityManager;
        this.map = map;
        this.spatialRegistry = SpatialRegistry.getInstance();
        setActiveLegionGeneralIdsProvider(() => this.getActiveGeneralIds());

        this.roadMarchDeps = {
            cityManager: this.cityManager,
            roadFailureLogCooldown: this.roadFailureLogCooldown,
            marchDiagLogCooldown: this.marchDiagLogCooldown,
            triggerSiege: (army, city) => this.triggerSiege(army, city),
        };
        this.fieldBattleDeps = {
            getArmies: () => this.armies,
            getSpatialRegistry: () => this.spatialRegistry,
            getCityManager: () => this.cityManager,
            getCombatSystem: () => this.combatSystem,
            removeArmy: (a) => this.removeArmy(a),
            triggerSiege: (a, c) => this.triggerSiege(a, c),
            dequeueArmyFromThirdPartyWaiters: (armyId) => this.dequeueArmyFromThirdPartyWaiters(armyId),
        };

        // [HEX GRID] 将所有城市注册为静态障碍物
        this.refreshCityRegistry();

        // [NEW] Subscribe to City Manager updates for physics sync
        this.cityManager.setOnCityUpdated(() => this.markCityRegistryDirty());

        // [NEW] Subscribe to Road Registry updates
        roadRegistry.onRoadsUpdated(() => this.recalculateAllLegionPaths());
    }

    /**
     * [NEW] 将所有城市注册到 SpatialRegistry 作为障碍物
     * 确保军队不能移动到城市格子上.
     * Should be called after cities are loaded or updated.
     */
    /**
     * 🔴 [2026-09-03 修·行军卡] 改成**每帧至多重建一次**。
     *    这个方法挂在 CityManager.setOnCityUpdated 上，而 updateCity **改兵力也会触发**
     *    （募兵、驻军并入、攻城扣兵都走它）—— 一帧内能触发几十次，每次都 clear + 重新
     *    push 1027 条（离线实测单次 0.30ms，几十次就是十几毫秒，纯浪费）。
     *    城的坐标是静态的，索引只在「城的集合变了」时才需要重建，改兵力根本不影响它。
     *    现在只置脏标志，真正重建推迟到 update() 开头做一次。
     */
    public markCityRegistryDirty(): void {
        this.cityRegistryDirty = true;
        this.ownCitiesFrameCacheReady = false;
    }

    /** 每帧开头调用：脏了才重建（见 markCityRegistryDirty） */
    private flushCityRegistryIfDirty(): void {
        if (!this.cityRegistryDirty) return;
        this.cityRegistryDirty = false;
        this.refreshCityRegistry();
    }

    public refreshCityRegistry(): void {
        this.cityRegistryDirty = false;
        this.spatialRegistry.clearCityRegistry();
        const cities = this.cityManager.getCities();
        let logCount = 0;
        for (const city of cities) {
            this.spatialRegistry.registerCity(city.latitude, city.longitude, city.factionId || 'neutral', city.id);

            if (logCount < 3) {
                gameLog('world', `[LegionManager] Registering City ${city.name} at (${city.latitude.toFixed(2)},${city.longitude.toFixed(2)})`);
                logCount++;
            }
        }
        gameLog('world', `🏛️ [SpatialRegistry] 已注册 ${cities.length} 个城市节点作为据点索引`);
    }

    /**
     * Store combat system
     */
    public initContactEngine(combatSystem: CombatSystem): void {
        this.combatSystem = combatSystem;
        combatSystem.onFieldBattleEnd = releaseFieldBattleCombatState;
    }

    private siegeManager: any | null = null; // Use any to avoid circular import type issues if strict
    private followResupplySystem: FollowResupplySystem | null = null;

    public setFollowResupplySystem(system: FollowResupplySystem | null): void {
        this.followResupplySystem = system;
    }

    public setSiegeManager(siegeManager: any): void {
        this.siegeManager = siegeManager;
    }

    /** 城索引脏标志：改兵力等高频更新只置脏，真正重建每帧至多一次 */
    private cityRegistryDirty = false;

    public getSpatialRegistry(): SpatialRegistry {
        return this.spatialRegistry;
    }





    /**
     * Get the list of all armies managed by this manager.
     */
    public getArmies(): Army[] {
        return this.armies;
    }

    /** 场上未灭军团数（沙盒上限统计用） */
    public getActiveLegionCount(): number {
        return this.armies.filter((a) => a.type === 'legion' && !a.isDestroyed).length;
    }

    public canSpawnMoreLegions(): boolean {
        return this.getActiveLegionCount() < GameConfig.LEGION.MAX_ACTIVE_LEGIONS;
    }

    /** 若场上军团超过上限，按兵力从低到高裁掉多余（纠正旧存档/漏检） */
    public trimLegionsToCap(): void {
        const max = GameConfig.LEGION.MAX_ACTIVE_LEGIONS;
        const legions = this.armies.filter(
            (a) => a.type === 'legion' && !a.isDestroyed,
        );
        if (legions.length <= max) return;

        legions.sort((a, b) => a.getTroops() - b.getTroops());
        const excess = legions.length - max;
        for (let i = 0; i < excess; i++) {
            const legion = legions[i];
            console.warn(`[LegionManager] 超上限裁撤: ${legion.name} (${legion.getTroops()} 兵)`);
            legion.destroy();
            this.removeArmy(legion);
        }
        gameLog('army', `[LegionManager] 军团已裁至 ${this.getActiveLegionCount()}/${max}`);
    }

    public getLegionById(id: string): Army | undefined {
        return this.armies.find(a => a.id === id);
    }

    public setFollowedLegionId(id: string | null): void {
        if (this.followedLegionId && this.followedLegionId !== id) {
            this.followResupplySystem?.clearForArmy(this.followedLegionId);
        }
        if (!id && this.followedLegionId) {
            this.followResupplySystem?.clearForArmy(this.followedLegionId);
        }
        this.followedLegionId = id;
    }

    public isFollowedLegion(army: Army | string): boolean {
        if (!this.followedLegionId) return false;
        const id = typeof army === 'string' ? army : army.id;
        return id === this.followedLegionId;
    }

    public getFollowedLegion(): Army | undefined {
        if (!this.followedLegionId) return undefined;
        return this.getLegionById(this.followedLegionId);
    }

    public hasMovingLegions(): boolean {
        return this.armies.some(army => !army.isIdle());
    }

    public addArmy(army: Army, force = false): void {
        // [FIX] Idempotency: Avoid adding the same army multiple times
        if (this.armies.includes(army)) return;

        if (
            !force &&
            army.type === 'legion' &&
            !army.isDestroyed &&
            !this.canSpawnMoreLegions()
        ) {
            console.warn(
                `[LegionManager] 已达军团上限 ${GameConfig.LEGION.MAX_ACTIVE_LEGIONS}，拒绝加入: ${army.name}`
            );
            return;
        }

        this.armies.push(army);
        // Register initial position
        const pos = army.getPosition();
        this.spatialRegistry.registerArmy(army, pos.lat, pos.lng);
    }

    /** 文化阵型：优先据点 cities_v2.region，否则坐标多边形（梅尔夫等边界点可能落不到任何区 → 中原兜底） */
    private resolveCultureRegion(
        pos: { lat: number; lng: number },
        cityId?: string | null,
        factionId?: string | null,
        generalId?: string | null,
    ): RegionType {
        // 武将/势力文化优先（与 AGENTS.md「武将文化＝势力文化」同口径），避免跨区出征或野战刷敌按坐标误判成中原
        const style = (generalId ? getGeneralCulture(generalId) : undefined)
            ?? (factionId ? getFactionCultureAt(factionId, undefined) : undefined);
        const byCulture = buildingStyleToRegionType(style);
        if (byCulture) return byCulture;
        const city = cityId ? this.cityManager.getCity(cityId) : undefined;
        return getCityRegion({
            latitude: pos.lat,
            longitude: pos.lng,
            region: city?.region,
        });
    }

    /**
     * [AI] 创建新军团并加入管理器
     * 供 RecruitmentSystem 和其他 AI 模块使用
     */
    public createArmy(config: {
        name: string;
        factionId: string;
        position: { lat: number; lng: number };
        troops: number;
        legionType?: LegionType;
        sourceCityId?: string; // [NEW] Source City
    }): Army | null {
        if (!this.canSpawnMoreLegions()) {
            return null;
        }

        const region = this.resolveCultureRegion(config.position, config.sourceCityId, config.factionId);
        const legionType = getLegionTypeForCulture(region);
        const troops = Math.floor(config.troops);
        if (troops < GameConfig.LEGION.MIN_ARMY_SIZE) {
            return null;
        }

        const army = new Army(
            this.map,
            { lat: config.position.lat, lng: config.position.lng },
            null, // targetCity
            troops,
            config.factionId,
            () => { }, // onArrive callback
            undefined, // onBattleTick
            undefined, // destination
            config.name,
            legionType
        );
        army.type = 'legion';
        army.cultureRegion = region;
        army.setSpatialRegistry(this.spatialRegistry); // [NEW] Link registry
        if (config.sourceCityId) {
            army.setSourceCityId(config.sourceCityId);
            army.homeCityId = config.sourceCityId;
        }

        applyLegionCultureComposition(army, region);
        this.addArmy(army);
        this.applyLegionTier(army);
        return army;
    }

    /**
     * 军团分层（有 CITY_ELITE_LEGIONS 的据点）：
     *   - 无番号映射 → 保持募兵默认「{城名}军团」。
     *   - ≥4万 → 在据点配额允许时补精锐/将领。
     *   - &lt;4万 → 四档各 25%（仅仍可用档位）：普通 / 仅精锐 / 仅将领 / 精锐+将领；据点将领/精锐各只能出一次。
     *   出生定档，精锐番号不降级；长到 4万 由 tickLegionTiers 在配额内补全。
     */
    private applyLegionTier(army: Army): void {
        const cityId = army.homeCityId ?? army.getSourceCityId();
        const city = cityId ? this.cityManager.getCity(cityId) : undefined;
        applyLegionSpawnTierToArmy(army, city);
    }

    /** 当前地图上所有活跃军团携带的 generalId 集合 */
    public getActiveGeneralIds(): ReadonlySet<string> {
        const set = new Set<string>();
        for (const army of this.armies) {
            if (!army.isDestroyed && army.type === 'legion' && army.generalId && !army.isScriptArmy) {
                set.add(army.generalId);
                for (const id of army.staffGeneralIds) set.add(id);
            }
        }
        return set;
    }

    /** 扫描现有军团，反推各据点将/精消耗（开局与热更后；一个据点多武将时仅当全部在场武将均已出征才标 used） */
    public syncCitySpawnTierConsumption(): void {
        const cities = this.cityManager.getCities();
        const activeGenIds = this.getActiveGeneralIds();
        for (const city of cities) {
            city.spawnGeneralUsed = false;
            city.spawnEliteUsed = false;
        }
        for (const army of this.armies) {
            if (army.isDestroyed || army.type !== 'legion') continue;
            const cityId = army.homeCityId ?? army.getSourceCityId();
            if (cityId) {
                const city = this.cityManager.getCity(cityId);
                // 🔴 [2026-10-21] 历史模式军团随武将换了势力时，出身城仍属出身势力（子受＝商、朝歌＝周）也要算「已出征」，否则同一武将会被再掷一次
                if (city && (city.factionId === army.getFactionId() || city.factionId === army.getHomeFactionId())) {
                    const onStageGenerals = getCityAnchoredGeneralsFast(city.id).filter((g) => isGeneralOnStage(g.generalId));
                    const allGeneralsUsed =
                        onStageGenerals.length > 0 && onStageGenerals.every((g) => activeGenIds.has(g.generalId));
                    if (army.isElite) {
                        city.spawnEliteUsed = onStageGenerals.length > 1 ? allGeneralsUsed : true;
                    }
                    if (army.generalId && isGeneralAnchoredAtCity(city.id, army.generalId)) {
                        city.spawnGeneralUsed = allGeneralsUsed;
                    }
                }
            }
            if (army.generalId) {
                if (army.isElite) { const canonicalEliteName = getLegionEliteLegionName(army); if (canonicalEliteName) army.name = canonicalEliteName; }
                const anchoredCityId = getGeneralStationCityId(army.generalId);
                const c = anchoredCityId ? this.cityManager.getCity(anchoredCityId) : undefined;
                if (c) {
                    const onStageGenerals = getCityAnchoredGeneralsFast(c.id).filter((g) => isGeneralOnStage(g.generalId));
                    const allGeneralsUsed =
                        onStageGenerals.length > 0 && onStageGenerals.every((g) => activeGenIds.has(g.generalId));
                    c.spawnGeneralUsed = allGeneralsUsed;
                    if (onStageGenerals.length > 1) {
                        c.spawnEliteUsed = allGeneralsUsed;
                    }
                }
            }
        }
        tickAndApplyDefeatCooldowns(cities);
    }

    /**
     * 每季扫描：兵力长到 ≥4万 的军团在据点配额允许时补精锐/将领。
     * 普通军团长到 4万 → 精锐+名将（若未消耗）；已是精锐（无将）的小军长到 4万 → 补名将。
     * 由 RecruitmentSystem 每季调用一次。
     */
    public tickLegionTiers(): void {
        const threshold = GameConfig.LEGION_TIER.PROMOTE_TROOPS; // 大军线 4 万（与远征无关）
        for (const army of this.armies) {
            if (army.isDestroyed || army.type !== 'legion') continue;
            if (army.getTroops() < threshold) continue;
            if (army.isElite && army.generalId) continue;

            const eliteName = getLegionEliteLegionName(army);
            if (!eliteName) continue;

            const cityId = army.homeCityId ?? army.getSourceCityId();
            const city = cityId ? this.cityManager.getCity(cityId) : undefined;
            const state: CitySpawnTierState = city ?? {};
            const atAnchor = isCityGeneralEliteAnchor(cityId);
            const canGeneral =
                atAnchor && !state.spawnGeneralUsed && !!cityId && !isGeneralOnCooldown(cityId) && hasAvailableCityGeneral(cityId);
            const canElite = !state.spawnEliteUsed && !!cityId && !isEliteOnCooldown(cityId);

            if (army.isElite && !army.generalId) {
                if (!canGeneral) continue;
                if (attachFactionGeneralToArmy(army)) {
                    markSpawnTierConsumed(state, { general: true });
                    noteCitySpawnTierFromLegion(city, army);
                }
                continue;
            }

            if (!canElite && !canGeneral) continue;

            if (canElite) {
                const applied = makeArmyElite(army, eliteName, canGeneral);
                markSpawnTierConsumed(state, {
                    elite: applied.elite,
                    general: applied.general && canGeneral,
                });
            } else if (canGeneral) {
                if (attachFactionGeneralToArmy(army)) {
                    markSpawnTierConsumed(state, { general: true });
                }
            }
            noteCitySpawnTierFromLegion(city, army);
        }
    }

    /**
     * [NEW] 刷新所有现有军队的文化阵型和比例（用于编辑器保存后热更新）
     */
    public refreshCultureFormations(): void {
        gameLog('army', `[LegionManager] 刷新所有现有军队的文化阵型...`);
        this.armies.forEach(army => {
            const pos = army.getPosition();
            const region = this.resolveCultureRegion(pos, army.homeCityId ?? army.getSourceCityId(), army.getFactionId(), army.generalId);
            army.cultureRegion = region;
            applyLegionCultureComposition(army, region);
        });
    }

    public removeArmy(army: Army): void {
        this.siegeManager?.dequeueArmyFromThirdPartyWaiters?.(army.id);
        this.followResupplySystem?.clearForArmy(army.id);
        this.armies = this.armies.filter(a => a !== army);

        // Remove from registry
        const pos = army.getPosition();
        this.spatialRegistry.unregisterArmy(army, pos.lat, pos.lng);
    }

    public update(deltaTime: number): void {
        // 开局集结闸门：只在游戏确实在跑（deltaTime>0）时推进，到点触发「选跟随 + 全军拔营」。
        // 🔴 必须放在这里而不是按真实时间自跑：首发军团在 boot 阶段就生成了，那时游戏还暂停着。
        if (deltaTime > 0) tickDeploy();
        this.flushCityRegistryIfDirty(); // 城索引每帧至多重建一次（见 markCityRegistryDirty）
        this.ownCitiesFrameCache.clear(); // 行军减兵复位查城的每帧缓存，跨帧失效
        this.ownCitiesFrameCacheReady = false;
        this.armies.forEach(army => {
            if (army.isDestroyed || army.getTroops() <= 0) return;
            if (army.getIsInCombat() && this.combatSystem && !this.combatSystem.hasActiveCombatParticipant(army.id)) {
                army.clearExternalCombatState();
            }
            const oldPos = army.getPosition();

            // Skip movement if army is in blocked cooldown
            if (army.isBlocked()) {
                army.update(deltaTime);
                return;
            }

            army.update(deltaTime);
            const newPos = army.getPosition();

            if (
                this.followResupplySystem &&
                this.isFollowedLegion(army) &&
                !army.getIsInCombat()
            ) {
                this.followResupplySystem.update(army);
            }

            const isExemptStoryMarch =
                !!army.scriptMarchExempt ||
                !!(army as any).isFirstBattleMarch ||
                !!army.isScriptArmy;
            if (!isExemptStoryMarch) {
                // 坚壁清野：本城被攻击（含沿途/排队/已开战）时来犯军每秒减兵，技挂录入锚将
                this.tickApproachAttrition(army, deltaTime);

                // 行军减兵（远输困境）：断粮计时 → 途经己方据点复位 → 超时扣减
                this.tickMarchAttritionPipeline(army, deltaTime);
            }
            if (army.isDestroyed) return;

            // 行军 ZOC：进入非己方据点（含叛军 panshu）控制范围必须先停攻，不可绕路穿过
            if (
                !army.getIsInCombat() &&
                !army.isIdle() &&
                !army.isPostBattleResting?.()
            ) {
                const zocCity = this.findHostileCityInZOC(army);
                if (zocCity) {
                    gameLog(
                        'legionSiege',
                        `🛡️ [LegionManager] ${army.name} 进入【${zocCity.name}】控制范围，强制攻城（不可绕过）`
                    );
                    // 先存档再攻城：勿 stop(false) 清空战前路径，否则战后无法 resume
                    army.stopMovement(true);
                    // 存档后再收位：setPosition 会清行军路径，先收位会毁掉战前存档
                    this.clampArmyToSiegeRing(army, zocCity, oldPos);
                    army.setTargetCity(zocCity);
                    this.triggerSiege(army, zocCity);
                    return;
                }
            }

            // 1. Check for Siege Trigger (City Collision)
            // logic: If army finished moving (idle) and is at the designated siege point, trigger fallback siege.
            if (army.isIdle() && !army.getIsInCombat()) {
                if (this.siegeManager?.isArmyWaitingSiege(army.id)) {
                    return;
                }

                const targetCity = army.getTargetCity();
                if (targetCity) {
                    // [FIX] targetCity 可能是旧引用（城市易手后 factionId 过期），每帧用 CityManager 最新数据校正
                    const latestTargetCity = this.cityManager.getCity(targetCity.id) || targetCity;
                    const isAllied = (globalThis as any).window?.game?.playerHero?.isAlliedPair?.(latestTargetCity.factionId, army.getFactionId()) === true;
                    const isHostile = latestTargetCity.factionId !== army.getFactionId() && !isAllied && latestTargetCity.id !== (army as any).lastDrawCityId;
                    if (isHostile) {
                        const dist = getEuclideanDistance(newPos, { lat: latestTargetCity.latitude, lng: latestTargetCity.longitude });
                        // Arrival threshold
                        if (dist <= 0.2) {
                            // 已有攻城战时仍走 triggerSiege → onArmyArrive（同旗加入 / 第三方排队 / 新开战）
                            gameLog('legionSiege', `🏯 [LegionManager] ${army.name} arrived at hostile city ${latestTargetCity.name} (${dist.toFixed(4)}). Triggering Siege!`);
                            this.clampArmyToSiegeRing(army, latestTargetCity, oldPos);
                            if (this.triggerSiege(army, latestTargetCity) === 'skipped') army.setTargetCity(null);
                            return; // Stop processing this army
                        }
                    } else {
                        // 已变为友城，清理旧目标，避免重复触发“友城到达→攻城中止”噪音
                        army.setTargetCity(null);
                    }
                }
            }

            // 2. Check for Army Collision (Field Battle - Option B)
            if (!army.getIsInCombat()) { 
                // [NEW] Avoid preempting sieges: if I am a garrison, I don't initiate field battles.
                // Let the enemy trigger the siege against my city instead.
                let iAmGarrison = false;
                if (
                    army.isIdle() &&
                    !(army as { forceFirstBattleField?: boolean }).forceFirstBattleField &&
                    !(army as { isFirstBattleFieldEnemy?: boolean }).isFirstBattleFieldEnemy
                ) {
                    const nearestCity = this.cityManager.getNearestCity(null, { latitude: newPos.lat, longitude: newPos.lng });
                    if (nearestCity && nearestCity.factionId === army.getFactionId()) {
                        if (getEuclideanDistance(newPos, { lat: nearestCity.latitude, lng: nearestCity.longitude }) <= 0.2) {
                            iAmGarrison = true;
                        }
                    }
                }

                if (!iAmGarrison) {
                    if (tryEngageFieldBattle(this.fieldBattleDeps, army, oldPos, newPos)) {
                        return;
                    }
                }
            }

            // [NEW] No more strict block logic or traffic jams!
            // Armies can now pass through friendly armies or neutrals freely.
            // SpatialRegistry sync is already handled by Army.setPosition/moveArmy.
        });

        // 军团卡死看门狗（DEV 诊断，不改玩法）：静止超时即把现场状态落盘，见 StuckLegionWatchdog
        if (import.meta.env.DEV) tickStuckLegionWatchdog(this.armies, deltaTime);

        // 阵亡军团：清路径，延迟移出管理器（尸体由 GlobalUnitRenderer 保留 CORPSE_DISPLAY_MS）
        const corpseMs = GameConfig.LEGION.CORPSE_DISPLAY_MS;
        for (let i = this.armies.length - 1; i >= 0; i--) {
            const army = this.armies[i];
            if (!army.isDestroyed) continue;

            // 战败冷却与尸体显示彻底解耦：
            // 军团一旦判定阵亡（且非 disband），立刻给其锚点城挂将/精冷却，
            // 不再等待 CORPSE_DISPLAY_MS 的延迟 removeArmy。
            const defeatLocked = (army as Army & { _defeatCooldownLocked?: boolean })._defeatCooldownLocked;
            if (!army.wasDisbanded && !defeatLocked) {
                restMeleeGenerals(armyGenerals(army));
                this.regroupRomanSurvivors(army);
                const cityId = army.homeCityId ?? army.getSourceCityId();
                if (cityId) {
                    if (army.generalId) lockGeneralAfterDefeat(cityId);
                    if (army.isElite) lockEliteAfterDefeat(cityId);
                }
                (army as Army & { _defeatCooldownLocked?: boolean })._defeatCooldownLocked = true;
            }

            const scheduled = (army as Army & { _corpseRemovalScheduled?: boolean })._corpseRemovalScheduled;
            if (scheduled) continue;

            (army as Army & { _corpseRemovalScheduled?: boolean })._corpseRemovalScheduled = true;
            setTimeout(() => {
                if (this.armies.includes(army)) {
                    this.removeArmy(army);
                }
            }, corpseMs);
        }
    }

    /** 罗马残部重整：战败军团的一部分人逃回首都。首都正被围着就进不去，见 GameConfig MELEE_TRAITS.ROMA */
    private regroupRomanSurvivors(army: Army): void {
        const factionId = army.getFactionId();
        if (army.defeatedTroops <= 0 || meleeTraitCulture(factionId) !== 'ROMA') return;
        const capital = this.cityManager.getCity(meleeCapitalOf(factionId) ?? '');
        if (!capital || this.isCityBeingSieged(capital.id)) return;
        const before = capital.troops || 0;
        const survivors = Math.floor(army.defeatedTroops * GameConfig.CULTURE_COMBAT.MELEE_TRAITS.ROMA.survivorRate);
        capital.troops = Math.max(before, Math.min(before + survivors, getCityMaxTroops(capital.type, capital.buildingStyle)));
        this.cityManager.updateCityLabel(capital.id);
        gameLog('army', `🛡️ [残部重整] ${army.name} 战败，${capital.troops - before} 人逃回【${capital.name}】`);
    }

    public isArmyWaitingSiege(armyId: string, cityId?: string): boolean {
        return this.siegeManager?.isArmyWaitingSiege?.(armyId, cityId) ?? false;
    }

    /** 本城是否正被攻打（围城/在途/排队）——宽口径，募兵等通用判定用 */
    public isCityUnderAttack(cityId: string): boolean {
        return this.siegeManager?.isCityUnderAttack?.(cityId) ?? false;
    }

    /**
     * 本城是否正在被攻城——严格口径：只认真打起来的攻城战（hasActiveSiegeAt），
     * 敌军仅在途/迫近不算。军团回援判定专用（AGENTS.md 军团回援与收复规则）。
     */
    public isCityBeingSieged(cityId: string): boolean {
        return this.siegeManager?.hasActiveSiegeAt?.(cityId) ?? false;
    }

    /** 若该军团正参与某座城的攻城战，返回该城 id；否则返回 null */
    public getActiveSiegeCityIdForArmy(army: Army): string | null {
        return this.siegeManager?.getActiveSiegeCityIdForArmy?.(army) ?? null;
    }

    /** 残兵撤回本城：本城守城战进行中则作为守方加入，成功返回 true */
    public tryJoinCityDefense(army: Army, cityId: string): boolean {
        return this.siegeManager?.tryJoinCityDefense?.(army, cityId) ?? false;
    }

    public dequeueArmyFromThirdPartyWaiters(armyId: string): boolean {
        return this.siegeManager?.dequeueArmyFromThirdPartyWaiters?.(armyId) ?? false;
    }

    public abortCitySiege(cityId: string): void {
        this.siegeManager?.abortCitySiege?.(cityId);
    }

    /**
     * 将指定军团从任何正在进行的攻城战、野战或排队状态中干净断开，
     * 并重置其战斗/受阻/碰撞/战后休整状态，使其可立即接受新行军指令。
     */
    public disconnectArmyFromCombat(armyId: string): void {
        this.siegeManager?.disconnectArmyFromSiege?.(armyId);
        this.dequeueArmyFromThirdPartyWaiters(armyId);

        if (this.combatSystem) {
            for (const bf of this.combatSystem.getActiveBattleFields()) {
                if (bf.isOver || !bf.hasParticipant(armyId)) continue;
                bf.abortWithoutSettlement();
                for (const u of [...bf.getAttackerUnits(), ...bf.getDefenderUnits()]) {
                    const src = (u.getEntity?.() ?? (u as any).sourceObject) as Army | undefined;
                    if ((u.unitType === 'legion' || u.unitType === 'army') && src && !src.isDestroyed) {
                        src.clearExternalCombatState?.();
                        src.setCombatState?.(false);
                        src.ignoreCityCollision = false;
                        src.ignoreUnitCollision = false;
                        src.clearBlocked?.();
                        if (u.id !== armyId && src.hasSavedMarchState?.()) {
                            src.resumeMovement?.();
                        }
                    }
                }
            }
            for (const b of this.combatSystem.getActiveBattles()) {
                if (b.isOver || (b.attacker.id !== armyId && b.defender.id !== armyId)) continue;
                b.isOver = true;
                for (const u of [b.attacker, b.defender]) {
                    const src = (u.getEntity?.() ?? (u as any).sourceObject) as Army | undefined;
                    if (src && !src.isDestroyed) {
                        src.clearExternalCombatState?.();
                        src.setCombatState?.(false);
                        src.ignoreCityCollision = false;
                        src.ignoreUnitCollision = false;
                        src.clearBlocked?.();
                        if (u.id !== armyId && src.hasSavedMarchState?.()) {
                            src.resumeMovement?.();
                        }
                    }
                }
            }
        }

        const army = this.getLegionById(armyId);
        if (army && !army.isDestroyed) {
            army.clearExternalCombatState();
            army.setCombatState(false);
            army.clearPostBattleRest();
            army.clearBlocked();
            army.clearSavedMarchState();
            army.ignoreCityCollision = false;
            army.ignoreUnitCollision = false;
            army.weakCheckAfterBattle = false;
            army.isRetreatingHome = false;
            army.setVisible(true);
            army.setSpeedMultiplier(1.0);
        }
    }

    /**
     * 触发攻城。返回 'siege' = 正常开战；'skipped' = 已跳过。
     */
    public triggerSiege(army: Army, targetCity: City): 'siege' | 'skipped' {
        if (!this.siegeManager) {
            console.warn('[LegionManager] SiegeManager not linked! Cannot trigger siege.');
            return 'siege';
        }

        if (!targetCity) {
            console.error(`[LegionManager] Invalid targetCity passed to triggerSiege.`);
            return 'siege';
        }

        if (army.isDestroyed || army.getTroops() <= 0) return 'siege';
        if (army.getIsInCombat()) return 'siege'; // Already busy
        if (this.siegeManager?.isArmyWaitingSiege(army.id)) return 'siege';

        // 🔴 [2026-09-11 主人定] 剧本行军豁免：赶赴战场途中不攻城。
        //    这是**攻城总咽喉**，放这一句即覆盖全部攻城路径：
        //    目标城抵达(500) / 沿路行军(LegionRoadMarch 341·378) / 行为树动作(827) / 撞驻军转攻城(LegionFieldBattle 167)。
        const armyAny = army as any;
        if (
            army.scriptMarchExempt ||
            armyAny.forceFirstBattleField ||
            armyAny.isFirstBattleFieldEnemy
        ) return 'skipped';

        // 经典战攻城专属锁定：经典战攻城军团只攻指定经典战目标城，且经典战锁定中的目标城不允许非经典战军团抢攻
        if (armyAny.isFirstBattleHero && armyAny.firstBattleTargetCityId && targetCity.id !== armyAny.firstBattleTargetCityId) {
            return 'skipped';
        }
        if (
            (targetCity as any)._firstBattleLockedForHero &&
            !armyAny.isFirstBattleHero &&
            !armyAny.isFirstBattleSiegeEnemy &&
            !army.isScriptArmy
        ) {
            return 'skipped';
        }

        // 战术模式 300s 倒计时打平后，攻击军团需换一个目标攻击，不再原地复攻刚打平的城
        if ((army as any).lastDrawCityId) {
            if (targetCity.id === (army as any).lastDrawCityId) {
                return 'skipped';
            }
            (army as any).lastDrawCityId = null;
        }

        if (targetCity.factionId === army.getFactionId() || (globalThis as any).window?.game?.playerHero?.isAlliedPair?.(targetCity.factionId, army.getFactionId())) {
            army.setTargetCity(null);
            army.stopMovement(true);
            return 'siege';
        }

        gameLog('legionSiege', `🏯 ${army.name} 攻城【${targetCity.name}】`);

        army.stopMovement(true);
        army.setCombatState(true, 'siege', { lat: targetCity.latitude, lng: targetCity.longitude });

        // isDynamic：沙盒 AI/碰撞攻城胜后交还 BT，禁止默认 garrison 清存档锁死原地
        const siegeData: SiegeData = {
            ...(army.siegeMissionData ?? {}),
            defenderCityId: targetCity.id,
            attackerFactionId: army.getFactionId(),
            isDynamic: !(army.siegeMissionData?.afterBattleChain?.length || army.siegeMissionData?.afterBattle),
        };

        this.siegeManager.startSiegeWithArmy(army, siegeData);
        return 'siege';
    }

    /**
     * Rename a legion (e.g., when commander changes: 王翦军 → 王贲军)
     */
    public renameLegion(armyIdOrName: string, newName: string): boolean {
        // Find by ID first, then by name
        let army = this.getLegionById(armyIdOrName);
        if (!army) {
            army = this.armies.find(a => a.name === armyIdOrName && !a.isDestroyed);
        }

        if (army) {
            gameLog('army', `📛 [LegionManager] Renaming "${army.name}" → "${newName}"`);
            army.name = newName;
            return true;
        }

        console.warn(`[LegionManager] Cannot rename: Legion "${armyIdOrName}" not found.`);
        return false;
    }


    /** 当前位置是否已进入敌方/叛军据点攻城圈 */
    private findHostileCityInZOC(army: Army): City | null {
        // 🔴 [2026-08-26 主人「军团走海路无法上岸，一会卡着」] 海上军团免疫 ZOC 拦截。
        //    findHostileCityNear 只按经纬距离找敌城，**完全不分海陆**。军团走海路时
        //    只要漂进沿岸任一敌方港口的 COMBAT_RADIUS，就会被强制停船、
        //    clampArmyToSiegeRing 收到环上（人还在海里）、triggerSiege 开打 ——
        //    舰队就此卡死在海面，永远走不到对岸。海路两端本就是港口城，
        //    途经敌港被拦是必然事件，所以跨海行军几乎注定卡住。
        //    按常理与史实：舰队路过敌方港口不会被强拉上岸攻城，到目标港才登陆。
        //    上岸后 isOnSea 转 false，ZOC 立即恢复正常；抵达目标城的攻城由
        //    下方 isIdle() 的 arrival 分支照常触发，不走 ZOC 这条路。
        if (army.isOnSea) return null;
        return this.findHostileCityNear(army.getPosition(), army.getFactionId(), army);
    }

    /**
     * 高速军团（骑兵×兵贵神速×高倍速）一帧步距可达 0.06+，越过 COMBAT_RADIUS 停步线
     * 才被逐帧检测发现，停得离城过近甚至穿心。停步后把越线部分沿「城→军团」方向收回
     * 到线上：同一帧渲染前完成，观感即「冲到停步线停住」，所有军团停在同一条线。
     * 必须在 stopMovement(true) 之后调用——setPosition 对行军中军团会清路径，先收位会毁战前存档。
     * @param fallbackFrom 本帧移动前坐标；军团恰好踩在城心（方向不可求）时用它定方向
     */
    private clampArmyToSiegeRing(army: Army, city: City, fallbackFrom: LatLng): void {
        const ring = GameConfig.SIEGE.COMBAT_RADIUS;
        const cityPos = { lat: city.latitude, lng: city.longitude };
        const pos = army.getPosition();
        if (getEuclideanDistance(pos, cityPos) >= ring) return;
        let dirLat = pos.lat - cityPos.lat;
        let dirLng = pos.lng - cityPos.lng;
        let len = Math.sqrt(dirLat * dirLat + dirLng * dirLng);
        if (len < 1e-9) {
            dirLat = fallbackFrom.lat - cityPos.lat;
            dirLng = fallbackFrom.lng - cityPos.lng;
            len = Math.sqrt(dirLat * dirLat + dirLng * dirLng);
            if (len < 1e-9) return; // 连上一帧也在城心：放弃收位（极端罕见）
        }
        army.setPosition(cityPos.lat + (dirLat / len) * ring, cityPos.lng + (dirLng / len) * ring);
    }

    /** 供 AI：军团站在敌对据点 ZOC 内时必须先处理该城 */
    public findHostileCityNear(pos: LatLng, factionId: string, army?: Army | null): City | null {
        // 🔴 [2026-09-11 主人定] 剧本行军豁免：赶赴战场途中，沿途敌城一律不算「必须先处理」。
        //    不返回 null 的后果：行为树 HasTarget 会因 ZOC 强制攻城，把剧本军钉在城下（见本函数上方 466 行）。
        if (
            army?.scriptMarchExempt ||
            (army as { forceFirstBattleField?: boolean } | null)?.forceFirstBattleField ||
            (army as { isFirstBattleFieldEnemy?: boolean } | null)?.isFirstBattleFieldEnemy
        ) return null;

        // 长驱深入(str_11)：挂该技的武将按 magnitude 概率绕 small_city / stockade。
        const smallCityBypassChance = army ? getLongDriveDeepBypassChance(army) : 0;
        const zoc = GameConfig.SIEGE.COMBAT_RADIUS;
        let nearest: City | null = null;
        let minDist = Infinity;

        // 🔴 [2026-09-03 修·行军卡] 原来这里逐帧扫**全部 1027 座城**，而这个函数在
        //    LegionManager.update 的每军团循环里被调 —— 99 军团 × 1027 城 = 10 万次/帧。
        //    改走已有的桶索引（BUCKET_SIZE 0.2° vs ZOC 0.15° → 只碰 ~4 个桶）。
        //    离线实测（scratch/bench_zoc_scan.mts，真实城池坐标）：2.17ms/帧 → 0.07ms/帧，
        //    快 30.6 倍，且 99 个军团的判定结果与线性扫**完全一致**
        //    （两边距离函数同为 getEuclideanDistance，都走 shortestLongitudeDelta）。
        //
        //    ⚠️ 索引里的 factionId 是注册那一刻的快照，会过期；这里只拿它做**邻近筛选**，
        //    阵营/城型一律回 cityManager 取实时对象。城的坐标是静态的，位置永远不会过期。
        const nearbyIds = this.spatialRegistry.getCitiesInRadius(pos.lat, pos.lng, zoc);
        for (const entry of nearbyIds) {
            if (army && (army as any).lastDrawCityId && entry.id === (army as any).lastDrawCityId) continue;
            const city = this.cityManager.getCity(entry.id);
            if (!city) continue;
            if (!city.factionId || city.factionId === factionId || (globalThis as any).window?.game?.playerHero?.isAlliedPair?.(city.factionId, factionId)) continue;
            // 🔴 [2026-10-21 主人报「子受卡住不能动了」] 历史模式不打自己老家：军团随武将换了势力（子受＝商），
            //    出身据点仍属出身势力（牧野后朝歌归周）时，这座城不算拦路敌城——否则一出城就被 ZOC 钉在城下反复攻自己老家。
            if (
                army &&
                army.getHomeFactionId() !== army.getFactionId() &&
                city.factionId === army.getHomeFactionId() &&
                city.id === (army.homeCityId ?? army.getSourceCityId())
            ) {
                continue;
            }
            if (army && (army as any).isFirstBattleHero && (army as any).firstBattleTargetCityId && city.id !== (army as any).firstBattleTargetCityId) {
                continue;
            }
            if ((city as any)._firstBattleLockedForHero && (!army || (!(army as any).isFirstBattleHero && !army.isScriptArmy))) {
                continue;
            }
            const dist = getEuclideanDistance(pos, {
                lat: city.latitude,
                lng: city.longitude,
            });
            // 长驱深入：仅 small_city 与 stockade（2026-09-03 新增，比小城更小）可被绕过，
            //   按 (军团id+据点id) 稳定掷点（同一军团对同一小城结果固定，
            // 不逐帧闪烁），命中概率 = magnitude。big_city / medium_city / pass 不进此分支，恒拦截。
            // 本军团自己的攻击目标城不适用绕过：绕过意为"路过不被拦"，若绕过自己要打的城，
            // 军团会一直走到城中心才触发攻城，开战时贴在城头上（离城 0 而非统一的 0.1）。
            if (
                dist <= zoc &&
                (city.type === 'small_city' || city.type === 'stockade') &&
                smallCityBypassChance > 0 &&
                army &&
                city.id !== army.getTargetCity?.()?.id &&
                this.rollSmallCityZocBypass(army.id, city.id, smallCityBypassChance)
            ) {
                const bypassedSet = (army as any).bypassedCities || ((army as any).bypassedCities = new Set<string>());
                if (!bypassedSet.has(city.id)) {
                    bypassedSet.add(city.id);
                    gameLog('battle', `〔长驱深入〕${army.generalId || '将领'}无视【${city.name}】守军，长驱直入`);
                }
                // 进入 ZOC 且判定绕城：跟拍时在军团脚下 pulse（未跟拍不写 dedupe，开跟拍后仍可补显示）
                emitFollowedLongDriveDeepBypassFx(
                    army,
                    pos.lat,
                    pos.lng,
                    { dedupeMs: 6000, dedupeKey: `${army.id}|str_11|${city.id}` },
                );
                continue;
            }
            if (dist <= zoc && dist < minDist) {
                minDist = dist;
                nearest = city;
            }
        }
        return nearest;
    }

    /**
     * 长驱深入：判定某军团是否绕过某小城的 ZOC。
     * 用 (armyId + cityId) 做 FNV-1a 稳定哈希 → [0,1)，与 chance 比较。
     * 同一军团对同一小城结果恒定（不逐帧随机 → 不会「这帧过、下帧被拦」），整体命中率≈chance。
     */
    private rollSmallCityZocBypass(armyId: string, cityId: string, chance: number): boolean {
        if (chance <= 0) return false;
        if (chance >= 1) return true;
        const key = `${armyId}:${cityId}`;
        let h = 2166136261; // FNV offset basis
        for (let i = 0; i < key.length; i++) {
            h ^= key.charCodeAt(i);
            h = Math.imul(h, 16777619); // FNV prime
        }
        return (h >>> 0) / 4294967296 < chance;
    }

    public getCityManager(): CityManager {
        return this.cityManager;
    }

    public moveLegionToCity(army: Army, targetCityId: string, sourceCityId?: string): boolean {
        return roadMarchMoveLegionToCity(this.roadMarchDeps, army, targetCityId, sourceCityId);
    }

    /**
     * Find a suitable legion for an event.
     */
    public findCandidate(allArmies: Army[], factionId: string, targetPos: LatLng, name?: string): Army | null {
        // Filter valid candidates (Same faction, Legion type, Not destroyed, Idle)
        let candidates = allArmies.filter(a =>
            a.getFactionId() === factionId &&
            a.type === 'legion' &&
            !a.isDestroyed &&
            a.isIdle()
        );

        // 1. Name Match (Strict Faction + !Destroyed)
        if (name) {
            const namedCandidates = allArmies.filter(a =>
                a.getFactionId() === factionId &&
                a.name === name &&
                !a.isDestroyed &&
                !a.getIsInCombat()
            );

            if (namedCandidates.length > 0) {
                return namedCandidates[0]; // Return first match
            }
            return null;
        }

        // 2. Closest Match (Global)
        if (candidates.length === 0) return null;

        let closest: Army | null = null;
        let minDist = Infinity;

        candidates.forEach(legion => {
            const pos = legion.getPosition();
            const d = Math.sqrt(Math.pow(pos.lat - targetPos.lat, 2) + Math.pow(pos.lng - targetPos.lng, 2));

            if (d < minDist) {
                minDist = d;
                closest = legion;
            }
        });

        return closest;
    }

    /**
     * Split a legion if it has enough troops.
     * Returns the NEW split-off army, or null if failed.
     */
    public splitLegion(parentLegion: Army, requestedTroops: number, newName?: string): Army | null {
        // Buffer to keep parent meaningful
        if (requestedTroops >= (parentLegion.getTroops() - GameConfig.LEGION.SPLIT_BUFFER)) {
            return null; // Cannot split
        }

        const newArmy = parentLegion.split(requestedTroops);
        if (newArmy) {
            newArmy.legionType = parentLegion.legionType; // [FIX] Inherit type
            if (newName) {
                newArmy.name = newName;
            }
        }
        return newArmy;
    }

    /**
     * [AI HELPER] 获取指定位置周围的军团
     * 用于威胁评估和战场扫描
     */
    public getArmiesInRadius(center: LatLng, radiusInHexes: number): Army[] {
        // Approximate 1 hex to 0.15 degrees
        const radiusInDegrees = radiusInHexes * 0.15;
        return this.spatialRegistry.getArmiesInRadius(center.lat, center.lng, radiusInDegrees);
    }

    /**
     * Create a completely new Legion.
     */
    public createLegion(
        pos: LatLng,
        troops: number,
        factionId: string,
        name?: string,
        onArrive?: (army: Army) => void,
        legionType?: LegionType, // [UNIT SYSTEM] 兵种类型
        sourceCityId?: string, // [NEW] Source City
        generalId?: string, // [NEW] General Avatar
        forceCreate: boolean = false
    ): Army | null {
        if (!forceCreate && !this.canSpawnMoreLegions()) {
            console.warn(`[LegionManager] 已达军团上限 ${GameConfig.LEGION.MAX_ACTIVE_LEGIONS}，无法创建 ${name ?? '军团'}`);
            return null;
        }

        // [PHYSICS] Ensure we don't spawn exactly on top of another unit
        let spawnPos = { ...pos };

        // [SIMPLIFIED] Euclidean overlapping check
        const occupants = this.spatialRegistry.getArmiesInRadius(spawnPos.lat, spawnPos.lng, 0.05);
        if (occupants.length > 0) {
            gameLog('army', `[LegionManager] Spawn location occupied. Applying slight offset...`);
            // Add a small jitter offset (approx 5-10km)
            spawnPos.lat += (Math.random() - 0.5) * 0.1;
            spawnPos.lng += (Math.random() - 0.5) * 0.1;
        }

        const region = this.resolveCultureRegion(spawnPos, sourceCityId, factionId, generalId);
        const skeletonType = getLegionTypeForCulture(region);
        const army = new Army(
            this.map,
            spawnPos,
            null,
            Math.floor(troops),
            factionId,
            onArrive || (() => {}),
            undefined,
            undefined,
            name,
            skeletonType,
            generalId
        );

        army.type = 'legion';
        army.cultureRegion = region;

        if (sourceCityId) {
            army.setSourceCityId(sourceCityId);
            army.homeCityId = sourceCityId;
        }

        applyLegionCultureComposition(army, region);
        this.addArmy(army, forceCreate);

        return army;
    }

    /**
     * [NEW] Recalculate paths for all moving legions (e.g. when road network changes)
     */
    public recalculateAllLegionPaths(): void {
        gameLog('legionMarch', `[LegionManager] Road network updated. Recalculating all legion paths...`);
        let updateCount = 0;

        this.armies.forEach(army => {
            if (army.isIdle() || army.getIsInCombat()) return;

            const targetCity = army.getTargetCity();
            if (!targetCity) return;

            const pos = army.getPosition();
            const roadStartId =
                roadRegistry.getNearestCityId(pos.lat, pos.lng) ??
                army.homeCityId ??
                army.getSourceCityId() ??
                undefined;

            if (this.moveLegionToCity(army, targetCity.id, roadStartId)) {
                updateCount++;
            } else {
                console.warn(`⛔ [LegionManager] 道路中断！${army.name} 无法前往 ${targetCity.name}，被迫原地待命。`);
                army.stopMovement();
            }
        });

        if (updateCount > 0) {
            gameLog('legionMarch', `🔄 [LegionManager] 共更新了 ${updateCount} 个军团的行军路线。`);
        }
    }

    /**
     * 坚壁清野（str_05）：守城据点录入锚将挂技；本城 isCityUnderAttack（1 宽）时，
     * 来犯军团每秒 −magnitude（默认 1%），含沿途迫近、排队与已开战攻城。
     */
    private tickApproachAttrition(army: Army, deltaTime: number): void {
        if (army.isDestroyed || army.getTroops() <= 0) return;

        const cityId = this.resolveApproachAttritionCityId(army);
        if (!cityId) return;

        const city = this.cityManager.getCity(cityId);
        if (!city) return;

        const armyFaction = army.getFactionId();
        if (!armyFaction || armyFaction === city.factionId) return;

        if (!this.isCityUnderAttack(cityId)) return;
        if (!this.isArmyThreateningCityUnderAttack(army, cityId)) return;

        const mag = getCityAnchoredStrategicMagnitude(cityId, 'siege_approach_attrition');
        if (mag <= 0 || mag >= 1) return;

        const loss = Math.max(1, Math.floor(army.getTroops() * mag * deltaTime));
        army.setTroops(Math.max(1, army.getTroops() - loss));

        const followedId = getFollowedArmyId();
        const pulseArmy =
            (followedId ? this.getLegionById(followedId) : undefined) ?? army;
        emitFollowedCityAnchoredDefensePulse(
            cityId,
            city.latitude,
            city.longitude,
            'siege_approach_attrition',
            pulseArmy,
        );
    }

    /** 行军减兵复位查城：每帧每势力 memoize（主人复核建议；缓存在 update 开头清空，跨帧失效） */
    private getOwnCitiesForSupplyReset(factionId: string): readonly { latitude: number; longitude: number }[] {
        if (!this.ownCitiesFrameCacheReady) {
            this.ownCitiesFrameCache.clear();
            for (const city of this.cityManager.getCities()) {
                let cities = this.ownCitiesFrameCache.get(city.factionId);
                if (!cities) {
                    cities = [];
                    this.ownCitiesFrameCache.set(city.factionId, cities);
                }
                cities.push(city);
            }
            this.ownCitiesFrameCacheReady = true;
        }
        return this.ownCitiesFrameCache.get(factionId) ?? [];
    }

    /**
     * 行军减兵（远输困境）管线（2026-07-21 主人定稿 v2：时间口径·一视同仁）：
     *   ① 计时：timeSinceSupply 每帧 += deltaTime（战斗中照走；战后休整停表）；
     *   ② 途经复位：距任一己方（同 factionId）据点 ≤ RESET_RADIUS_KM 即清零（计时器为 0 时不查城，省每帧全表过滤）；
     *   ③ 扣减：免费窗/战斗/休整/str_13 豁免与保底 1 等守卫全在 MarchAttritionSystem 内。
     */
    private tickMarchAttritionPipeline(army: Army, deltaTime: number): void {
        if (!GameConfig.MARCH_ATTRITION.ENABLED) return;
        if (army.isDestroyed || army.getTroops() <= 0) return;

        // ① 计时（一视同仁：不分步骑水陆；战斗中照走——围城断粮题中之义，扣减在战斗内暂停；
        //    战后休整停表）
        //    🔴 [2026-09-11 主人定] 剧本行军豁免期间**连表也停**：否则豁免期照记断粮时长，
        //       剧本军团一解除豁免（抵达战场开打前那一刻）就会立刻吃到超高跳数的减员。
        //    文化优势不再豁免，只拉长整跳间隔（见 getMarchAttritionChunkSec）
        if (!(army.isPostBattleResting?.() ?? false)
            && (!army.scriptMarchExempt || army.generalId === 'gen_alexander_great')
            && !isArmyAtHomeInDesert(army)) {
            army.timeSinceSupply += deltaTime;
        }

        if (meleeTraitCulture(army.getFactionId()) === 'PERSIAN') {
            army.nearOwnCity = isNearOwnCity(army, this.getOwnCitiesForSupplyReset(army.getFactionId()), GameConfig.CULTURE_COMBAT.MELEE_TRAITS.PERSIAN.homeRoadKm);
        }

        // ② 途经复位（仅计时器非零才查城；每帧每势力 memoize，见 getOwnCitiesForSupplyReset）
        if (army.timeSinceSupply > 0 || army.attritionChunkSec > 0) {
            resetSupplyTimerIfNearOwnCity(army, this.getOwnCitiesForSupplyReset(army.getFactionId()));
        }

        // ③ 扣减（15 秒整跳）：整跳即飘小字，只飘跟拍军团（脉冲/大字是技能专属，主人裁定）
        const loss = tickMarchAttrition(army, deltaTime);
        const isFollowed = loss > 0 && army.id === getFollowedArmyId();
        if (isFollowed) {
            const pos = army.getPosition();
            spawnMapFloatingSmallText(pos.lat, pos.lng, `-${loss} 远输减员`, '#ff5555');
        }
        const wipedOut = loss > 0 && army.getTroops() <= 0 && !army.isDestroyed;
        // 🔴 [2026-11-04 主人令] 跟拍军团远输减员 / 因减员覆灭各播一句（在 destroy 之前取将名与精锐番号）
        if (isFollowed) this.announceFollowedMarchAttrition(army, wipedOut);
        if (wipedOut) {
            army.destroy();
        }
    }

    /** 同一军团远输减员播报的最短间隔（真实毫秒）：断粮一段只在第一跳播一句，补给后再断粮也至少隔这么久 */
    private static readonly MARCH_ATTRITION_SPEECH_GAP_MS = 120000;
    private readonly marchAttritionSpokenAt = new Map<string, number>();

    private announceFollowedMarchAttrition(army: Army, wipedOut: boolean): void {
        const genRec = army.generalId ? getGeneralRecordByGeneralId(army.generalId) : null;
        const opts = {
            factionId: army.getFactionId(),
            generalId: army.generalId ?? null,
            generalName: genRec?.generalName ?? null,
            eliteName: getLegionEliteLegionName(army) ?? null,
        };
        if (wipedOut) {
            this.marchAttritionSpokenAt.delete(army.id);
            speechAnnouncer.announceMarchAttritionWipeout(opts);
            return;
        }
        // 只在这一段断粮的第一跳开口，此后每 15 秒一跳只飘字不再念，免得刷屏
        if (army.attritionChunkCount !== 1) return;
        const now = Date.now();
        const last = this.marchAttritionSpokenAt.get(army.id) ?? 0;
        if (now - last < LegionManager.MARCH_ATTRITION_SPEECH_GAP_MS) return;
        this.marchAttritionSpokenAt.set(army.id, now);
        speechAnnouncer.announceMarchAttrition(opts);
    }

    /** 来犯减兵锚定之城：行军 targetCity，或已开打攻城战之 siegeCityId */
    private resolveApproachAttritionCityId(army: Army): string | null {
        const targetCity = army.getTargetCity();
        if (targetCity?.id) return targetCity.id;
        return this.siegeManager?.getActiveSiegeCityIdForArmy?.(army) ?? null;
    }

    /** 该军团是否构成对本城的来犯威胁（与 isCityUnderAttack 宽口径子集对齐） */
    private isArmyThreateningCityUnderAttack(army: Army, cityId: string): boolean {
        if (army.getIsInCombat()) {
            if (army.currentBattleType !== 'siege') return false;
            const siegeCityId = this.siegeManager?.getActiveSiegeCityIdForArmy?.(army);
            if (siegeCityId !== cityId) return false;
            const battle = this.siegeManager?.getActiveSiege(cityId);
            return !!battle && army.getFactionId() === battle.getAttackerFactionId();
        }

        if (army.getTargetCity()?.id !== cityId) return false;
        if (this.isArmyWaitingSiege(army.id)) return true;
        if (this.siegeManager?.isArmyPendingSiege?.(army.id)) return true;

        const city = this.cityManager.getCity(cityId);
        if (!city) return false;
        const dist = getEuclideanDistance(army.getPosition(), cityToLatLng(city));
        return dist <= GameConfig.COMBAT.BATTLE_JOIN_RADIUS;
    }
}
