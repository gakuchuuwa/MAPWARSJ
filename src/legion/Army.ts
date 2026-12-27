import L from 'leaflet';
import { GameMap } from '../map/GameMap';
import { LatLng } from '../types/core';
import { LandSeaSystem, LandTerrainSystem } from '../world/land-sea';
import { UnitRenderer } from '../map/UnitRenderer';
import { getGlobalUnitRenderer } from '../map/UnitRenderer';
import {
    GameConfig,
    LAND_TERRAIN_FLIP_CONFIRM_FRAMES,
    MOVEMENT_MATRIX,
    PLAYER_MOVE_SPEED,
    PLAYER_SPEED_TIERS,
    SEA_SPEED_MULTIPLIER,
    TERRAIN_SPEED_LERP_TAU_SEC,
} from '../config/GameConfig';
import { GameTime } from '../app/GameTime';
import {LegionType} from '../types/UnitTypes';
import type { RegionType } from '../systems/RegionSystem';

import { IBattleUnit } from '../combat/CombatSystem';
import { gameLog } from '../utils/GameLogger';
import { normalizeLongitude, shortestLongitudeDelta } from '../utils/GeoLongitude';
import { getRandomFactionPortrait } from '../config/portrait_defaults';
import type { StrategicEffect } from '../data/GeneralSkills';
import {
    getGeneralMarchSpeedMultiplier,
    generalHasStrategicEffect,
    emitFollowedGeneralStrategicMapFx,
    emitFollowedVisionStrategicFxOnMarch,
    tryEmitPostBattleResumeStrategicFx,
    clearStrategicSkillOverride,
} from '../combat/GeneralSkillCombat';
import { captureMarchSaveSnapshot, emptyMarchSaveSnapshot } from './march/marchStopPolicy';
import { getFollowedArmyId } from '../utils/MapFloatingText';
import { applyLegionCultureComposition, getCultureMovementClass, isCultureCavalryOnly, type FormationMode, type MovementClass } from '../types/CultureFormations';
import { WAR_TYPES } from '../data/WarTypes';
import { getNavalShipAssetId, type NavalShipAssetId } from '../types/NavalShipTiers';
import { getFactionIdOfGeneral, getGeneralOwnFactionId } from '../data/FactionGenerals';
import { isBlankRebelFaction } from '../data/RebelFaction';
import { getGameMode } from '../data/generalOnStage';
import { isDeployHeld } from './DeployGate';
import { getArmyCulturePlainSpeedMultiplier, getArmyCultureSeaSpeedMultiplier, getArmyMeleeTraitSpeedMultiplier, isArmyCultureMountainMarchImmune } from './march/MarchAttritionSystem';

/**
 * 行军路点。`sea` 是路网给的**这一段属于海路还是陆路**（RoadRegistry.GraphEdge.isSea），
 * 军团的陆军/海军形态直接按它定 —— 见 `updateTerrainSpeed`。
 * 没有这个字段 = 不是沿路网走的（战场集结、瞬移、存档旧数据），回落到海陆掩膜采样。
 */
export type MarchPoint = LatLng & { sea?: boolean };

export class Army implements IBattleUnit {
    private map: GameMap;
    private position: LatLng;
    private destination: MarchPoint;
    private targetCity: any;
    /** 攻城目标城 id（SiegeManager 攻城开始时对主攻+参战攻方设置；战斗结束不清——城破后 5s 城图缩回窗口
     *  外推仍需反查城图，残留由 isCitySiegeZoomed 判定自然兜底；GlobalUnitRenderer 攻城外推反查城图用，2026-08-04 修复外推死代码） */
    public siegeTargetCityId: string | null = null;
    public troops: number; // [IBattleUnit] Must be public
    private _factionId: string;
    /**
     * 🔴 [2026-10-20 主人令「历史模式，出城的军团是真归秦了，但长安这座城本身仍属唐国」]
     * 军团**出身势力**（建军时 / 外部 setFactionId 时的势力，＝老家据点的势力）。
     * 历史模式里 `_factionId` 会跟武将自己的势力走（王离出长安 → qin），老家判定（失守 / 撤回 / 不打老家）看这个。
     */
    private _baseFactionId: string;
    private onArrive: (army: Army) => void;

    /** 事件链攻城任务的完成回调：只在最终目标城之战结束时触发（途中 hop 战不触发） */
    public siegeMissionComplete: (() => void) | null = null;

    /** 大乱斗军情：全军覆没播报（destroy 时触发）。kind='field'/'siege_attacker' 时语音由「野战败/攻城失败」接管，覆没语音跳过 */
    public feedAnnihilation?: { side: 'attacker' | 'defender'; cityName: string; kind?: 'siege' | 'field' | 'siege_attacker'; battleSkillId?: string | null };

    private static annihilationReporter?: (
        army: Army,
        info: { side: 'attacker' | 'defender'; cityName: string; kind?: 'siege' | 'field' | 'siege_attacker'; battleSkillId?: string | null }
    ) => void;

    public static setAnnihilationReporter(
        reporter: ((army: Army, info: { side: 'attacker' | 'defender'; cityName: string; kind?: 'siege' | 'field' | 'siege_attacker'; battleSkillId?: string | null }) => void) | null
    ): void {
        Army.annihilationReporter = reporter ?? undefined;
    }

    // [NEW] Visibility control for siege battles
    public visible: boolean = true;
    public ignoreCityCollision: boolean = false; // [FIX] Prevent accidental siege during field battles
    public ignoreUnitCollision: boolean = false; // [FIX] Allow passing through units during field battle movement
    public siegeMissionData: any = null; // [FIX] Store event data here to persist context through collision
    private onCombatEndedCallback: ((army: Army) => void) | null = null;

    public setVisible(visible: boolean): void {
        this.visible = visible;
        // [FIX] Also update renderer visibility for GlobalUnitRenderer
        if (this.renderer) {
            this.renderer.setVisible(visible);
        }
    }

    // Path movement
    private pathQueue: MarchPoint[] = [];

    private marker: L.Polygon | null = null;
    private label: L.Marker | null = null;
    private renderer: UnitRenderer | null = null;
    public isDestroyed: boolean = false;
    /** 实际用于位移的地形倍率（平滑后） */
    private currentTerrainMultiplier: number = 1.0;
    /** 查表目标倍率；current 以 tau 追赶，避免平原↔山地瞬间 2× 窜 */
    private terrainSpeedTarget: number = 1.0;
    /** 已确认的陆地地形（滞回后）；null = 尚未初始化 */
    private confirmedLandKind: 'plain' | 'mountain' | null = null;
    private landFlipFrames: number = 0;
    private lastRegisteredPos: { lat: number, lng: number } | null = null;
    private spatialRegistry: any = null; // [NEW] Keep reference for unregistration
    private hasArrived: boolean = true; // [FIX] 新建军队默认 idle，让 AI BT 首帧就能发出行军指令

    // Battles are fully managed by SiegeManager/CombatSystem.
    // Army only holds the visual state flag.
    private isExternalCombat: boolean = false;
    private speedMultiplier: number = 1.0; // [NEW] Event-based speed multiplier

    // [NEW] Blocked state management - prevents crowding behavior
    private blockedUntil: number = 0; // Timestamp when army can retry movement
    private static readonly BLOCKED_RETRY_INTERVAL = 1000; // Reduced from 3000ms for better responsiveness

    /** 战后驻留剩余时间（游戏秒，随 timeScale 流逝） */
    private postBattleRestRemaining: number = 0;
    /** 本战攻城前已触发的纵横技，战后开拔前 pulse */
    private pendingPostBattleDiplomacyFx: StrategicEffect[] = [];

    // [NEW] IAnimatedUnit Interface Compatibility
    public isAttacking: boolean = false;
    public currentBattleType: 'siege' | 'field' | null = null;
    public isSiegeAttacker: boolean = false; // 攻城方才有器械
    public targetPos: { lat: number; lng: number } | null = null;
    public lastPosition: { lat: number; lng: number } = { lat: 0, lng: 0 };
    public lastDirection: number = 0; // Cache direction
    public lastPath: MarchPoint[] = []; // [Siege Fix] Path history (保留海路标记 sea，供来路折返保持海军形态)
    /** [2026-09-05 玩家] 玩家入伍的军团：官阶战力乘数（第九环，1.1~1.5）。null = 无玩家入伍 */
    public playerHostPowerMult: number | null = null;
    /** [2026-09-05 玩家] 玩家入伍的军团：玩家官阶名（4 字，战斗面板标签显示）。null = 无玩家入伍 */
    public playerHostRankName: string | null = null;
    /** 海上实际船首航向（弧度；lat=cos、lng=sin）。null 表示尚未开始一次海上航行。 */
    private navalHeadingRad: number | null = null;
    /** 连续「没有靠近下一个路点」的秒数（绕圈兜底用，见 advanceNaval） */
    private navalOrbitSec = 0;
    /** 上一帧到下一个路点的距离，用来判断是否在靠近 */
    private navalPrevDistToNext: number | null = null;
    /**
     * 绕当前路点**累计转过的角度**（带符号，弧度）——判绕圈用的量具。
     *
     * 🔴 [2026-09-05 修「海军在某个地点转两圈再走」] 为什么要换量具：
     *    原来三道脱出机制全靠**距离**判断，而绕圈时距离是**忽近忽远**的 ——
     *    「三秒兜底」要求「距离持续没变近」，只要有一帧变近计时器就清零，
     *    于是这道专为绕圈准备的保险，恰恰被绕圈本身的特征绕过去了。
     *    离线验算（173 条真实海路逐帧模拟）：15 条会绕圈、共 16 次、单次最多 **11.7 圈**，
     *    而 orbitSec 全程连 3 秒都攒不满。
     *
     *    绕圈的本质不是「离得远」，是「一直在同一个方向绕」——所以直接量累计转角。
     *    **带符号**累计：绕圈是单向的会一路累加，S 形航线一左一右会自相抵消，不会误判。
     */
    private navalOrbitAngle = 0;
    /** 上一帧「船 → 当前路点」的方位角，算累计转角用；null = 本段还没起算 */
    private navalPrevBearingToDest: number | null = null;
    /**
     * 船舶最大转向角速度。
     * 🔴 [2026-09-01 修「海上行军一颤一颤」] 55°/s → 120°/s。
     * 55°/s 时最小转弯半径 0.31°，而海路相邻顶点中位间距只有 0.54° —— 转弯半径接近
     * 航段本身，船永远对不准下一个路点，`NAVAL_MIN_FORWARD_FACTOR` 常年压在 0.12，
     * 离线验算（scratch/sim_naval_march.mts）实测中位步距只有满速的 13.6%、
     * 全程耗时是理论直线的 3.08 倍。120°/s 起半径降到 0.14°，中位步距回到满速、
     * 全程 ×1.05，船仍走可见弧线而不是原地掉头。
     */
    private static readonly NAVAL_TURN_RATE_RAD_S = 120 * Math.PI / 180;
    /**
     * 上面转向角速度对应的基准航速（普通军团海速：UNIFIED_MARCH_SPEED × SEA_SPEED_MULTIPLIER）。
     * 🔴 [2026-10-30 主人「以前说走海路太快会脱离航线、原地打转，请检查」] 转弯半径 R = 航速 / 角速度，
     *    比基准快的船（玩家海速 ×2.0、水网文化 ×1.25）角速度按航速同比放大，R 保持基准的 ≈16 km。
     *    离线逐帧模拟 247 条真实海路：不放大时 0.6°/s 偏离航线最远 31 km、37 条超 20 km；
     *    放大后各档都 ≈10 km、0 条超 20 km，均无绕圈（最多 0.35 圈）。
     */
    private static readonly NAVAL_BASE_SEA_SPEED = PLAYER_SPEED_TIERS.UNIFIED_MARCH_SPEED * SEA_SPEED_MULTIPLIER;
    /** 大角度操舵时仍保留少量前进量，形成调头弧线而不是原地旋转。 */
    private static readonly NAVAL_MIN_FORWARD_FACTOR = 0.12;
    /** 连续这么多秒没靠近下一个路点 = 判定绕圈，直接换下一个路点脱出（不瞬移） */
    private static readonly NAVAL_ORBIT_BAILOUT_SEC = 3;
    /**
     * 绕当前路点累计转过这么多角度 = 在绕圈，强制判过点（见 navalOrbitAngle）。
     *
     * 取 **0.6 圈（216°）**，是扫描出来的：真实海路里最大的一次掉头是 **178°（≈0.49 圈）**，
     * 阈值必须大于它才不会误伤正常掉头；而越小脱出越早。0.6 圈两头都占：
     *
     * | 阈值(圈) | 实际最多绕 | 173 条航线总航时 | 因转角脱出 |
     * |---|---|---|---|
     * | 修前（无此判据） | **11.7** | 6657s | — |
     * | 0.5 | 0.5 | 6231s | 18 次 |
     * | **0.6（现行）** | **0.6** | **6239s** | **16 次**（最少） |
     * | 0.75 | 0.8 | 6248s | 17 次 |
     *
     * 脱出时离路点最远只有 2.8km（转弯半径 16km 的 17%）—— 船本来就贴在路点边上转，
     * 提前判过点不会「抄近路」偏离航线，总航时反而缩短 6%。
     * 验收：`npm run naval:orbit-audit`。
     */
    private static readonly NAVAL_ORBIT_ANGLE_LIMIT = Math.PI * 1.2;
    /** 航线终点的贴齐半径（度，≈2km）：只用于最后一个路点，避免停在目标外几百米 */
    private static readonly NAVAL_FINAL_SNAP_DEG = 0.02;

    /**
     * 锚点滞回状态：上一次决策用的是「老家锚点」吗（见 LegionBehaviors 的 ANCHOR_HYSTERESIS_*）。
     * undefined = 还没决策过，按当前兵力直接判。
     */
    public usingHomeAnchor?: boolean;
    /**
     * 【目标失效重抽·继承原方向】刚刚失效（被友军抢占/消失）的目标城 id。
     * HasTarget 判定失效时写入，紧接着那一次 FindTarget 用完即清（见 AGENTS.md 规则 3.6）。
     * 作用：本来奔那个方向走了一半，目标没了就打那附近的，别当场调头往回走。
     */
    public lastLostTargetCityId?: string;
    /** 当前位置是否在海域 hex（WATER/OCEAN），用于海上船贴图（已去抖，见 updateTerrainSpeed） */
    public isOnSea: boolean = false;
    /** 反向判定已累计走过的距离（度）；见 updateTerrainSpeed 的翻转闸 */
    private seaFlipDist: number = 0;
    /** 反向判定已持续的游戏秒（原地不动时的兜底） */
    private seaFlipElapsed: number = 0;
    /** 上一帧所在行进段的海路标记（见 currentLegSea）：用来识别「刚踏上陆路段」= 上岸那一下 */
    private prevLegSea: boolean | null = null;
    /** 上一次海陆采样时的位置，用来算每帧位移 */
    private prevSeaCheckPos: { lat: number; lng: number } | null = null;
    /**
     * 海陆翻转确认距离（度，≈22km）——「频繁水军陆军切换」的主闸。
     *
     * [2026-08-04 按实际行军速度标定] 军团速度 UNIFIED_MARCH_SPEED=0.2 **度/游戏秒**，
     * 即约 22km/游戏秒。原判据是「连续 8 帧」：60fps 下仅 0.13 游戏秒 ≈ 2.9km，
     * 于是海岸线附近只要出现超过 3km 的连续水域就翻一次 ⇒ 方阵↔船来回横跳。
     *
     * 改用「距离」而非帧数/时间：既不受帧率影响，也不受时间倍率影响——军团必须**真的走进**
     * 新介质这么远才认账。沿岸行军时那种几百米~几公里的海陆交替（掩膜 z9 精度约 300m）
     * 永远攒不满，一次都不会翻。
     *
     * 代价：短于此距离的渡海（<22km 的窄海峡）不会变水军，军团按陆军样式走过去。
     * 主人 2026-08-04 定：宁可这样，也不要频繁切换。要更早变船就调小这个值。
     */
    private static readonly SEA_FLIP_CONFIRM_DEG = 0.20;
    /**
     * 时间兜底（游戏秒）：原地不动/极慢移动的军团攒不出距离，靠它保证最终仍会翻。
     * 对行军中的军团不起作用（22km/游戏秒 下，距离闸远早于它满足）。
     */
    private static readonly SEA_FLIP_CONFIRM_SEC = 3.0;
    /**
     * 海上文化船图锁：登船时确定，锁定整个航程；上岸清空。
     */
    public navalShipAssetLock: NavalShipAssetId | null = null;
    /** 首选船型：设了就优先于「按文化区/兵力算」。
     *  🔴 [2026-09-07 主人定「玩家海上用独木舟」] 玩家单骑 cultureRegion 为 null，
     *     原本会掉进 FALLBACK_SHIP（通用桨帆战船）。用这个钩子指定，
     *     而不是在共享的 applySeaOrLandSpeed 里特判 type==='hero'。
     *     ⚠️ 随军时玩家跟宿主舰队走（PlayerHero.update 里显式覆盖），本字段只管单骑。 */
    public preferredNavalShip: NavalShipAssetId | null = null;

    /** 首选行军大类：设了就优先于「按文化区查表」。
     *  🔴 [2026-09-07 主人定「玩家是骑兵和步兵，还是船，在地图上的移动速度要区分」]
     *     玩家 cultureRegion 为 null → 原本恒走 MIXED（平原1.5/山地0.9），
     *     不分他现在是民兵（步）还是乱入者（骑）。用这个钩子按玩家当前素材的 cls 指定。
     *     ⚠️ 海上不受此字段影响：登船后全军统一 SEA_SPEED_MULTIPLIER（兵种加成失效），
     *        这是既有规则，船速的区分靠的就是「上船即换成海速」这一档。 */
    public preferredMoveClass: MovementClass | null = null;


    // [NEW] Home City ID (One Legion Per City Rule)
    public homeCityId: string | null = null;

    /** 乱斗：随军的副将（不含主将） */
    public staffGeneralIds: string[] = [];
    /** 乱斗：这一趟在战场上败过阵的武将，不再上场 */
    public readonly fallenGeneralIds = new Set<string>();

    /**
     * 🔴 [2026-09-11 主人定] **剧本行军豁免：剧本军团赶赴战场期间的特殊放行。**
     *
     * 原话：「让剧本军团直接赶赴战场，期间，不予其他任何人交战。」
     *       「剧本军团没有 15 秒兵力消耗。该修复的修复。」
     *
     * true = 本军团正在按剧本赶路，**四处一律放行**（缺一不可）：
     *   ① `LegionFieldBattle.tryEngageFieldBattle` —— 野战：**本方不主动开战，且别人也不能把它拖进战斗**
     *      （所以 gate 要判两边，否则敌军自己那一轮照样能撞上来开战）；
     *   ② `LegionManager.findHostileCityNear` —— 敌城 ZOC：返回 null，否则行为树会「先处理该城」把它钉在城下；
     *   ③ `LegionManager.triggerSiege` —— 攻城总咽喉：返回 'skipped'，覆盖其余全部攻城触发路径
     *      （目标城抵达 / 沿路行军 / 行为树动作 / 撞驻军转攻城）；
     *   ④ `MarchAttritionSystem.tickMarchAttrition` —— **行军减兵（15 秒整跳）全免**，
     *      否则跑过 15 秒免费期后每 15 秒扣 15%/30%/45%……，
     *      剧情兵数（35000）会在抵达战场前就被啃光、甚至归零触发战败销毁，剧本直接断掉。
     *
     * 这是剧本专属的额外豁免。
     * 抵达战场后由剧本亲自解除本旗标并开打（`launchScriptBattle`），不由引擎自行解除。
     */
    public scriptMarchExempt: boolean = false;
    /**
     * 🔴 [2026-09-12 主人定] 剧本军团**身份**标记：true = 剧本导演（HistoricalEventManager）创建的军团，
     *   其武将即「剧本武将」，可在大地图使用战略技（豁免「仅跟拍军团」平衡规则）。
     *   与 scriptMarchExempt（行军豁免）严格分开：那个只管赶路期间不交战/不掉兵，
     *   这个只标身份、不豁免任何行为。
     */
    public isScriptArmy: boolean = false;
    /** 🔴 [2026-09-23] 战场事件史实军团的番号（按势力取）：军团名只写军团名，番号走这里 */
    private _eliteOverride: { name: string; tier: 0 | 1 | 2 | 3 | 4 } | null = null;
    public get eliteOverride(): { name: string; tier: 0 | 1 | 2 | 3 | 4 } | null { return this._eliteOverride; }
    public set eliteOverride(v: { name: string; tier: 0 | 1 | 2 | 3 | 4 } | null) {
        if (this._eliteOverride === v) return;
        this._eliteOverride = v;
        if (this.cultureSlots) applyLegionCultureComposition(this, this.cultureRegion ?? undefined);
    }
    /** 🔴 [2026-09-23 主人定「一条线的行军模式」] 剧本模式行军纵队中（接近战场时关掉 → 展开成阵） */
    public columnMarch: boolean = false;
    /**
     * 行军减兵（远输困境）：自最后一次途经己方据点半径以来的游戏秒数（时间口径·一视同仁）。
     * LegionManager 主循环每帧累加（战斗中照走、战后休整停表），
     * 途经任一己方据点 RESET_RADIUS_KM 内清零；split 时子军团继承（防拆分刷补给漏洞）。
     */
    public timeSinceSupply: number = 0;
    /**
     * 行军减兵整跳计时：断粮后向下一跳累计的游戏秒数，攒满 ATTRITION_CHUNK_SEC 扣一整跳。
     * 战斗/休整期间不累计（扣减暂停）；split 时子军团继承（防拆分刷补给漏洞）。
     */
    public attritionChunkSec: number = 0;
    /** 连续断粮已结算的减员跳数；补给后归零，用于让后续每跳减员率持续增加。 */
    public attritionChunkCount: number = 0;
    /** 波斯御道：在自家据点附近（LegionManager 每帧刷新，只有波斯势力用） */
    public nearOwnCity: boolean = false;
    /** 马其顿乘胜疾追：还剩多少游戏秒，战后休整不算在内 */
    public pursuitRemaining: number = 0;
    private battleStartTroops: number = 0;
    /** 战败那一仗开战时的兵力，罗马残部按它折算；没打过败仗是 0 */
    public defeatedTroops: number = 0;

    // [NEW] Source City ID (One Legion Per City Rule)
    private sourceCityId: string | null = null;
    
    // [NEW] Morale System: First Sortie
    public hasFoughtSinceDepart: boolean = false;
    public get isFirstSortieSinceDepart(): boolean {
        return !this.hasFoughtSinceDepart;
    }

    public setSourceCityId(cityId: string): void {
        if (this.sourceCityId === cityId) return;
        this.sourceCityId = cityId;
        if (this.cultureSlots) applyLegionCultureComposition(this, this.cultureRegion ?? undefined);
    }

    public getSourceCityId(): string | null {
        return this.sourceCityId;
    }

    /**
     * 🔴 [2026-09-24 主人「在海边开战会导致一会陆军，一会海军。如果是进入海战就保持纯海军，如果不是，请在战斗的时候保持纯陆军」]
     * 战斗期间的形态锁：true = 整场海军（舰队对舰队的海战），false = 整场陆军，null = 未在战斗（照常海陆判定）。
     * 开战那一刻定（setCombatState 先按「攻城→陆军 / 野战且在海上→暂定海军」，onBattleStart 再看对手是不是也在海上），
     * 打完解锁。
     */
    private battleSeaLock: boolean | null = null;

    public setCombatState(isFighting: boolean, battleType?: 'siege' | 'field', targetPos?: { lat: number, lng: number }): void {
        const wasFighting = this.isExternalCombat;
        this.isExternalCombat = isFighting;
        if (!isFighting) {
            this.battleSeaLock = null;
        } else if (!wasFighting || this.battleSeaLock === null) {
            this.battleSeaLock = (battleType ?? 'field') === 'field' && this.isOnSea;
            this.applyBattleSeaLock();
        }
        this.isAttacking = isFighting; // Sync IAnimatedUnit property
        this.currentBattleType = isFighting ? (battleType || 'field') : null;
        if (!isFighting) {
            this.isSiegeAttacker = false; // 战斗结束清器械标记
            // 注意：siegeTargetCityId 不清——城破后 5s 城图缩回窗口内，GlobalUnitRenderer 外推
            // 仍需它反查城图（城图放大态判定），避免军团压进放大中的城图（2026-08-04 主人截图实锤）。
            // 残留无害：外推的 siegeActive 分支要 currentBattleType==='siege'，cityZoomed 分支要
            // isCitySiegeZoomed=true，两者都不满足时自然失效。
        }
        const validTarget = targetPos
            && Number.isFinite(targetPos.lat)
            && Number.isFinite(targetPos.lng)
            ? targetPos
            : null;
        this.targetPos = validTarget;

        // 神出鬼没：战斗开始现形；战斗结束不立即隐藏，等再次移动时隐身（与脉冲同步）
        if (isFighting && generalHasStrategicEffect(this, 'hide_during_peacetime')) {
            this.setVisible(true);
            getGlobalUnitRenderer()?.invalidateView();
        }

        // Update marker style if exists
        if (this.marker) {
            const element = this.marker.getElement();
            if (element) {
                if (isFighting) {
                    element.classList.add('army-combat');
                } else {
                    element.classList.remove('army-combat');
                }
            }
        }

        // Trigger attack animation
        if (this.renderer) {
            if (isFighting) {
                this.renderer.triggerAttack(battleType, targetPos);
            } else {
                this.renderer.stopAttack();
            }
        }

        // 乱斗：战胜方战后驻留（仅胜军、仅一次，见 startPostBattleRest）
        if (wasFighting && !isFighting && this.type === 'legion' && !this.isDestroyed
            && GameConfig.SYSTEM.SANDBOX_MODE && this.troops > 0) {
            this.startPostBattleRest();
            this.pursuitRemaining = GameConfig.CULTURE_COMBAT.MELEE_TRAITS.MACEDONIAN.pursuitSec;
            // 行军减兵：战斗胜利 = 就地进行补给，重新计时（主人裁定 2026-07-21）
            this.timeSinceSupply = 0;
            this.attritionChunkSec = 0;
            this.attritionChunkCount = 0;
            if (!this.isPostBattleResting()) {
                this.tryEmitPostBattleResumeFx();
            }
            this.onCombatEndedCallback?.(this);
        }
    }

    public setOnCombatEnded(cb: ((army: Army) => void) | null): void {
        this.onCombatEndedCallback = cb;
    }

    public setFollowedHighlight(active: boolean): void {
        if (this.renderer) {
            this.renderer.isPlayer = active;
        }
    }

    /** 结束战斗姿态但不触发战后驻留（用于战场收尾、败军清理等） */
    public clearExternalCombatState(): void {
        if (!this.isExternalCombat && !this.isAttacking && !this.isSiegeAttacker && this.battleSeaLock === null) return;
        this.isExternalCombat = false;
        this.isAttacking = false;
        this.currentBattleType = null;
        this.targetPos = null;
        this.isSiegeAttacker = false;
        this.battleSeaLock = null;
        // siegeTargetCityId 不清（理由见 setCombatState：城破后 5s 外推仍需反查城图）
        if (this.marker) {
            const element = this.marker.getElement();
            if (element) element.classList.remove('army-combat');
        }
        if (this.renderer) {
            this.renderer.stopAttack();
        }
        // 神出鬼没：等再次移动时隐身，此处不立即隐藏
    }

    /**
     * 仅切换大地图视觉战斗形态（攻击动作、朝向与战旗态），不修改 isExternalCombat，
     * 用于军团先抵战场等待玩家会合时摆出战斗姿态而不真开战。
     */
    public setVisualCombatPose(active: boolean, battleType: 'siege' | 'field' = 'field', targetPos?: { lat: number; lng: number }): void {
        if (this.isExternalCombat) return;
        if (!this.renderer) return;
        if (active) {
            this.renderer.triggerAttack(battleType, targetPos);
        } else {
            this.renderer.stopAttack();
        }
    }

    public isIdle(): boolean {
        // Army is idle only if not fighting AND has arrived at destination
        return !this.isExternalCombat && this.hasArrived;
    }

    public getIsInCombat(): boolean {
        return this.isExternalCombat;
    }

    /** 纵队展开距离：离这一趟终点这么近就展开成阵（公里） */
    public static readonly COLUMN_DEPLOY_KM = 40;   // 🔴 [2026-09-24 主人「就用40吧。统一下」] 60 → 40

    /**
     * 🔴 [2026-09-24 主人「我觉得所有军团行军都应该以长蛇阵的方式进行」]
     * 所有军团（剧本、乱斗，玩家所随与 AI 一视同仁）：在行军、且离这一趟终点还有 COLUMN_DEPLOY_KM 以上 → 长蛇阵；
     * 进入该距离或停下（到站 / 交战 / 受阻 / 战后休整）→ 展开成阵。玩家单骑（type 'hero'）不算军团，不排。
     * 这是 columnMarch 的**唯一写入处**（原先剧本走 PlayerQuestSystem、乱斗玩家军团又一套，已并到这里）。
     */
    private updateColumnMarch(): void {
        if (this.type === 'hero') { this.columnMarch = false; return; }
        // 🔴 [2026-09-27 主人令「军团行至据点、播报没念完而停下时，改为常规阵型更好，好似在据点休息」]
        //    **被按住（等这句念完）＝ 就地驻下**：不再摆长蛇阵，换成常规阵型原地展开 —— 看着就是在据点歇脚。
        //    松闸（播报念完）后下一帧自然又按「在行军且离终点还有 40 公里以上」回到长蛇阵。
        if (this.isMarchHeld()) { this.columnMarch = false; return; }
        const end = this.isMarching() ? this.getMarchEndPoint() : null;
        if (!end) { this.columnMarch = false; return; }
        // 离终点按**剩余路线**量，不按直线：路线从终点旁边经过（第 16 场撒马尔罕⇄蓝氏城路过索格狄亚那岩）时，
        // 直线距离会误判成「快到了」而展开成阵。超过 40 公里即可停止累加。
        let km = 0;
        let px = this.position.lat, py = this.position.lng;
        for (let i = this.destination ? -1 : 0; i < this.pathQueue.length && km <= Army.COLUMN_DEPLOY_KM; i++) {
            const p = i < 0 ? this.destination! : this.pathQueue[i];
            km += Math.hypot(p.lat - px, p.lng - py) * 111;
            px = p.lat; py = p.lng;
        }
        this.columnMarch = km > Army.COLUMN_DEPLOY_KM;
    }

    /** 这一趟行军的终点（路径最后一点；没有剩余路径时是当前目的地） */
    public getMarchEndPoint(): { lat: number; lng: number } | null {
        const last = this.pathQueue[this.pathQueue.length - 1] ?? this.destination;
        return last && Number.isFinite(last.lat) && Number.isFinite(last.lng) ? { lat: last.lat, lng: last.lng } : null;
    }

    public isMarching(): boolean {
        return !this.isDestroyed
            && !this.isExternalCombat
            && !this.hasArrived
            && !this.isBlocked()
            && !this.isPostBattleResting();
    }

    /** 纯骑部队（三角阵文化）——与行军提速判定同口径，用于区分行军音效 */
    public isCavalryArmy(): boolean {
        return this.cultureRegion ? isCultureCavalryOnly(this.cultureRegion) : false;
    }

    // [NEW] Blocked state management
    public setBlocked(durationMs: number = Army.BLOCKED_RETRY_INTERVAL): void {
        this.blockedUntil = Date.now() + durationMs;
        // Only log if it's a significant wait
        if (durationMs >= Army.BLOCKED_RETRY_INTERVAL) {
            gameLog('army', `⏸️ [Army] ${this.name} blocked. Waiting ${durationMs}ms before retry.`);
        }
    }

    public isBlocked(): boolean {
        return Date.now() < this.blockedUntil;
    }

    public clearBlocked(): void {
        this.blockedUntil = 0;
    }

    /** 战胜方战后驻留（游戏秒，受倍速影响）；重复调用不叠加 */
    public startPostBattleRest(durationSec: number = GameTime.POST_BATTLE_REST): void {
        if (this.isDestroyed || this.troops < 1) return;
        if (this.postBattleRestRemaining > 0) return;
        if (generalHasStrategicEffect(this, 'skip_post_battle_rest')) {
            gameLog('army', `🏃 [Army] ${this.name} 【乘胜追击】胜后免休整，立即开拔`);
            return;
        }
        this.postBattleRestRemaining = durationSec;
        gameLog('army', `⏸️ [Army] ${this.name} 战胜驻留 ${durationSec}s 游戏时间`);
    }

    public isPostBattleResting(): boolean {
        return this.postBattleRestRemaining > 0;
    }

    public clearPostBattleRest(): void {
        this.postBattleRestRemaining = 0;
    }

    /** 攻城战前纵横技已触发，战后开拔前再 pulse */
    public markPendingPostBattleDiplomacyFx(effect: StrategicEffect): void {
        if (!this.pendingPostBattleDiplomacyFx.includes(effect)) {
            this.pendingPostBattleDiplomacyFx.push(effect);
        }
    }

    private drainPendingPostBattleDiplomacyFx(): StrategicEffect[] {
        const pending = this.pendingPostBattleDiplomacyFx;
        this.pendingPostBattleDiplomacyFx = [];
        return pending;
    }

    /** 战后休整结束或免休整：纵横技 pulse；视野技统一在实际恢复行军时触发 */
    private tryEmitPostBattleResumeFx(): void {
        const { lat, lng } = this.position;
        tryEmitPostBattleResumeStrategicFx(
            this,
            lat,
            lng,
            this.drainPendingPostBattleDiplomacyFx(),
        );
    }

    public getMaxTroops(): number {
        return this.initialTroops;
    }

    public addTroops(amount: number): void {
        const cap = this.initialTroops;
        const space = cap - this.troops;
        const actualAdd = Math.min(amount, space);

        if (actualAdd > 0) {
            this.setTroops(this.troops + actualAdd);
        }
    }
    private initialTroops: number = 0;

    public id: string;
    public type: string = 'army'; // For compatibility
    public legionType: LegionType = 'infantry';
    public cultureSlots: string[] | null = null; // [NEW] 14 文化阵型 slot 类型列表
    public cultureScales: number[] | null = null; // [NEW] 自定义单位缩放列表
    /** 三值阵型（square 鱼鳞 / triangle 三角 / echelon 雁行）；渲染层据此定布局 */
    public formationMode: FormationMode | null = null;
    /** 军团文化区：用于三角纯骑行军加成（STEPPE/TIBET/CENTRAL_ASIA） */
    public cultureRegion: RegionType | null = null;
    public name: string; // [IBattleUnit]
    /**
     * 🔴 [2026-10-15 主人报「战略地图上的英雄，和战术地图中的英雄不一样」] 武将一换就按新武将重算编制（含第 10 队主将队）。
     *    战略地图的 cultureSlots 原只在建军 / 升精锐 / 读档 / 换文化区时算一次，之后换将（多处直接赋值 generalId）不跟着变；
     *    战术层每场按**当前**武将现算（Scene13WarLayer.slotsOf → withCommander）⇒ 两边主将队兵模对不上。
     *    改成访问器：凡赋值处一律走这里；还没烘焙过编制（cultureSlots 为 null，如构造期）不算。
     */
    private applyCompositionAndPreserveCustom(): void {
        if (!this.cultureSlots) return;
        applyLegionCultureComposition(this, this.cultureRegion ?? undefined);
        const customRowUnits = (this as { customRowUnits?: [string, string, string] | null }).customRowUnits;
        if (Array.isArray(customRowUnits) && customRowUnits.length === 3) {
            const [u0, u1, u2] = customRowUnits;
            const cmdKey = this.cultureSlots?.[9];
            this.cultureSlots = cmdKey
                ? [u0, u0, u0, u1, u1, u1, u2, u2, u2, cmdKey]
                : [u0, u0, u0, u1, u1, u1, u2, u2, u2];
            this.formationMode = 'square';
        }
    }

    private _generalId?: string;
    public get generalId(): string | undefined { return this._generalId; }
    public set generalId(v: string | undefined) {
        if (v === this._generalId) return;
        this._generalId = v;
        this.applyCompositionAndPreserveCustom();
        // 🔴 [2026-10-20 主人令「哪个武将登场，挂哪个势力的旗帜」] 换将即同步显示势力（旗/染色/名牌）
        this.syncDisplayFaction();
        this.syncGeneralFaction();
    }
    public portraitPath?: string; // [NEW] 军队创建时随机固定立绘
    /** 精锐军团（精锐番号 + 名将 + 战力加成）；≥4万必精锐，<4万 50% 概率。出生定，不降级 */
    private _isElite: boolean = false;
    public get isElite(): boolean { return this._isElite; }
    public set isElite(v: boolean) {
        if (this._isElite === v) return;
        this._isElite = v;
        this.applyCompositionAndPreserveCustom();
    }
    /** 解散标记（区别于战死 destroy）：disband() 设 true，removeArmy 据此判定是否触发战败冷却 */
    public wasDisbanded: boolean = false;
    /** 撤退意图锁：兵力 < DISBAND_TROOP_THRESHOLD 后锁定，途中补兵不掉头，抵家解散或老家沦陷才解除 */
    public isRetreatingHome: boolean = false;
    /** 编年史之战玩家随行军团：输赢都按史收场，战败不覆灭（destroy 只脱离战斗），由 PlayerQuestSystem 收场后清除 */
    public chronicleKeep: boolean = false;
    /**
     * 残兵判定闸：只有**刚打完一仗**才置 true，行为树 IsWeakLegion 判过即消耗掉。
     *
     * 🔴 [2026-09-03 主人定] 「5000 人以下回城」是**战后**标准，**行军中不算**。
     *    原来 IsWeakLegion 直接看 getTroops() < 5000，不问兵是怎么少的 —— 行军减兵
     *    （MarchAttritionSystem，每 15 秒一跳，对所有军团一视同仁）把兵磨到 5000 以下
     *    同样会让军团掉头回家解散。有了这个闸，兵力阈值一场仗只判一次，判完就关。
     */
    public weakCheckAfterBattle: boolean = false;
    /** [2026-09-05 玩家] 免开局集结闸门（只有玩家单骑置 true，见 update 第一段） */
    public exemptFromDeployHold: boolean = false;

    // [IBattleUnit Implementation]
    public get factionId(): string {
        return this._factionId;
    }

    constructor(
        map: GameMap,
        startPos: LatLng,
        targetCity: any,
        troops: number,
        factionId: string,
        onArrive: (army: Army) => void,
        onBattleTick?: (army: Army, deltaTime: number) => void,
        destination?: LatLng, // Optional custom destination
        name?: string, // [NEW] Optional name
        legionType?: LegionType, // [UNIT SYSTEM] 兵种类型
        generalId?: string // [NEW] General Avatar
    ) {
        this.map = map;
        this.position = { ...startPos };
        this.targetCity = targetCity;
        // If destination is provided, use it; otherwise default to city location
        this.destination = destination || (targetCity ? { lat: targetCity.latitude, lng: targetCity.longitude } : startPos);
        this.troops = troops;
        this.initialTroops = troops;
        this._factionId = factionId;
        this._baseFactionId = factionId;
        this.onArrive = onArrive;

        this.id = `army_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        this.name = name || `Army ${this.id.substr(-4)}`; // [FIX] Ensure name is never undefined
        if (legionType) this.legionType = legionType;
        this.generalId = generalId; // Store for UI use only
        this.portraitPath = getRandomFactionPortrait(factionId); // 随机立绘，跟定此军队

        this.createMarker();
        this.updateTerrainSpeed();

        // Initialize renderer with faction ID
        this.renderer = new UnitRenderer(map, this, '999', this.factionId);
        this.syncDisplayFaction();

        // Registration will be handled by LegionManager after instantiation.
        this.lastRegisteredPos = null;

        // [FIX] Initialize lastPosition to prevent jump
        this.lastPosition = { ...startPos };
    }

    public setSpatialRegistry(registry: any): void {
        this.spatialRegistry = registry;
    }

    public getPosition(): LatLng {
        return { ...this.position };
    }

    private createMarker(): void {
        // Marker creation logic removed in favor of UnitRenderer, 
        // kept minimal here if needed in future or logic preservation
    }

    private formatTroops(troops: number): string {
        return Math.floor(troops).toString();
    }

    private debugFrameCount: number = 0;

    public worldSimEventId?: string;

    public update(deltaTime: number): void {
        // 事件军团由世界时钟按本帧实际行军秒数推进，避免重复计步。
        if (this.worldSimEventId) return;
        if (this.isDestroyed) return;

        // 开局集结期：全军在都城列阵待命，不移动（见 DeployGate）。
        // 到点由时间自动放行，不依赖回调，因此不会把军团永久钉死。
        // [2026-09-05 玩家] 玩家单骑豁免：集结是「首发军团齐发」的开场仪式，玩家不是首发军团，
        //   点了据点就该走；否则开局头 5 秒点谁都不动，看着像卡住。
        if (!this.exemptFromDeployHold && isDeployHeld()) return;

        this.updateTerrainSpeed(deltaTime);
        this.updateColumnMarch();

        if (this.postBattleRestRemaining > 0) {
            this.postBattleRestRemaining = Math.max(0, this.postBattleRestRemaining - deltaTime);
            if (this.postBattleRestRemaining === 0) {
                if (this.id === getFollowedArmyId()) {
                    const { lat, lng } = this.position;
                    if (generalHasStrategicEffect(this, 'march_speed_mult')) {
                        emitFollowedGeneralStrategicMapFx(this, 'march_speed_mult', lat, lng, 'pulse', { dedupeMs: 5000, dedupeKey: `${this.id}|march_speed|rest_end` });
                    } else if (generalHasStrategicEffect(this, 'mountain_march_immunity')) {
                        emitFollowedGeneralStrategicMapFx(this, 'mountain_march_immunity', lat, lng, 'pulse', { dedupeMs: 5000, dedupeKey: `${this.id}|mountain|rest_end` });
                    }
                    this.tryEmitPostBattleResumeFx();
                }
            }
        }
        if (this.isPostBattleResting()) return;
        if (this.pursuitRemaining > 0) this.pursuitRemaining = Math.max(0, this.pursuitRemaining - deltaTime);

        // 🔴 [2026-09-26 主人定「我要的是行军播报，不是驻足播报」] **播报不许让军团停步**：
        //    —— 这道闸现在是**活的**：`PlayerQuestSystem.settleBriefingHold` 每帧重按（1.5 秒没人按自动松，永不会钉死）；
        //    按住的这几秒里军团摆**常规阵型**（见 `updateColumnMarch`），看着像在据点歇脚。
        //    军团一路走，播报跟着走；文案按那一段路的长度写，念不完的部分就让它念不完。
        if (this.marchHoldUntilMs > performance.now()) return;

        if (this.pathQueue.length === 0 && this.hasArrived) return;
        if (this.isBlocked()) return;

        // 坐标或路点已坏：停步，避免 NaN 继续污染并拖垮地图渲染
        if (!Number.isFinite(this.position.lat) || !Number.isFinite(this.position.lng)
            || !Number.isFinite(this.destination.lat) || !Number.isFinite(this.destination.lng)) {
            this.pathQueue = [];
            this.hasArrived = true;
            if (Number.isFinite(this.lastPosition.lat) && Number.isFinite(this.lastPosition.lng)) {
                this.position.lat = this.lastPosition.lat;
                this.position.lng = this.lastPosition.lng;
            }
            this.destination = { ...this.position };
            return;
        }

        const currentPos = this.position;
        const dest = this.destination;
        const targetLat = dest.lat;
        const targetLng = dest.lng;

        const dx = targetLat - currentPos.lat;
        // 🔴 [2026-10-13 主人报「玩家抵达阿卡普尔科后没有下海，反而脱离了道路」] 经度差一律取最短：
        //    跨 180° 经线的海路（关岛⇄阿卡普尔科）路点展开成 260°，玩家站在 -99.92°，直接相减差 360°，
        //    就朝反方向走了一整圈经度（上了墨西哥内陆）。
        const dy = shortestLongitudeDelta(currentPos.lng, targetLng);
        const distance = Math.sqrt(dx * dx + dy * dy);



        // If externally managed combat is active, do not move
        if (this.isExternalCombat) {
            return;
        }

        const baseSpeed = this.getSpeed();
        const finalSpeed = baseSpeed * this.currentTerrainMultiplier;
        const moveDist = finalSpeed * deltaTime;

        if (this.hasArrived) return;

        // [FIX] Track position BEFORE moving for renderer interpolation / direction
        this.lastPosition = { lat: this.position.lat, lng: this.position.lng };

        if (this.isOnSea && this.currentLegSea() !== false) {
            this.advanceNaval(moveDist, finalSpeed, deltaTime);
            this.syncSpatialRegistry();
            this.updateMarkerPosition();
            LandSeaSystem.getWaterSampler().scheduleFetch(this.position.lat, this.position.lng, 13);
            return;
        }

        this.advancePath(moveDist);
    }

    public advanceWorldMarch(seconds: number, finish: boolean): void {
        if (this.hasArrived || seconds <= 0) return;
        this.lastPosition = { lat: this.position.lat, lng: this.position.lng };
        this.advancePath(seconds * PLAYER_SPEED_TIERS.UNIFIED_MARCH_SPEED + (finish ? 1e-9 : 0));
        // 推演不经过 update，沿用同一套剩余路程判定，到站这一帧也要收回纵队。
        this.updateColumnMarch();
    }

    private advancePath(moveDist: number): void {
        let remainingDist = moveDist;

        // [VECTOR MOVEMENT] Consume path points until distance exhausted
        while (remainingDist > 0) {
            const dx = this.destination.lat - this.position.lat;
            const dy = shortestLongitudeDelta(this.position.lng, this.destination.lng);
            const distToNext = Math.sqrt(dx * dx + dy * dy);

            // [FIX] Update direction (simple calculation)
            if (distToNext > 0.000001) {
                this.lastDirection = Math.atan2(dy, dx);
            }

            if (distToNext <= remainingDist) {
                // Reached waypoint: Snap to it and consume distance
                this.position.lat = this.destination.lat;
                this.position.lng = normalizeLongitude(this.destination.lng);
                remainingDist -= distToNext;

                // Move to next point if available
                if (this.pathQueue.length > 0) {
                    this.destination = this.pathQueue.shift()!;
                } else {
                    // Path finished!
                    this.syncSpatialRegistry();
                    this.hasArrived = true;
                    this.updateMarkerPosition();

                    const callback = this.onArrive;
                    this.onArrive = () => { };
                    if (typeof callback === 'function') callback(this);

                    return; // Stop moving
                }
            } else {
                // Not enough distance to reach next point: Interpolate
                const ratio = remainingDist / distToNext;
                this.position.lat += dx * ratio;
                this.position.lng = normalizeLongitude(this.position.lng + dy * ratio);
                remainingDist = 0;
            }
        }

        this.syncSpatialRegistry();
        this.updateMarkerPosition();
        // 预取军团当前位置的 ESRI Zoom 13 水域瓦片：走到哪拉到哪，进 13 战斗时
        // getTileMaskSync(13) 命中真实水域（否则同步生成 vs 异步拉取的时序 miss，
        // 回退 zoom 9 判不出线性窄河 → 河畔战场无河，如马格德堡易北河）。
        // scheduleFetch 幂等（cache/pending 去重），只在跨瓦片时才真正发起拉取。
        LandSeaSystem.getWaterSampler().scheduleFetch(this.position.lat, this.position.lng, 13);
    }

    /**
     * 海军实际航行：先把船首以受限角速度转向路点，再沿船首方向位移。
     * 这保证位置与船头使用同一航向；换向时舰船走弧线，不会逻辑位置先倒退、贴图随后调头。
     */
    private advanceNaval(moveDist: number, finalSpeed: number, deltaTime: number): void {
        if (moveDist <= 0 || deltaTime <= 0 || this.hasArrived) return;

        const dx = this.destination.lat - this.position.lat;
        const dy = shortestLongitudeDelta(this.position.lng, this.destination.lng);
        const distToNext = Math.hypot(dx, dy);
        if (distToNext <= 0.000001) {
            this.reachCurrentWaypoint();
            return;
        }

        const targetHeading = Math.atan2(dy, dx);
        if (this.navalHeadingRad === null || !Number.isFinite(this.navalHeadingRad)) {
            this.navalHeadingRad = targetHeading;
        }

        // 累计「绕这个路点转过多少角度」——绕圈判据（见 navalOrbitAngle）。
        // 必须在任何 return 之前累计，否则贴近路点那几帧不计入，转角会少算。
        if (this.navalPrevBearingToDest !== null) {
            let bearingDelta = targetHeading - this.navalPrevBearingToDest;
            while (bearingDelta <= -Math.PI) bearingDelta += Math.PI * 2;
            while (bearingDelta > Math.PI) bearingDelta -= Math.PI * 2;
            this.navalOrbitAngle += bearingDelta;
        }
        this.navalPrevBearingToDest = targetHeading;

        let diff = targetHeading - this.navalHeadingRad;
        while (diff <= -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;

        const turnRate = Army.NAVAL_TURN_RATE_RAD_S * Math.max(1, finalSpeed / Army.NAVAL_BASE_SEA_SPEED);
        const maxTurn = turnRate * deltaTime;
        const turn = Math.max(-maxTurn, Math.min(maxTurn, diff));
        this.navalHeadingRad += turn;
        while (this.navalHeadingRad <= -Math.PI) this.navalHeadingRad += Math.PI * 2;
        while (this.navalHeadingRad > Math.PI) this.navalHeadingRad -= Math.PI * 2;

        const remainingAngle = Math.abs(diff - turn);
        const forwardFactor = Army.NAVAL_MIN_FORWARD_FACTOR
            + (1 - Army.NAVAL_MIN_FORWARD_FACTOR) * Math.max(0, Math.cos(remainingAngle));
        // 尚未对准路点时缩小转弯半径，让船首转得比目标方位更快，避免围着路点追逐。
        // 对准后恢复正常步距；只减速，不挪动路点、不扩大到达捕获范围。
        const turnLimitedAdvance = remainingAngle > 0.000001
            ? distToNext * maxTurn * 0.8
            : Infinity;
        const advance = Math.min(moveDist * forwardFactor, turnLimitedAdvance);
        const minTurnRadius = finalSpeed / turnRate * 1.25;

        // 🔴 [2026-09-01 修「海上行军一颤一颤」] 到达判定**绝不能用最小转弯半径当捕获半径**。
        //    旧写法 captureRadius = max(moveDist, minTurnRadius) = 0.31°（35 km），而海路
        //    相邻顶点中位间距只有 0.54° —— 船走到离路点 35 km 就被瞬移到点上，
        //    等于每段航程有一半多是「跳」过去的。离线验算（scratch/sim_naval_march.mts）：
        //    单帧最大位移 0.3124° = 正常步距的 39 倍，全程 76 次瞬移 —— 这就是主人看到的颤抖。
        //    现在捕获半径只按本帧步距；终点额外给 NAVAL_FINAL_SNAP_DEG(≈2 km) 贴齐，
        //    远小于攻城到达判定 0.2°，不影响任何抵达逻辑。
        const isFinalWaypoint = this.pathQueue.length === 0;
        const captureRadius = Math.max(
            0.000001,
            moveDist,
            isFinalWaypoint ? Army.NAVAL_FINAL_SNAP_DEG : 0,
        );

        if (distToNext <= captureRadius) {
            this.position.lat = this.destination.lat;
            this.position.lng = normalizeLongitude(this.destination.lng);
            this.navalOrbitSec = 0;
            this.reachCurrentWaypoint();
            return;
        }

        // 「掠过」判定取代旧的瞬移：船受最小转弯半径限制，本来就进不了路点那么近，
        //  但只要它已经贴到半径以内又开始**远离**，这个路点在航海意义上就是已经过了 ——
        //  中间路点换下一个路点继续开、位置一寸不挪；若是**最终目的地**（isFinalWaypoint），
        //  贴齐至 destination 再判到达，避免停在 0.08°–0.15° 处导致上层 ≤0.06° 准点校验反复重发寻路绕圈。
        const completeWaypoint = () => {
            if (isFinalWaypoint) {
                this.position.lat = this.destination.lat;
                this.position.lng = normalizeLongitude(this.destination.lng);
            }
            this.reachCurrentWaypoint();
        };
        const receding =
            this.navalPrevDistToNext !== null && distToNext > this.navalPrevDistToNext;
        if (Math.abs(this.navalOrbitAngle) >= Army.NAVAL_ORBIT_ANGLE_LIMIT) {
            // 🔴 [2026-09-05] 绕圈的**主**判据：已经绕着这个路点转过 3/4 圈 —— 不管此刻离它多远、
            //    也不管这一帧是在靠近还是远离，都算过点。下面那两条基于距离的判据留着兜别的情形，
            //    但它们对「绕圈」本身是失灵的（绕圈时距离忽近忽远，见 navalOrbitAngle 说明）。
            completeWaypoint();
        } else if (receding && distToNext <= minTurnRadius) {
            completeWaypoint();
        } else {
            // 🔴 [2026-08-31] 兜底：只要「离路点没变近」就累计计时，超过 NAVAL_ORBIT_BAILOUT_SEC
            //    换下一个路点脱出。转弯半径公式再准也只是模型，真实里还有速度倍率、路点贴着
            //    岸线、连续急转等情况能让船绕住；绕圈是**死循环**（到不了点 → 不换点 → 继续
            //    绕），必须有一条无条件能脱出的路，不能只靠公式吃住所有情况。
            const notCloser =
                this.navalPrevDistToNext !== null && distToNext >= this.navalPrevDistToNext - 1e-9;
            if (notCloser && this.navalOrbitSec + deltaTime >= Army.NAVAL_ORBIT_BAILOUT_SEC) {
                // 换点，且**不要**再写 navalPrevDistToNext —— 上一段的距离会被当成新路点的
                // 基准，下一帧第一时间误判成「没靠近」（reachCurrentWaypoint 已把它清空）。
                completeWaypoint();
            } else {
                this.navalOrbitSec = notCloser ? this.navalOrbitSec + deltaTime : 0;
                this.navalPrevDistToNext = distToNext;
            }
        }

        // 换点/脱出都不打断本帧位移：船一帧都不停，避免换点那一帧出现停顿。
        if (this.hasArrived) return;
        // 🔴 [2026-10-11 主人报「船横穿陆地」（截图：乱入者的船开进内陆）]
        //    海行推进此前**完全不做海陆判定** ⇒ 船能直接开上陆地。
        //    这里加一道**保守**闸门：只在「当前在水、下一位置是陆」这一种情形下不推进
        //    （原地转首，下一帧换个方向再试）。
        //    为什么必须保守：大陆深处/大洋无瓦片区 `isSeaAtMajority` 会判成陆，
        //    若只要「下一位置是陆」就拦，会把大洋里无瓦片区的船**冻死**。
        //    要求 `当前在水` 才算过渡 ⇒ 掩膜不可用时两边都判陆 ⇒ 不拦，绝不卡住行军。
        const nextLat = this.position.lat + Math.cos(this.navalHeadingRad) * advance;
        const nextLng = normalizeLongitude(this.position.lng + Math.sin(this.navalHeadingRad) * advance);
        const onWaterNow = LandSeaSystem.isSeaAtMajority(this.position.lat, this.position.lng);
        const onWaterNext = LandSeaSystem.isSeaAtMajority(nextLat, nextLng);
        if (onWaterNow && !onWaterNext && LandSeaSystem.probeLandSea(nextLat, nextLng) !== 'pending') {
            // 🔴 [2026-10-24 主人定「海上碰到一小点陆地就会变成陆军……除非了一大块陆地可以更换，
            //     如果只是海边过一下，没必要吧」] 走的是**海路**（路点 sea 标记）时，这里不再当刻登陆：
            //   海路边端点吸附在港口城坐标上（城在陆地），船在中途港、沿岸转弯时本来就会擦到岸边——
            //   一下判陆就把整支舰队翻成陆军，下一帧又翻回舰队（实测 0.1 秒级闪烁）。
            //   海路段内保持海军形态；真·大块陆地由 updateTerrainSpeed 的「脚下中心点连续判陆 ≥22km/3 秒」兜底上岸。
            //   只有**不沿海路**（脱路直行、最后一段直奔战场/内陆城市）才保留 2026-10-11 的登陆闸门，
            //   防「船开进内陆」的旧病复发。海路中途（含经过中途港/沿岸岬角、以及最后一段贴岸）一律不换形态；
            //   到港上岸仍走 updateTerrainSpeed 原有的到站迟滞（≈3 秒，见 SiegeManager 到港注释）。
            //   ⚠️ 奔敌城的最后一段由 LegionMarchPath.trimPathFromEnd 插了一个不带 sea 标记的收尾点，
            //      `destination.sea` 不是 true ⇒ 走的就是本闸（与 2026-10-11 行为一致，非新改动）。
            if (this.destination?.sea !== true && LandSeaSystem.isInlandBeyondCoast(nextLat, nextLng)) {
                // 船队抵岸且已深入海岸线缓冲带以内：改为陆军登陆，踏上 (nextLat, nextLng) 陆地并切换为陆军形态继续进发
                this.position.lat = nextLat;
                this.position.lng = nextLng;
                this.lastDirection = targetHeading;
                this.isOnSea = false;
                this.seaFlipDist = 0;
                this.seaFlipElapsed = 0;
                this.applySeaOrLandSpeed(true, this.position, deltaTime);
                return;
            }
        }
        this.position.lat = nextLat;
        this.position.lng = nextLng;
        this.lastDirection = this.navalHeadingRad;
    }

    /** 到达当前路点并切换下一点；最终点沿用原有到达回调语义。 */
    private reachCurrentWaypoint(): void {
        // 换到下一个路点：绕圈兜底的「有没有靠近」是对**当前路点**而言的，必须清零，
        // 否则上一段的距离会被当成新路点的基准，第一帧就误判成「没靠近」。
        this.navalOrbitSec = 0;
        this.navalPrevDistToNext = null;
        // 累计转角是**对当前路点**而言的，换点必须归零，否则上一段绕的角度会算到新路点头上
        this.navalOrbitAngle = 0;
        this.navalPrevBearingToDest = null;
        if (this.pathQueue.length > 0) {
            this.destination = this.pathQueue.shift()!;
            return;
        }

        this.hasArrived = true;
        this.updateMarkerPosition();
        const callback = this.onArrive;
        this.onArrive = () => { };
        if (typeof callback === 'function') callback(this);
    }

    /** 渲染层读取同一实际航向，避免再对已经受限的船首角做第二次滞后。 */
    public getNavalHeadingRad(): number | null {
        return this.navalHeadingRad;
    }

    /** 行军每帧同步空间索引，否则 LegionManager 野战碰撞永远用旧坐标 */
    private syncSpatialRegistry(): void {
        if (!this.spatialRegistry || this.isDestroyed) return;
        const { lat, lng } = this.position;
        if (this.lastRegisteredPos) {
            const dLat = Math.abs(this.lastRegisteredPos.lat - lat);
            const dLng = Math.abs(this.lastRegisteredPos.lng - lng);
            if (dLat < 1e-9 && dLng < 1e-9) return;
            this.spatialRegistry.moveArmy(
                this,
                this.lastRegisteredPos.lat,
                this.lastRegisteredPos.lng,
                lat,
                lng
            );
        } else {
            this.spatialRegistry.registerArmy(this, lat, lng);
        }
        this.lastRegisteredPos = { lat, lng };
    }

    /**
     * 更新海陆贴图 + 地形速度目标；实际倍率对目标做指数平滑。
     * @param deltaTime 游戏秒；≤0（构造/瞬移）时直接贴齐目标，不 lerp
     */
    /**
     * 按对手定战斗形态锁：海战 = 野战、自己在海上、**对手全都在海上**（舰队对舰队）；
     * 否则（攻城、陆战、岸边一方在陆上）整场陆军。开战各入口（BattleUnitFactory / 多军团野战 / 援军入场）调用。
     */
    public lockBattleSeaForm(foes: ReadonlyArray<unknown>): void {
        if (!this.isExternalCombat) return;
        const list = foes.filter(Boolean) as Array<{ isOnSea?: boolean }>;
        this.battleSeaLock = this.currentBattleType === 'field' && this.isOnSea
            && list.length > 0 && list.every((f) => f.isOnSea === true);
        this.applyBattleSeaLock();
    }

    /** 把战斗形态锁落到 isOnSea（与渲染层同步），锁定期间不做海陆判定 */
    private applyBattleSeaLock(): void {
        if (this.battleSeaLock === null) return;
        this.isOnSea = this.battleSeaLock;
        this.seaFlipDist = 0;
        this.seaFlipElapsed = 0;
        if (this.renderer) this.renderer.isOnSea = this.isOnSea;
    }

    /**
     * 剧本定好的水战：在战场上摆成船（或陆军）。江湖水战的战场在内陆江面上，海陆掩膜把那里当陆地，
     * 只改 isOnSea 的话站着等三秒就被判上岸、下一刻又翻回船，来回闪；这里连同累计一起清掉。
     */
    public holdSeaForm(sea: boolean): void {
        this.isOnSea = sea;
        this.seaFlipDist = 0;
        this.seaFlipElapsed = 0;
        if (this.renderer) this.renderer.isOnSea = sea;
    }

    private updateTerrainSpeed(deltaTime: number = 0): void {
        const pos = { lat: this.position.lat, lng: this.position.lng };
        const wasOnSea = this.isOnSea;
        // 🔴 [2026-09-24] 战斗中形态锁死（海战纯海军 / 其余纯陆军），不随脚下海岸线来回切
        if (this.isExternalCombat && this.battleSeaLock !== null) {
            this.isOnSea = this.battleSeaLock;
            this.prevSeaCheckPos = { lat: pos.lat, lng: pos.lng };
            this.applySeaOrLandSpeed(wasOnSea, pos, deltaTime);
            return;
        }

        // 海陆形态去抖，三层（2026-09-01 主人定「按路线判定·港口登船」后的现状）：
        //   ⓪ **路线判定**（下面那段，主力）：走海路段就是海军、走陆路段就是陆军，段内恒定；
        //   ① 区域多数投票（isSeaAtMajority 九宫格 9 点，水域多数才算海）—— 平滑海岸线锯齿；
        //   ② 迟滞（反向判定累计走出 SEA_FLIP_CONFIRM_DEG 或过 SEA_FLIP_CONFIRM_SEC 才翻转）。
        // ①② 现在只服务「不沿路网走」的情形：战场集结、被推下海、瞬移、到站停着。
        // 主人 2026-08-04 的老话仍然算数：宁可迟钝，也不要频繁切换。
        const step = this.prevSeaCheckPos
            ? Math.hypot(pos.lat - this.prevSeaCheckPos.lat, pos.lng - this.prevSeaCheckPos.lng)
            : 0;
        this.prevSeaCheckPos = { lat: pos.lat, lng: pos.lng };

        // 🔴 [2026-09-01 主人定「按路线判定·港口登船」/ 2026-09-24 修复沿海陆路误判变舰队]
        //    形态优先跟着**走的是哪条路**：路网给的 `sea` 标记（RoadRegistry.GraphEdge.isSea）一段之内恒定，
        //    海路两端必是港口城 —— 登船/上岸只发生在港口。
        //      · 踏上海路段 → 登船，整段锁死海军形态；
        //      · 踏上陆路段 → 上岸，整段锁死陆军形态（绝不准沿海近岸海水掩膜采样将陆军篡改为舰队）；
        //      · 只有未走在路网上（如脱路越野、自由移动）时，才回退到海陆掩膜采样。
        // 🔴 [2026-09-24 主人报「军团在行军过程中，从海边过，经常会被瞬间切换成海军又切换回来」]
        //    实测病灶：陆路那一路是**当刻翻转、零迟滞**（`legSea` 一变 `isOnSea` 立刻跟着变），
        //    而沿海常常**陆路与海路并排**，最短路寻路会一段一段择优 → `sea` 标记几公里一交替
        //    → 军团一会儿陆军一会儿舰队，玩家看到的就是「岸边来回切」。
        //    → 比照主人 2026-08-04 定的老规矩（**短于 SEA_FLIP_CONFIRM_DEG 的渡海不变水军**：
        //      「宁可迟钝，也不要频繁切换」），把**同一条距离闸**用在路线标记上：
        //        · **海路标记**：只有「**前方连续海路**加起来够长（≥ SEA_FLIP_CONFIRM_DEG ≈22 公里）」才认它 → 当刻登船；
        //          几公里的短海路标记**直接不认**，形态不动（岸边来回切就此消失）；
        //        · **陆路标记**：照旧当刻上岸（绝不在陆路上变舰队）。
        // 🔴 [2026-10-24 主人定「如果是海上，碰到一小点陆地就会变成陆军……除非了一大块陆地可以更换，
        //     如果只是海边过一下，没必要吧」] **上岸**也补上与登船对称的距离闸：
        //   旧写法在「海路标记」分支里另有一条 `onConfirmedLand` 一票否决 —— 用 isSeaAtMajority 九宫格
        //   （半径 0.05°≈5.5km）判「确认陆地」，船离岸 5km 就被判成陆；而海路边端点又吸附在**港口城坐标**上
        //   （城在陆地上，实测 172 个港城点 94.2% 判陆），于是航线每经过一个中途港都当帧变陆军、
        //   下一帧又当帧变回舰队（0.1 秒级海陆来回闪）。它与本段「一段之内恒定」「上岸只发生在港口」自相矛盾。
        //   现在改为：海路段内形态恒定；只有**脚下中心点**确实压在大块陆地上
        //   （连续累计 ≥ SEA_FLIP_CONFIRM_DEG ≈22 公里 或 ≥ SEA_FLIP_CONFIRM_SEC 3 秒）才上岸 ——
        //   「海边过一下」不再换形态。登船判据不变（前方连续海路够长 + 脚下不是陆地）。
        //   ⚠️ 陆路标记（legSea === false）仍照 2026-09-24 定案当刻上岸，那是真的离开水路上了岸。
        const legSea = this.currentLegSea();
        this.prevLegSea = legSea;
        if (legSea === false) {
            // 🔴 [2026-11-03 海岸线一段距离不切换]
            //   陆上行人走陆路：保持陆军形态。
            //   若是海上船只刚进沿岸陆路（仍在海岸线缓冲带内）：若前方短期内还会再下海，或上岸连续走得还不够远，
            //   在海岸线缓冲带内先不切换为人，避免海边港口「海路→短陆路→海路」人船来回切换；
            //   一旦离开海岸线进入内陆，或沿纯陆路走满确认距离且前方不再紧接海路，即上岸为人。
            if (!this.isOnSea) {
                this.seaFlipDist = 0;
                this.seaFlipElapsed = 0;
                this.applySeaOrLandSpeed(wasOnSea, pos, deltaTime);
                return;
            }
            if (LandSeaSystem.isInlandBeyondCoast(pos.lat, pos.lng)) {
                this.isOnSea = false;
                this.seaFlipDist = 0;
                this.seaFlipElapsed = 0;
                this.applySeaOrLandSpeed(wasOnSea, pos, deltaTime);
                return;
            }
            this.seaFlipDist += step;
            if (step <= 1e-9) {
                this.seaFlipElapsed += Math.max(0, deltaTime);
            } else {
                this.seaFlipElapsed = 0;
            }
            if (
                !this.hasSeaLegAheadWithinDeg(Army.SEA_FLIP_CONFIRM_DEG * 2)
                && (this.seaFlipDist >= Army.SEA_FLIP_CONFIRM_DEG || this.seaFlipElapsed >= Army.SEA_FLIP_CONFIRM_SEC)
            ) {
                this.isOnSea = false;
                this.seaFlipDist = 0;
                this.seaFlipElapsed = 0;
            }
            this.applySeaOrLandSpeed(wasOnSea, pos, deltaTime);
            return;
        }
        if (legSea === true) {
            if (this.isOnSea) {
                // 已是舰队：在海岸线缓冲距离内（周边仍有海）绝不上岸；只有真正深入内陆超出海岸缓冲带且累计够远才上岸。
                const deepInland = LandSeaSystem.isInlandBeyondCoast(pos.lat, pos.lng);
                if (deepInland) {
                    this.seaFlipDist += step;
                    if (step <= 1e-9) {
                        this.seaFlipElapsed += Math.max(0, deltaTime);
                    } else {
                        this.seaFlipElapsed = 0;
                    }
                    if (
                        this.seaFlipDist >= Army.SEA_FLIP_CONFIRM_DEG
                        || this.seaFlipElapsed >= Army.SEA_FLIP_CONFIRM_SEC
                    ) {
                        this.isOnSea = false;
                        this.seaFlipDist = 0;
                        this.seaFlipElapsed = 0;
                    }
                } else {
                    this.seaFlipDist = 0;
                    this.seaFlipElapsed = 0;
                }
                this.applySeaOrLandSpeed(wasOnSea, pos, deltaTime);
                return;
            }
            // 尚未登船（港口岸上/刚离港）：走在海路上（legSea === true）且前方连续海路够长时，
            // 只要脚下中心点已离开陆地（下水），当刻登船（登船后受海岸线缓冲带保护，近岸/岛链航行绝不会再变回骑兵）。
            const centerLand = LandSeaSystem.probeLandSea(pos.lat, pos.lng) === 'land';
            if (!centerLand && this.seaStretchAheadDeg() >= Army.SEA_FLIP_CONFIRM_DEG) {
                this.isOnSea = true;
            }
            this.seaFlipDist = 0;
            this.seaFlipElapsed = 0;
            this.applySeaOrLandSpeed(wasOnSea, pos, deltaTime);
            return;
        }

        // 未走固定路网（或到站停驻）：海岸线缓冲带内保持原形态不切换，只有完全脱离海岸缓冲带才累计翻转
        const wantFlip = this.isOnSea
            ? LandSeaSystem.isInlandBeyondCoast(pos.lat, pos.lng)
            : LandSeaSystem.isOpenSeaBeyondCoast(pos.lat, pos.lng);
        if (!wantFlip) {
            this.seaFlipDist = 0;
            this.seaFlipElapsed = 0;
        } else {
            this.seaFlipDist += step;
            if (step <= 1e-9) {
                this.seaFlipElapsed += Math.max(0, deltaTime);
            } else {
                this.seaFlipElapsed = 0;
            }
            if (
                this.seaFlipDist >= Army.SEA_FLIP_CONFIRM_DEG
                || this.seaFlipElapsed >= Army.SEA_FLIP_CONFIRM_SEC
            ) {
                this.isOnSea = !this.isOnSea;
                this.seaFlipDist = 0;
                this.seaFlipElapsed = 0;
            }
        }

        this.applySeaOrLandSpeed(wasOnSea, pos, deltaTime);
    }

    /**
     * 当前行进段是不是海路：`null` = 这一段不是沿路网走的（形态交回掩膜采样）。
     * 用 `destination`（下一个路点）代表「正在走的这一段」；已经到站停着的军团不算，
     * 免得停在港口的军团被上一段的海路标记按住不变回陆军。
     */
    private currentLegSea(): boolean | null {
        if (this.hasArrived) return null;
        const flag = this.destination?.sea;
        return typeof flag === 'boolean' ? flag : null;
    }

    /**
     * 前方**连续海路**一共还有多长（度）：当前位置 → 第一个路点，再加后面一路 `sea` 标记的点之间的距离。
     *
     * 🔴 [2026-09-24 主人报「从海边过，经常被瞬间切换成海军又切换回来」]
     *    沿海常常陆路与海路并排，最短路寻路一段一段择优 → `sea` 标记几公里一交替，
     *    形态就跟着来回切。这里量出「这一串海路有多长」，短于 `SEA_FLIP_CONFIRM_DEG`（≈22 公里）的**不认**，
     *    与主人 2026-08-04 定的老规矩一致：「短于这个距离的渡海不变水军，宁可迟钝，也不要频繁切换」。
     */
    private seaStretchAheadDeg(): number {
        const queue = this.pathQueue as Array<{ lat: number; lng: number; sea?: boolean }>;
        let deg = 0;
        if (queue.length === 0) {
            const dest = this.destination as { lat: number; lng: number; sea?: boolean } | null;
            return dest?.sea === true
                ? Math.hypot(dest.lat - this.position.lat, shortestLongitudeDelta(this.position.lng, dest.lng))
                : 0;
        }
        deg += Math.hypot(queue[0].lat - this.position.lat, shortestLongitudeDelta(this.position.lng, queue[0].lng));
        for (let i = 0; i < queue.length; i++) {
            if (queue[i].sea !== true) break;
            const next = queue[i + 1];
            if (next) deg += Math.hypot(next.lat - queue[i].lat, shortestLongitudeDelta(queue[i].lng, next.lng));
        }
        return deg;
    }

    /** 前方 maxDeg（度）行程内是否还会踏上海路段（防止沿海短陆路夹在两段海路之间导致下船又上船） */
    private hasSeaLegAheadWithinDeg(maxDeg: number): boolean {
        const dest = this.destination as { lat: number; lng: number; sea?: boolean } | null;
        if (!dest) return false;
        if (dest.sea === true) return true;
        const queue = this.pathQueue as Array<{ lat: number; lng: number; sea?: boolean }>;
        let acc = Math.hypot(dest.lat - this.position.lat, shortestLongitudeDelta(this.position.lng, dest.lng));
        let prev = dest;
        for (let i = 0; i < queue.length; i++) {
            if (acc > maxDeg) return false;
            const pt = queue[i];
            if (pt.sea === true) return true;
            acc += Math.hypot(pt.lat - prev.lat, shortestLongitudeDelta(prev.lng, pt.lng));
            prev = pt;
        }
        return false;
    }

    /** 海/陆形态确定之后的共同收尾：船型锁 → 速度目标 → 平滑 → 同步渲染层。 */
    private applySeaOrLandSpeed(wasOnSea: boolean, pos: LatLng, deltaTime: number): void {
        // 船型锁：登船（上岸→海）当刻按兵力定船，锁定整航程；上岸清空。
        //   （已在海上却无锁，如中途注册的情形，也补一次锁，防回退到实时算法闪图。）
        if (this.isOnSea) {
            if (!wasOnSea || this.navalShipAssetLock === null) {
                this.navalShipAssetLock = this.preferredNavalShip
                    ?? getNavalShipAssetId(this.getTroops(), this.cultureRegion, this.getFactionId());
            }
        } else if (this.navalShipAssetLock !== null) {
            this.navalShipAssetLock = null;
        }

        // 水域：登船后全军统一速度（兵种加成失效；④ 渡海/水网机动文化 ×1.25）
        if (this.isOnSea) {
            this.terrainSpeedTarget = this.type === 'hero'
                ? PLAYER_MOVE_SPEED.sea
                : SEA_SPEED_MULTIPLIER * getArmyCultureSeaSpeedMultiplier(this);
            this.confirmedLandKind = null;
            this.landFlipFrames = 0;
        } else {
            // 上岸：清掉海军航向与绕圈判据，免得下次出海带着上一段航程的旧账
            this.navalHeadingRad = null;
            this.navalOrbitSec = 0;
            this.navalPrevDistToNext = null;
            this.navalOrbitAngle = 0;
            this.navalPrevBearingToDest = null;
            // 陆地：四系 × 平原/山地；如履平地或 ③ 山地行军专精文化 → 山地按平原格查表
            const rawLand = LandTerrainSystem.classifyAt(pos) ?? 'mountain';
            const desiredKind: 'plain' | 'mountain' =
                rawLand === 'mountain'
                && (generalHasStrategicEffect(this, 'mountain_march_immunity') || isArmyCultureMountainMarchImmune(this))
                    ? 'plain'
                    : rawLand === 'plain'
                        ? 'plain'
                        : 'mountain';

            // 平原/山地滞回：边界 hex 抖动时不立刻改目标倍率（与海陆去抖同思路）
            if (this.confirmedLandKind === null) {
                this.confirmedLandKind = desiredKind;
                this.landFlipFrames = 0;
            } else if (desiredKind === this.confirmedLandKind) {
                this.landFlipFrames = 0;
            } else if (++this.landFlipFrames >= LAND_TERRAIN_FLIP_CONFIRM_FRAMES) {
                this.confirmedLandKind = desiredKind;
                this.landFlipFrames = 0;
            }

            // 玩家只按 PLAYER_MOVE_SPEED 三档走（2026-12-27 主人定），不查兵种表、不叠文化加成
            if (this.type === 'hero') {
                this.terrainSpeedTarget = PLAYER_MOVE_SPEED[this.confirmedLandKind];
            } else {
                const moveClass = this.preferredMoveClass ?? this.resolveMoveClassFromSlots();
                const base = MOVEMENT_MATRIX[moveClass][this.confirmedLandKind];
                const plainCultureMult = this.confirmedLandKind === 'plain' ? getArmyCulturePlainSpeedMultiplier(this) : 1;
                this.terrainSpeedTarget = base * plainCultureMult * getArmyMeleeTraitSpeedMultiplier(this);
            }
        }

        // 平滑：约 TERRAIN_SPEED_LERP_TAU_SEC 内贴近目标；构造/瞬移 deltaTime≤0 则贴齐
        if (deltaTime <= 0) {
            this.currentTerrainMultiplier = this.terrainSpeedTarget;
        } else {
            const t = 1 - Math.exp(-deltaTime / TERRAIN_SPEED_LERP_TAU_SEC);
            this.currentTerrainMultiplier +=
                (this.terrainSpeedTarget - this.currentTerrainMultiplier) * t;
        }

        if (this.renderer) {
            this.renderer.isOnSea = this.isOnSea;
            this.renderer.navalShipAssetLock = this.navalShipAssetLock;
        }
    }

    /**
     * 🔴 [2026-09-23 主人定「军团的行军速度要以军团中行军最慢的为准」]
     *
     * 军团的移动大类**看它自己的编成**，不再看文化区 —— 编成里最慢的那个兵种拖住全军：
     *   · 编成里有战象（`spd ≤ ELEPHANT_SPD_MAX`）→ `ELEPHANT`（四档里最慢的一档）；
     *   · **全是骑兵**（`cls === 'cav'`）→ `CAVALRY`：没有步兵拖累，最慢的就是骑兵本身；
     *   · **只要编成里有步 / 远程** → `INFANTRY`。
     *     这一条正是"以最慢的为准"的要害：混编军团的最慢兵种是步兵，那就得走步兵速度，
     *     **不能因为带了几队骑兵就按骑兵跑**。故不再使用 `MIXED` 档（见下）。
     *
     * 判据只用兵种表里既有的 `cls` 与 `spd`，不新造映射。实测（`scratch/_audit_legion_move_class.mts`）：
     * 全部文化编成里出现的兵种速度只有三档 —— 骑 130 / 步·远 50~99 / 象 40，**没有攻城器**，
     * 所以上面三条覆盖全部编成，不会出现"最慢的兵种没有档可归"。
     *
     * ⚠️ 副作用（如实记在这里）：`MOVEMENT_MATRIX.MIXED`（平原 1.5）从此没有军团会归到 ——
     *    它是按"步骑混编"设的中档，而"以最慢为准"下混编就该等于步兵档。**表本身一个字没改**，
     *    将来若要把混编单独留一档，改回 `hasCav && hasFoot → 'MIXED'` 即可。
     *
     * 拿不到编成（离线构造、老军团、玩家单骑）时回落到原来的文化区口径，行为不变。
     */
    private resolveMoveClassFromSlots(): MovementClass {
        const keys = this.cultureSlots;
        if (!keys || !keys.length) {
            return this.cultureRegion ? getCultureMovementClass(this.cultureRegion) : 'MIXED';
        }
        let hasElephant = false;
        let hasCav = false;
        let hasFoot = false;
        for (const k of keys) {
            const t = (WAR_TYPES as Record<string, { cls?: string; spd?: number } | undefined>)[k];
            if (!t) continue;
            if ((t.spd ?? 999) <= Army.ELEPHANT_SPD_MAX) hasElephant = true;
            if (t.cls === 'cav') hasCav = true;
            else hasFoot = true;
        }
        if (hasElephant) return 'ELEPHANT';
        if (hasCav && !hasFoot) return 'CAVALRY';
        return 'INFANTRY';
    }

    /** 编成里 `spd` 不超过它就算"有战象"（实测：全部文化编成中只有战象是 40，步兵最低 50） */
    private static readonly ELEPHANT_SPD_MAX = 45;

    private getSpeed(): number {
        return (
            PLAYER_SPEED_TIERS.UNIFIED_MARCH_SPEED
            * this.speedMultiplier
            * getGeneralMarchSpeedMultiplier(this)
        );
    }

    public setSpeedMultiplier(multiplier: number): void {
        this.speedMultiplier = multiplier || 1.0;
        gameLog('army', `[Army] ${this.name || this.id} speed multiplier set to: ${this.speedMultiplier}`);
    }

    private updateMarkerPosition(): void {
        if (!this.marker && !this.renderer) return;

        if (this.renderer) {
            // Renderer handles its own position updates via game loop or we can notify it
            // In current architecture, renderer tracks army position.
            // But we might need to strictly sync it here if needed.
        }

        // Legacy marker logic removed or simplified
    }

    private rotatePoint(x: number, y: number, angle: number): { lat: number, lng: number } {
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);

        return {
            lat: y * cos - x * sin,
            lng: y * sin + x * cos
        };
    }

    public split(amount: number): Army | null {
        if (amount <= 0 || amount >= this.troops) {
            console.warn(`[Army] Invalid split amount: ${amount} (Current: ${this.troops})`);
            return null;
        }

        // Deduct troops
        this.troops -= amount;

        // Create new army (clone properties)
        const newPos = { ...this.position }; // Clone position
        const newArmy = new Army(
            this.map,
            newPos,
            null, // No target initially
            amount,
            this.factionId,
            () => { }, // Dummy onArrive
            undefined, // onBattleTick
            undefined, // destination
            this.name // [USER REQUEST] Keep same name, no suffix
        );
        newArmy.type = this.type; // Inherit type (legion/army)
        newArmy.cultureSlots = this.cultureSlots ? [...this.cultureSlots] : null; // [NEW] Inherit culture slots
        newArmy.cultureScales = this.cultureScales ? [...this.cultureScales] : null; // [NEW] Inherit culture scales
        newArmy.formationMode = this.formationMode; // [NEW] Inherit formation mode
        newArmy.cultureRegion = this.cultureRegion; // [NEW] Inherit culture region (三角纯骑加成)
        // 🔴 [2026-10-15] 分出来的军团按**自己的**武将 / 精锐重算编制：照抄会连母军团的主将队（第 10 队）一起带走，与战术层对不上
        if (newArmy.cultureSlots) applyLegionCultureComposition(newArmy, newArmy.cultureRegion ?? undefined);
        // 行军减兵：子军团继承父军团断粮计时（防拆分刷补给漏洞；小数累加器不复制，<1 兵无刷取空间）
        newArmy.timeSinceSupply = this.timeSinceSupply;
        newArmy.attritionChunkSec = this.attritionChunkSec;
        newArmy.attritionChunkCount = this.attritionChunkCount;

        gameLog('army', `[Army] Splitting ${amount} from ${this.id}. Remaining: ${this.troops}. New Army: ${newArmy.id}`);
        return newArmy;
    }

    /** 编年史班师未抵达：边走边渐隐（不置毁，时长结束后再 silent disband） */
    public beginMovingDespawnFade(): boolean {
        if (!this.renderer) return false;
        this.renderer.beginMovingDespawnFade();
        return true;
    }

    public isDespawnFading(): boolean {
        return this.renderer?.isDespawnFading() === true;
    }

    /** 解散：兵力已并入出发城，军团以非战死方式退出（无尸体、无覆没播报）；silent 为 true 时直接收起不渐隐（入城归建 / 移动渐隐已结束） */
    public disband(opts?: { silent?: boolean }): void {
        this.wasDisbanded = true;
        this.isDestroyed = true;
        this.isExternalCombat = false;
        this.isAttacking = false;
        this.currentBattleType = null;
        this.postBattleRestRemaining = 0;
        if (this.renderer) {
            this.renderer.stopAttack();
        }
        if (this.spatialRegistry && this.lastRegisteredPos) {
            this.spatialRegistry.unregisterArmy(this, this.lastRegisteredPos.lat, this.lastRegisteredPos.lng);
            this.lastRegisteredPos = null;
        }
        if (this.marker) {
            this.marker.remove();
            this.marker = null;
        }
        if (this.label) {
            this.label.remove();
            this.label = null;
        }
        if (this.renderer) {
            if (opts?.silent) {
                this.renderer.destroy();
            } else {
                this.renderer.beginDespawnFade();
            }
            this.renderer = null;
        }
    }

    public destroy(): void {
        if (this.chronicleKeep) {
            this.feedAnnihilation = undefined;
            this.setCombatState(false);
            return;
        }
        this.isDestroyed = true;
        // 清掉运行时战略技 override 与「已脉冲」记录：否则 Map/Set 只增不减，
        // 且军团 id 若被复用，新军团会继承前任随机到的技。
        clearStrategicSkillOverride(this.id);
        this.isExternalCombat = false;
        this.isAttacking = false;
        this.currentBattleType = null;
        this.postBattleRestRemaining = 0;
        if (this.renderer) {
            this.renderer.stopAttack();
        }

        // [CRITICAL] Unregister from physics engine to prevent "Ghost Residue"
        if (this.spatialRegistry && this.lastRegisteredPos) {
            gameLog('army', `[Army] Destroying ${this.name || this.id}. Unregistering from (${this.lastRegisteredPos.lat},${this.lastRegisteredPos.lng})`);
            this.spatialRegistry.unregisterArmy(this, this.lastRegisteredPos.lat, this.lastRegisteredPos.lng);
            this.lastRegisteredPos = null;
        }

        if (this.marker) {
            this.marker.remove();
            this.marker = null;
        }
        if (this.label) {
            this.label.remove();
            this.label = null;
        }
        if (this.renderer) {
            const rendererRef = this.renderer;
            // 尸体必须可见：战败前 resume/神出鬼没可能已把 visible 关掉
            rendererRef.setVisible(true);
            rendererRef.destroyTime = Date.now();
            getGlobalUnitRenderer()?.invalidateView();
            const corpseMs = GameConfig.LEGION.CORPSE_DISPLAY_MS;
            /* 🔴 [2026-09-12 主人报障「战略地图看不到阵亡动画，也看不到 15 秒尸体渐隐」]
             *   原来这里是一条写死的 `setTimeout(rendererRef.destroy, corpseMs)`，走**真实时间**、
             *   13 残局期间照跑不误。而残局时长 FOLLOW_SWITCH_DELAY_MS 已被改成 15000，
             *   与 CORPSE_DISPLAY_MS 同长且**同时起算**（军团阵亡 → 演出判负 → 立刻起残局），
             *   于是退场那一刻这条定时器早已（或刚好）到点，unit 已被 unregister ——
             *   `BattleSceneLayer.exit` 里那句 `resetCorpseTimers()` 连对象都找不到，
             *   重置的是空集合，所以「重置尸体计时」那版修法没有任何效果。
             *   （残局期间 GlobalUnitRenderer.animate 因地图容器 hidden 整个早退，
             *     尸体一帧没画过、阵亡动画的槽位状态机也一格没走，全被这条定时器白白吃掉。）
             *
             *   改成「到点前重新对表」的清扫器，两条规矩：
             *     ① 13 场景还在（战略地图被盖住）→ 不清除，顺延；
             *     ② 清除时刻永远跟着 `destroyTime` 走 —— 退场时 resetCorpseTimers 把它推到当下，
             *        尸体自然从零重新走满 15 秒（保留 + 末段渐隐），与绘制那边同一个时间基准。
             */
            const sweepCorpse = (): void => {
                const scene13Up = (window as { game?: { battleScene?: { isActive?(): boolean } } }).game
                    ?.battleScene?.isActive?.() === true;
                const left = (rendererRef.destroyTime ?? Date.now()) + corpseMs - Date.now();
                if (scene13Up || left > 0) {
                    setTimeout(sweepCorpse, Math.max(left, 500));
                    return;
                }
                rendererRef.destroy();
            };
            setTimeout(sweepCorpse, corpseMs);
            this.renderer = null;
        }

        if (this.type === 'legion' && this.feedAnnihilation && Army.annihilationReporter) {
            const info = this.feedAnnihilation;
            this.feedAnnihilation = undefined;
            Army.annihilationReporter(this, info);
        }
    }

    public getFactionId(): string {
        return this._factionId;
    }

    /**
     * 🔴 [2026-10-20 主人令「一个据点多个武将，一个武将一个势力，哪个武将登场挂哪个势力的旗帜」]
     * **显示用势力**：武将自己的势力优先（旗、染色、名牌走这个），否则军团本来势力。
     * 只影响显示，`getFactionId()`（AI/归属/攻防判定）不变。
     */
    public getDisplayFactionId(): string {
        // 🔴 [2026-10-26 主人令「有武将的，为什么是叛军？不对呀」]
        //    叛军 panshu 是「没有武将的据点」的兜底无主状态（无字旗、不能出征），**带武将的部队绝不能显示成叛军**。
        //    经典战「敌势力＝本方势力（史实内战／缺对应政权）」时，引擎拿 panshu 当占位势力让两军能互相开打；
        //    显示层一律回到武将自己的势力（只影响旗面/染色/播报，`getFactionId()` 的 AI/归属/攻防判定不变）。
        // 🔴 [2026-10-26 主人令「军团排行榜中，不要显示叛军的信息，没有意义」] 查势力要走 `getFactionIdOfGeneral`
        //    （＝武将表＋战场人物表，与 CombatUI 显示口径同一真源）：经典战敌将多为 `bfe_*` 战场人物，
        //    `getGeneralOwnFactionId` 只查武将表、查不到就退回 panshu，军团榜里就冒出一个「叛军」。
        if (isBlankRebelFaction(this._factionId) && this._generalId) {
            return getFactionIdOfGeneral(this._generalId) ?? this._factionId;
        }
        return this._factionId;
    }

    /** 把显示势力同步给渲染器（旗面/染色都读 renderer.factionId） */
    private syncDisplayFaction(): void {
        if (this.renderer) this.renderer.factionId = this.getDisplayFactionId();
    }

    /** 军团出身势力（老家据点的势力；历史模式下可能与 `getFactionId()` 不同） */
    public getHomeFactionId(): string {
        return this._baseFactionId;
    }

    /**
     * 🔴 [2026-10-20 主人令「不能让同势力的人乱打，不能白起打王龁」「历史模式，出城的军团是真归秦了」]
     * 历史模式：军团**真实势力**＝武将自己的势力（没有就回出身势力）→ 敌我、占城归属都按它。
     * 🔴 [2026-10-23 主人「城被占，城里武将归占领者」] 乱斗不跟武将走：军团势力＝派它出来的那座城的主人（出身势力）。
     * 剧本 / 乱斗 / 编辑器不动。
     */
    private syncGeneralFaction(): void {
        // 🔴 [2026-10-24 主人「城被占武将归占领者，依然生效」] 历史模式也一样：军团势力＝派它出来的城的主人，不再跟武将自己的政权走
        return;
        // eslint-disable-next-line no-unreachable
        if (getGameMode() !== 'centenarian' || this._baseFactionId === undefined) return;
        const want = getGeneralOwnFactionId(this._generalId) ?? this._baseFactionId;
        if (want === this._factionId) return;
        this._factionId = want;
        this.syncDisplayFaction();
        if (this.cultureSlots) applyLegionCultureComposition(this, this.cultureRegion ?? undefined);
    }

    /** 事件链接管军团时统一势力 id（如旧 huaxia → qin） */
    public setFactionId(factionId: string): void {
        this._baseFactionId = factionId;
        if (this._factionId === factionId) return;
        this._factionId = factionId;
        this.syncDisplayFaction();
        this.applyCompositionAndPreserveCustom();
    }

    public getTargetCity(): any {
        return this.targetCity;
    }

    public getTroops(): number {
        return this.troops;
    }

    public getInitialTroops(): number {
        return this.initialTroops;
    }

    public setTroops(troops: number): void {
        let next = Math.max(0, Math.floor(troops));
        this.troops = next;
        if (this.label) {
            // Label update logic...
            // Kept for minimizing diff but practically unused if label is null
        }
    }

    public setOnArriveCallback(callback: (army: Army) => void): void {
        this.onArrive = callback;
        this.hasArrived = false;
    }

    // Resume Logic
    private savedPathQueue: LatLng[] = [];
    private savedDestination: LatLng | null = null;
    private savedTargetCity: any = null;

    /** 立即停止行军；saveState=true 时写入战前道路存档（规则见 march/marchStopPolicy.ts） */
    public stopMovement(saveState: boolean = false): void {
        if (saveState) {
            const prevLen = this.savedPathQueue.length;
            const snapshot = captureMarchSaveSnapshot(
                this.pathQueue,
                this.destination,
                this.targetCity,
                {
                    savedPathQueue: this.savedPathQueue,
                    savedDestination: this.savedDestination,
                    savedTargetCity: this.savedTargetCity,
                }
            );
            this.savedPathQueue = snapshot.savedPathQueue;
            this.savedDestination = snapshot.savedDestination;
            this.savedTargetCity = snapshot.savedTargetCity;
            if (this.pathQueue.length > 0 || (snapshot.savedPathQueue.length > 0 && prevLen === 0)) {
                gameLog(
                    'army',
                    `[Army] Stopped movement and SAVED state. Path length: ${snapshot.savedPathQueue.length}`
                );
            }
        } else {
            const cleared = emptyMarchSaveSnapshot();
            this.savedPathQueue = cleared.savedPathQueue;
            this.savedDestination = cleared.savedDestination;
            this.savedTargetCity = cleared.savedTargetCity;
        }

        this.pathQueue = [];

        this.destination = { ...this.position };
        this.hasArrived = true;

        // [FIX] Synchronize physics registry with position
        if (this.spatialRegistry) {
            if (this.lastRegisteredPos) {
                this.spatialRegistry.moveArmy(this, this.lastRegisteredPos.lat, this.lastRegisteredPos.lng, this.position.lat, this.position.lng);
            } else {
                this.spatialRegistry.registerArmy(this, this.position.lat, this.position.lng);
            }
            this.lastRegisteredPos = { lat: this.position.lat, lng: this.position.lng };
        }

        this.updateMarkerPosition();
    }

    public hasSavedMarchState(): boolean {
        return !!(this.savedDestination || this.savedPathQueue.length > 0);
    }

    public getSavedMarchTargetCityId(): string | undefined {
        return this.savedTargetCity?.id;
    }

    public clearSavedMarchState(): void {
        this.savedPathQueue = [];
        this.savedDestination = null;
        this.savedTargetCity = null;
    }

    /** 战前保存的完整路径预览（恢复前） */
    public buildMarchDisplayPath(): LatLng[] {
        const pos = this.getPosition();
        if (!this.savedDestination && this.savedPathQueue.length === 0) {
            return [pos];
        }
        const path: LatLng[] = [pos];
        if (this.savedDestination) {
            path.push({ ...this.savedDestination });
        }
        path.push(...this.savedPathQueue.map((p) => ({ ...p })));
        return path;
    }

    /**
     * [NEW] Resume movement from saved state (if any)
     * Returns true if resumed, false if no saved state
     */
    public resumeMovement(): boolean {
        if (!this.savedDestination && this.savedPathQueue.length === 0) {
            return false;
        }

        gameLog('army', `[Army] ${this.name} 恢复战前道路行军，剩余 ${this.savedPathQueue.length + 1} 段`);
        this.destination = this.savedDestination
            ? { ...this.savedDestination }
            : { ...this.savedPathQueue.shift()! };
        this.pathQueue = this.savedPathQueue.map((p) => ({ ...p }));
        this.hasArrived = false;
        if (!this.isExternalCombat) this.renderer?.stopAttack();

        this.savedDestination = null;
        this.savedPathQueue = [];
        this.savedTargetCity = null;

        // 三种视野技统一于恢复行军时起效并 pulse
        if (generalHasStrategicEffect(this, 'hide_during_peacetime')) {
            this.setVisible(false);
            getGlobalUnitRenderer()?.invalidateView();
        }
        emitFollowedVisionStrategicFxOnMarch(this, this.position.lat, this.position.lng);

        this.updateMarkerPosition();
        return true;
    }

    /**
     * 🔴 [2026-09-26 主人令] **停步待令**：播报没念完就地驻足，念完再走（见 `Army.update` 那道闸）。
     *   只有 `PlayerQuestSystem` 会按它（走到本段终点＝B 点，而这一段的旁白还在念）。
     * 🔴 [2026-09-26 主人报障「怎么不动了？」] **必须每帧重新按**（`setMarchHold(true)` 顶多管 1.5 秒）：
     *   按的人（任务系统）只要有一帧没再按 —— 任务换了、播报链断了、异常了 —— 闸自己就松，
     *   军团**永远不会被钉在路上**（这是「停下等念完」唯一允许的实现方式）。
     */
    private marchHoldUntilMs = 0;

    public setMarchHold(on: boolean): void {
        this.marchHoldUntilMs = on ? performance.now() + 1500 : 0;
    }

    public isMarchHeld(): boolean { return this.marchHoldUntilMs > performance.now(); }

    public moveAlongPath(path: MarchPoint[]): void {
        if (path.length === 0) return;
        // clone to avoid side effects；滤掉坏点，避免一路写进 NaN
        const newPath = path.filter((p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lng));
        if (newPath.length === 0) return;
        this.destination = newPath.shift()!;
        this.pathQueue = newPath;
        this.hasArrived = false;
        // 上路即收起「只摆姿态」的攻击形态（setVisualCombatPose 残留会让军团边走边摆攻击兵模）
        if (!this.isExternalCombat) this.renderer?.stopAttack();

        // 三种视野技统一于开始行军时起效并 pulse
        if (generalHasStrategicEffect(this, 'hide_during_peacetime')) {
            this.setVisible(false);
            getGlobalUnitRenderer()?.invalidateView();
        }
        emitFollowedVisionStrategicFxOnMarch(this, this.position.lat, this.position.lng);

        // Update marker rotation immediately
        this.updateMarkerPosition();
    }

    public getRenderer() {
        return this.renderer;
    }

    /**
     * 硬设坐标。若仍在行军（pathQueue 非空），先停步并清空路径，避免传送后沿旧路点蠕动/卡死。
     * 战前道路存档请调用方用 stopMovement(true) 自行处理；此处不写存档。
     */
    public setPosition(lat: number, lng: number): void {
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
        if (!this.hasArrived || this.pathQueue.length > 0) {
            this.pathQueue = [];
            this.hasArrived = true;
            this.destination = { lat, lng };
        }
        this.position.lat = lat;
        this.position.lng = lng;

        // [FIX] Sync with physics engine
        if (this.spatialRegistry) {
            if (this.lastRegisteredPos) {
                this.spatialRegistry.moveArmy(this, this.lastRegisteredPos.lat, this.lastRegisteredPos.lng, lat, lng);
            } else {
                this.spatialRegistry.registerArmy(this, lat, lng);
            }
            this.lastRegisteredPos = { lat, lng };
        }

        this.updateMarkerPosition();
    }

    // [IBattleUnit] 野战/攻城由 CombatSystem 驱动；必须在此收尾战斗姿态
    public winStreak: number = 0;

    public onBattleStart = (_opponent: IBattleUnit, battleType: 'siege' | 'field'): void => {
        const opponentPos = _opponent.getPosition();
        this.battleStartTroops = this.troops;
        this.setCombatState(true, battleType, opponentPos);
        this.lockBattleSeaForm([(_opponent as { getEntity?: () => unknown }).getEntity?.() ?? _opponent]);
        // 🔴 [2026-11-09] 主角随军：记下开战那一刻的双方兵力与对手，结算时写进一生履历
        const game = (window as any).game;
        if (game?.playerHero && game.playerHero.getHostLegionId() === this.id) {
            game.playerHero.noteHostBattleStart(_opponent, battleType);
        }
        // 停步与路径存档由 LegionManager/SiegeManager 开战前完成；勿再 stopMovement 以免空队列覆写 savedPathQueue
    };

    public onBattleEnd = (result: 'victory' | 'defeat', _opponent: IBattleUnit, _enemyKilled: number): void => {
        // [Morale] First Sortie ends after the first battle
        this.hasFoughtSinceDepart = true;
        if (result === 'victory') {
            this.winStreak = (this.winStreak || 0) + 1;
        } else {
            this.defeatedTroops = this.battleStartTroops;
            this.winStreak = 0;
        }

        // [2026-09-05 玩家] 若玩家随军入伍，结算战略战功
        const game = (window as any).game;
        if (game?.playerHero && game.playerHero.getHostLegionId() === this.id) {
            game.playerHero.onHostBattleEnd(result, _enemyKilled, _opponent);
        }

        if (this.isDestroyed) return;
        // 攻城战后：战前存档路径的终点 = 刚打完的城锚点，恢复它 = 打完先进城再走。
        // 必须清存档让行为树重新选目标 → moveLegionToCity 走「来路折返」直接去下一个目标。
        // （currentBattleType 会在 setCombatState(false) 时被清空，须先读。）
        const wasSiegeBattle = this.currentBattleType === 'siege';
        const wasHuntingArmy = !!(this as { isHuntingEnemyArmy?: boolean }).isHuntingEnemyArmy;
        (this as { isHuntingEnemyArmy?: boolean }).isHuntingEnemyArmy = false;
        if (result === 'victory') {
            this.setCombatState(false);
            if (wasSiegeBattle || wasHuntingArmy) {
                this.clearSavedMarchState();
                if (wasHuntingArmy) this.setTargetCity(null);
                gameLog('army', `[Army] ${this.name} ${wasSiegeBattle ? '攻城' : '追击野战'}胜后清战前路径存档，由行为树重新选目标（不再先进城）`);
            } else {
                this.resumeMovement();
            }
        } else {
            // 战败：只清战斗态。即将 destroy 留 15s 尸体，禁止 resume（会触发隐身/清档）
            this.clearExternalCombatState();
        }
        // 开一次残兵判定闸：兵力阈值只在战后判，行为树判完即关（见 weakCheckAfterBattle）
        this.weakCheckAfterBattle = true;
    };

    // [IBattleUnit Implementation]
    public get unitType(): import('../combat/CombatSystem').UnitType {
        return 'army'; // 明确作为 army 类型
    }

    /** 战略技门禁需由 IBattleUnit 取回实际军团实体。 */
    public getEntity(): Army {
        return this;
    }

    // Morale System
    public morale: number = 100;
    public maxMorale: number = 100;

    public setMorale(value: number): void {
        this.morale = Math.max(0, Math.min(this.maxMorale, value));
    }

    public get maxTroops(): number {
        return this.initialTroops;
    }

    // 显式实现 getPosition 以匹配 IBattleUnit (返回 {lat, lng})
    // getPosition() 已经存在并返回 LatLng (兼容)

    public setTargetCity(city: any): void {
        this.targetCity = city;
    }
}
