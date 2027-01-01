import type { BattleType } from '../../combat/CombatSystem';
import type { CityType } from '../../types/core';
import type { CalendarSeason4 } from '../../world/environment/seasonalGround';
import type { Regroup } from './Scene13Regroup';
import type { FlankRun } from './Scene13CavalryFlank';
import type { VolleyRun } from './Scene13Volley';
import type { LineupGeneral } from '../../legion/MeleeCorps';

/** 攻城战守方城墙/城门：可攻击建筑目标（士兵能打、HP 归零即破，照 DE）。不进 WarMan 网格，独立维护。 */
export interface WarBuilding {
    f: 0 | 1;
    /** 'STONE_WALL' | 'WOOD_WALL' | 'STONE_GATE'（查 WALL_GATE_STATS） */
    key: string;
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    /** 围殴上限（同 SPREAD_CAP，复用 search 的 claims 逻辑） */
    claims: number;
    /** 本帧锁定计数结转（同 WarMan.claimsNext，帧末统计多少兵锁定它） */
    claimsNext: number;
    /** 围攻计数（同 WarMan.atkNext，被谁打计数） */
    atkNext: number;
    /** 围殴加成（gangMul 读这个） */
    atkers: number;
    /** 关联装饰精灵（破墙时标记 destroyed → 不再绘制、不再阻挡） */
    sprite: DecorSprite;
    /** 关联的附属物理屏障精灵（破门时一并标记 destroyed / obstructionDisabled 解除阻挡） */
    extraSprites?: DecorSprite[];
    /** 正面防线的墙门在仍有阻挡时可以持续锁定。 */
    linked?: boolean;
    /** 同一城门与相邻墙件。伤害、首次挨打时间和保底统一由主门结算。 */
    section?: { gate: WarBuilding; members: WarBuilding[]; material: 'wood' | 'stone' | 'fortified' };
    /** 石墙破损档素材目录名数组 [D25, D50, D75]。 */
    destrAssets?: string[];
    /** 🔴 [2026-10-12 主人令] 城内建筑/箭塔（DE 血量）：name = 素材名；tower = 对应箭塔（倒塌即停火） */
    bld?: { name: string; tower?: ArrowTower };
    /** 营寨的栅墙、营门、角柱（在 campWalls 里）：规矩同城墙 */
    campFence?: true;
    /** 首次受击时间（battleSec），共用血槽的墙门从同一刻起算。 */
    hitAt?: number;
    /** 城门倒塌动画素材目录名（DESTR，50 帧），破门时播放；播完切 rubbleAsset 残骸常驻 */
    collapseAsset?: string;
    /** 城门倒塌后残骸素材目录名（RUBBLE，1 帧），常驻地面不再阻挡 */
    rubbleAsset?: string;
    /** 倒塌动画已播放秒数（破门时置 0 启动，渲染层按帧推进） */
    collapseT?: number;
}

/**
 * 🔴 [2026-08-29 主人需求] 攻城战守方城墙内侧并列箭塔：可射箭（🔴 [主人需求] 真实穿透伤害，照 DE 箭塔科技；
 * 连弩三连发 + 开火火花），30 秒随建筑一起随机三形态（完整继续射箭 / 破损停火 / 残骸停火，见 applyRandomCollapseForms）。
 */
export interface ArrowTower {
    /** 城墙内侧的塔贴图（BUILDING: 单帧，撞色兵；world 层、不阻挡） */
    sprite: DecorSprite;
    x: number;
    y: number;
    /** 开火冷却（秒），<=0 才射箭 */
    cd: number;
    /** 射程（px），按塔档：瞭望 320 / 警戒 360 / 高级 400 */
    range: number;
    /** 开火间隔（秒），按塔档 */
    reload: number;
    /** 🔴 [主人需求] 射箭攻击力（照 DE 箭塔科技：瞭望 5 / 警戒 6 / 高级 7；城堡 11） */
    atk: number;
    /** 倒塌后残骸素材目录名（BUILDINGANIM:..._RUBBLE） */
    rubbleAsset: string | null;
    /** 🔴 30 秒随机切成残骸后置位：不再开火（完整/破损保持 false 继续射） */
    down: boolean;
}

/** 驻了弓手的守城房屋（🔴 2026-10-15 起与箭塔同款连弩三连发，攻/射程/装填与城墙箭塔同档） */
export interface CityBuildingEntry {
    sprite: DecorSprite;
    name: string;
    /** 所属阵营（0 = 左方/攻方要塞，1 = 右方/守方城池；缺省按 1 兼容攻城战） */
    f?: 0 | 1;
    cd?: number;
    range?: number;
    reload?: number;
    atk?: number;
}

/** [军事科技] 供战斗面板渲染徽记用的精简结构（id 用于分组比对，name 用于显示） */
export interface TechBrief { id: string; name: string; }

export interface WarSpawn {
    f: 0 | 1;
    key: string;
    x: number;
    y: number;
    pool: number;
    /** 本口累计已出生精灵数（旗手判定：每满 FLAG_EVERY 出一面旗，按口平均分布，跨批不重置） */
    spawned: number;
    /** 本口列阵方阵已发出的槽位数（开局 + 补兵每批都排方阵；每批重置，见 MARCH_*） */
    slotN: number;
    /** 本口兵种的人口占用（1 精灵 = pop × SPRITE_TROOPS 兵；见 popCostOf） */
    pop: number;
    /** [2026-09-05 玩家] 出兵口序号（= 编队 id，玩家指挥按它认队） */
    lane: number;
    /** [2026-09-05 玩家] 所在排：0 前 / 1 中 / 2 后；-1 = 方阵的主将队（前排之前） */
    row: number;
    /** 开阵时在两翼（中排整排是骑兵或弓骑，见 fieldFormationPlan） */
    wing?: boolean;
    /** 🔴 [2026-10-14 主人令「第一波直接在城外列阵出生」] 攻城战守方：本口在阵里的前后/左右偏移（相对城外阵基点，见 defOutsideBase） */
    outFwd?: number;
    outSide?: number;
    /** 攻城战守方在城里守的那一批：这个口在城中哪一处列阵（世界坐标，见 planCityPosts）；half＝阵深的一半 */
    cityPost?: { x: number; y: number; half: number };
    /** [2026-09-05 玩家] 玩家自带精锐编队 */
    playerElite?: boolean;
    /** 🔴 [2026-09-23] 第 10 口主将队（row -1，前排正中再往前） */
    commander?: boolean;
    /** 晋级赛主将队是哪位武将的（武将 id）；出来的兵都带着它，见 WarMan.leads */
    leads?: string;
    /** 同一批有几支主将队时，本口横挪、后撤多少（px），见 Scene13WarLayer.abreast */
    shift?: { side: number; back: number };
    /** 本口的兵算哪支军团的战绩，见 LegionTally */
    tally?: number;
    /** 🔴 [2026-12-21 主人令「第二批…第五批的出兵点，能顺时针倾斜角度吗」] 晋级赛后几批绕战场中心顺时针转过的本口基座与前进/横向轴；没有＝本方 spawnBases/advanceVec/sideVec（见 tournamentWaveTurn） */
    turn?: { base: { x: number; y: number }; fwd: { x: number; y: number }; side: { x: number; y: number } };
    /** 攻城战攻方：营寨左右两边各一处阵位（见 Scene13WarLayer.useSite）；野战双方：中路、两翼共三处（见 useFieldLane）。每批换一处；x、y、turn 是当前用的那处 */
    sites?: { x: number; y: number; turn: NonNullable<WarSpawn['turn']> }[];
    /** 🔴 [2026-12-21 主人令「第五批出现在城中心…使用警戒模式」] 晋级赛第五批：在自家要塞城中心出兵，兵挂 guardPost.sentry（见 tournamentSentrySpot）  */
    sentry?: boolean;
    /** 排着队还没上阵的观众兵：不是真出兵口，只为把这些人算进本方兵力（见 Scene13WarLayer.countViewerLine） */
    viewers?: boolean;
}

/** 观众的援兵从哪里来（ViewerLive 接上），晋级赛和乱斗同一套 */
export interface ViewerTroopSource {
    /** f 方还没上阵的有几队 */
    waiting(f: 0 | 1): number;
    /** 按报名先后领走最多 max 队，领走就算上阵 */
    take(f: 0 | 1, max: number): ViewerTroop[];
}
/** 观众花一个兵符出的一队兵 */
export interface ViewerTroop {
    uid: string;
    viewer: string;
    side: 0 | 1;
    /** 已上阵（没上阵的不算输） */
    deployed: boolean;
    kills: number;
}
export interface WarMan {
    f: 0 | 1;
    key: string;
    /** [2026-09-05 玩家] 所属出兵口（WarSpawn.lane）；-1 = 攻城武器
     *  🔴 [2026-10-03 主人令「玩家的兵模是什么就和那一队锚定」] 玩家本人不再是 -1，见 setupPlayerUnits */
    lane: number;
    /** 分队号：同队后来的一批自成一队，走到老兵跟前才并进去；取用一律走 squadOf，见 Scene13Squads */
    sq?: number;
    /** [2026-09-05 玩家] 玩家本人（乱入者）：不计兵力、不留尸（落马后回本方边缘重整）、按键/点击可操控 */
    hero?: boolean;
    /** 观众出的兵：属于哪一队（记斩敌、画名牌用） */
    vt?: ViewerTroop;
    /** 晋级赛主将队的兵：跟的是哪位武将。这位武将的主将队全部战死才换将，见 Scene13WarLayer.tickTournamentCommand */
    leads?: string;
    /** 斩获折损算哪支军团的，倒戈也不变；观众的兵、攻城器械没有，见 LegionTally */
    tally?: number;
    /** 出生递增序号（终身不变）：渲染 z-order 排序的稳定 tiebreaker，防拥挤时 y 抖动导致重叠兵谁在上谁在下狂闪 */
    zid: number;
    x: number;
    y: number;
    tx: number;
    ty: number;
    hp: number;
    dir: number;
    ph: number;
    st: 0 | 1 | 2;
    foe: WarMan | WarBuilding | null;
    /** 帧开始时预登记的目标；轮到本人更新时先释放，再登记最终选择。 */
    reservedFoe?: WarMan | WarBuilding | null;
    /** 行进寻敌（aimAtRaw ①）上一次盯上的敌兵；还在视野内就继续追他，不左右换人 */
    aimFoe?: WarMan | null;
    rangeWait?: number;
    /** 【被攻击反击】最近一次攻击我的人（WarMan）。被攻击的兵下次索敌时优先锁定它，无视围殴封顶 SPREAD_CAP */
    hurtBy?: WarMan | null;
    hurtAt?: number;
    /** 砸门墙时被他从视野外射中、正要去打的敌兵：追他不受自己视野限制，见 Scene13WarLayer.shooterToAnswer */
    answer?: WarMan | null;
    /** 【骑射】最近一次用近战兵器砍到我的人；单独记，不被同时射中我的弓手盖掉（hurtBy 会） */
    cutBy?: WarMan | null;
    cutAt?: number;
    next: number;
    fightT: number;
    aimT: number;
    /**
     * 🔴 [2026-10-03] 本兵「无目标」已持续秒数：有目标当帧清零、无目标每帧累加（在 step 的索敌结算之后）。
     * 只服务归队门槛（见 LANE_REGROUP_SEC）；与 fightT（够得着的缠斗计时）是两件事，别混用。
     */
    noFoeSec?: number;
    /** 重新整队：本兵在阵里的位子（dep＝离前沿多远，lat＝离中线多远），held＝走不到位子就地站着，near＝只差几步、横着跨过去不转脸；见 Scene13Regroup */
    rg?: { g: Regroup; dep: number; lat: number; held?: boolean; near?: boolean };
    /** 出场渐显剩余时间（秒） */
    fadeT: number;
    /** 出场渐显总时长（秒，出生时定死）：render 算 alpha 的分母，勿与 FADE_IN 硬编码混用 */
    fadeMax: number;
    /** 攻击动作交替标志：有冲锋组的兵种（象兵/弓骑）每轮出手翻转，两套攻击动作轮播 */
    atkFlip: boolean;
    /** 推挤力的平滑量（见 SEP_SMOOTH，逐帧向当前推力靠拢，防方向突变导致原地哆嗦） */
    sepX: number;
    sepY: number;
    /** [性能 2026-11-23] 占地半径与「大体型」标志（radiusOf / popCostOf 的结果），每帧 rebuild 时随网格一起写入，推挤与绕行的邻居循环直接读 */
    sepR?: number;
    sepLarge?: boolean;
    /** 推挤余量（交战时用：骑兵、象兵、车兵 SEP_PAD_CAVALRY，其余 SEP_PAD_FOOT）；每帧 rebuild 时算 */
    sepPad?: number;
    /** 前方刚检测到己方阻挡后的绕行迟滞；防止直走/侧滑逐帧切换。 */
    avoidT?: number;
    /** 远程兵挤不进去时的绕行：当前偏角（0＝没在绕，正负＝哪一边）、下次重算时刻、从何时绕起，见 Scene13WarLayer.rangedArcDir */
    arc?: { off: number; next: number; from: number };
    /** 第二、三排近战骑兵绕过两军第一排去打对方后排：从何时绕起、何时绕完，见 Scene13CavalryFlank */
    flk?: FlankRun;
    /** 败战计的弓箭手正在齐射：何时开始、朝哪边，见 Scene13Volley */
    volley?: VolleyRun;
    /** 野战涉水绕行：相对目标方向的偏转角（弧度）与下次重算倒计时（秒），见 Scene13WarLayer.wadeDir */
    wadeAng?: number;
    wadeT?: number;
    /** 朝向切换冷却（秒）：改变一次朝向后锁定一段时间，禁止高频改变朝向造成贴图闪动 */
    dirCd?: number;
    /** 待确认的新朝向与持续时间（秒）：过滤贴墙反弹、流场跨格、队友推挤造成的 1~4 帧瞬时方向跳变 */
    pendingDir?: number;
    pendingDirT?: number;
    /** 待命站姿迟滞标记：防贴墙或队友挤压时 stepMax 在 0.5px 临界值附近逐帧切换 idle/move 贴图 */
    idlePose?: boolean;
    /** 渲染排序 y 迟滞缓存：防贴墙或与队友挨靠微颤时图层前后遮挡逐帧互闪 */
    sortY?: number;
    /** 【混】乱阵：士兵处于混乱状态时的当前乱走方向角（弧度）与下次换向倒计时（秒） */
    panicAng?: number;
    panicTurnT?: number;
    /** 玩家按官职局部释放【混】时的单兵混乱剩余秒数（武将全军【混】仍走阵营级 skillPanicTimer） */
    playerPanicTimer?: number;
    /** 法术单位单体施法引起的轻量混乱标记（吃较低的易伤倍率，避免与全军混战计混用） */
    casterPanic?: boolean;
    /** 英雄法师施法挂上的招降阵营：混乱无血时不死，转为该阵营并满血 */
    casterConvertF?: 0 | 1;
    /** 放倒时是否倒戈，首次放倒时掷定 */
    casterTurns?: boolean;
    /** 【胜】固己防：10秒真实涨血后的生命上限（用于真实涨血封顶与头顶血槽分母） */
    skillMaxHp?: number;
    /** 【胜】固己防：10秒内每秒真实增加的生命值 */
    skillHealPerSec?: number;
    /** 【并】倒戈后无敌剩余秒数（3秒内免疫一切伤害） */
    defectInvulnTimer?: number;
    /** 最近一次碰撞阻挡本单位的装饰物精灵 */
    lastObsSprite?: DecorSprite | null;
    /** 最近一次被装饰物碰撞阻挡的时刻（battleSec）；与 blockedAt（只记敌方城墙）分开计 */
    lastObsAt?: number;
    /** 出生时所在的 y */
    y0: number;
    /** 🔴 [2026-10-15 主人令] 攻城战城里那一批守军的原地驻守点：只原地打射程内的敌人。
     *  sentry＝晋级赛第五批警戒岗：视野内有敌就上前打，打完回岗；本方总兵力超过敌方即全军出击（见 releaseTournamentSentries） */
    guardPost?: { x: number; y: number; sentry?: true };
    /** 攻城战：在城外列阵出生的守军（野战阵位拴绳用，见 leashHome） */
    outside1?: boolean;
    /** 攻城战：出生时本队的阵位。出兵口每批换地方，先出来的兵仍按自己出生的那处算左右、归位 */
    post?: { f: 0 | 1; lane: number; x: number; y: number; side: { x: number; y: number }; turn?: WarSpawn['turn'] };
    /** 🔴 [2026-10-20 主人令「城门选择加防抖」] 守方进出城时上次选定的城门：新门总路程须明显更短（见 gateExit）才换 */
    exitGate?: WarBuilding | null;
    /** 🔴 [2026-10-20 主人令「守军破墙后仍绕城门」] 守方出城上次是否走的缺口（gateExit 防两条路来回换） */
    exitViaGap?: boolean;
    /** 上一帧位置（算真实位移用，见 stuckT） */
    prevX: number;
    prevY: number;
    /** 🔴 [2026-10-13] 本帧真实位移的 max(|Δx|,|Δy|)（step 末尾结算；渲染层判「本帧真的没动」用）。
     *  不能在渲染层拿 prevX 比：step 末尾已把 prevX 写成当前位置，那样比出来恒为 0。 */
    stepMax?: number;
    /** 🔴 [2026-10-21 主人令「朝向统一按 DE 修」] 本帧是否在走路（行进分支置 true，step 末尾按实际位移定朝向后清零） */
    walked?: boolean;
    /** 平滑后的实际位移向量（DE MovingObject：新 0.2 + 旧 0.8 指数平滑），朝向由它决定 */
    mvX?: number;
    mvY?: number;
    /**
     * 净位移锚点 + 计时（见 NET_STUCK_WINDOW）。
     * 单帧位移只能识别「被堵得完全不动」；被推挤来回震荡时**每帧位移并不小**（推开又被推回），
     * 净位移却≈0 —— 那种情况下旧判定一直清零 stuckT，于是一直播移动帧配来回跳的坐标，
     * 看着就是原地抽搐（主人 2026-08-26 实锤：战车、大象最明显，它们占地半径最大、推力最强）。
     */
    anchorX: number;
    anchorY: number;
    netT: number;
    /**
     * 「想走但走不动」已持续多久（秒）。
     * 走路动画只在**真的位移**时播：被前面的人堵住时位移≈0，再播移动帧就是原地迈腿（主人 2026-08-17 提）。
     * 用累计时间而不是单帧判定，避免在走/停边界上每帧切动画（那又是一种抖）。
     */
    stuckT: number;
    /**
     * 落点散开偏移（出生时定死，终身不变；见 AIM_JITTER）。
     * 只加在「全军共用的那个坐标」上（敌口/敌军重心），不加在「最近的那个敌兵」上。
     */
    jx: number;
    jy: number;
    /** 本轮是否已放箭（远程）：动画播到放箭相位才射，避免箭和拉弓动作脱节 */
    shot?: boolean;
    /** 本轮是否已出刀/出枪（近战）：动画播到命中相位才触发刀光与火花 */
    slashed?: boolean;
    /** 火矛手充能冷却（秒）：进战先喷一轮火枪弹，30 秒充能（DE 充能攻击） */
    chargeCd?: number;
    /** 是否旗手（出生时按 FLAG_EVERY 定）：头顶画一面势力旗；队里最后一面旗的旗手战死，由同队的人接旗（见 Scene13SquadFlag） */
    flag: boolean;
    /** 主将队的将旗在他手里：画成竖幡，每支主将队只有一面；他战死由同队接过去（见 Scene13SquadFlag） */
    std?: boolean;
    /**
     * 旗帜飘动的相位偏移（毫秒，出生时掷定不再变）。
     * 🔴 没有它十几面旗会**整齐划一地一起抖**：drawFlag 的帧索引是 floor(tick/150)%4，
     *    全场共用一个 tick。大地图一屏没几面旗所以从没暴露，13 里一方十几面就假得明显。
     *    ⚠️ 不能拿 m.ph 当偏移——那个每秒涨 8，会让旗越飘越快且随战斗状态变速。
     */
    fo: number;
    /**
     * 列阵推进（见 MARCH_REL）：本兵是否还在开局的列阵行军阶段。
     * true 期间移动只跟自己的槽位，够不着敌人**不追**；索敌与出手照旧（远程在队形里放箭）。
     */
    march: boolean;
    /** 全军已散开、步兵还列着阵：本兵在哪支队、哪个位子（见 Scene13CloseOrder；此时 march 仍为 true） */
    co?: { g: import('./Scene13CloseOrder').CloseOrder; dep: number; lat: number };
    /**
     * 【骑射·边走边射】（2026-11-23，只有带 kite 的弓骑用）当前是否处于「拨马后撤」状态，带迟滞：
     * 近战追兵逼进 kite 距离置位，拉开到 kite + RIDE_SHOT_GAP 或退无可退时清掉。跑的同时照常放箭。
     */
    kiting?: boolean;
    /** 【骑射】这一帧是否真的在边跑边射（每帧开头清零，骑射分支挪了窝才置位）；渲染层据此播跑动帧 */
    rideShot?: boolean;
    /** 【骑射】跑动帧的相位（每秒 +8，与走路同节奏）。攻击计时 ph 每轮出手归零，不能拿来推马腿 */
    ridePh?: number;
    /** 【骑射】马力用掉多少（px）：边跑边射累加，站着缓回来；满 RIDE_SHOT_RUN_MAX 就歇马 */
    rideRun?: number;
    /** 骑射：马力用完，站着缓到一半才再跑 */
    rideSpent?: boolean;
    /** 骑射：正冲着自己来的最近的近战敌兵，rideLook 是下次重找的时刻 */
    chaser?: WarMan | null;
    rideLook?: number;
    /** 【骑射】跑不动（撞墙、被挤住）后原地站射的剩余秒数，到零再试着跑 */
    rideHoldT?: number;
    /** 🔴 [2026-08-23 主人定] 攻城武器（士兵在城门前变出，见 convertSiegeEngines）：
     *  不受「双方按兵不动」限制（见 holdSiege）；普通编制里的火箭车/投石车不算（无此标记）。 */
    siegeW?: boolean;
    /** 🔴 [2026-10-12 主人令「只有城墙挡路时才打城墙」] 最近一次把本兵挡住的城墙段与时刻（battleSec） */
    blockedBy?: WarBuilding | null;
    blockedAt?: number;
    /** 🔴 [2026-12-21 主人「出现士兵卡墙……设定个时间，还卡就自动穿墙」] 最近一次被自家墙或房屋挡住的时刻，所有战斗同一条（battleSec） */
    ownWallAt?: number;
    /** 要走路却被自家墙挡着的累计秒数，满 OWN_WALL_PASS_SEC 即开始穿自家墙 */
    ownWallStuckT?: number;
    /** 穿自家墙剩余秒数（人还在墙件里会续上） */
    wallGhostT?: number;
    /** 列阵槽位所属出兵口（阵型锚点；非列阵兵为 null） */
    port: WarSpawn | null;
    /** 列阵槽位：dep = 沿推进方向的纵深（0 = 最前排，越大越靠后）；sy = 横向偏移 */
    dep: number;
    slotY: number;
    /** 人口占用（1 精灵 = pop × SPRITE_TROOPS 兵；出生时从所属出兵口继承，见 popCostOf） */
    pop: number;
    /**
     * 【索敌分流】本帧有多少人把**我**当成目标（m.foe 指向我）—— 含正在赶路的，
     * 与 atkers（只数够得着并出手的）不同。search 用它判「这人已经被够多人盯上了，换一个」。
     * 每帧开始从零登记；保留旧目标或 search 选中新目标时立即占位，帧末再按实际锁定关系核对。
     */
    claims: number;
    claimsNext: number;
    atkers: number;
    /** 本帧累计的攻击者数，帧末结转给 atkers */
    atkNext: number;
    lock: number;
    atkSt: number;
    /** DE accuracy（准确率）：本轮攻击是否命中（lock 到期时 roll）；undefined = 近战/未判定，视为命中 */
    accHit?: boolean;
    /** 胡斯战车 5 发次级弹各自的 DE 75% 命中判定。 */
    hussiteSecondaryHits?: boolean[];
    /** 忍者还没露面：敌方看不见、不会锁定他；第一次出手即现身（改为 false），此后不再隐去 */
    unseen?: boolean;
}
/** 🔴 [2026-12-25 主人令] 忍者「能够穿过所有城墙，建筑，栅栏。敌方看不到忍者，除非忍者先攻击，攻击后现身」 */
export const isNinja = (key: string | undefined): boolean => key === 'ninja';
/**
 * [性能 2026-11-23] 士兵对象统一结构：按 WarMan 的字段顺序一次列全（可选字段为 undefined）。
 * 实测场上两千多个兵原有 50 种字段结构（5 处创建点字段顺序不同，可选字段又在不同时机加上），
 * 浏览器引擎读字段时只能走通用慢路径；统一后全体同一结构，读写都走快路径。只影响速度，不改任何值。
 * 🔴 新增 WarMan 字段时这里会编译报错提醒（Record<keyof WarMan, true> 必须列全），照样补上即可。
 * 🔴 不得含 sprite 字段：全文件用 `'sprite' in x` 区分建筑与兵。
 */
export function shapeMan(s: WarMan): WarMan {
    return {
        f: s.f,
        key: s.key,
        lane: s.lane,
        sq: s.sq,
        hero: s.hero,
        vt: s.vt,
        leads: s.leads,
        tally: s.tally,
        zid: s.zid,
        x: s.x,
        y: s.y,
        tx: s.tx,
        ty: s.ty,
        hp: s.hp,
        dir: s.dir,
        ph: s.ph,
        st: s.st,
        foe: s.foe,
        reservedFoe: s.reservedFoe,
        aimFoe: s.aimFoe,
        rangeWait: s.rangeWait,
        hurtBy: s.hurtBy,
        hurtAt: s.hurtAt,
        answer: s.answer,
        cutBy: s.cutBy,
        cutAt: s.cutAt,
        next: s.next,
        fightT: s.fightT,
        aimT: s.aimT,
        noFoeSec: s.noFoeSec,
        rg: s.rg,
        fadeT: s.fadeT,
        fadeMax: s.fadeMax,
        atkFlip: s.atkFlip,
        sepX: s.sepX,
        sepY: s.sepY,
        sepR: s.sepR,
        sepLarge: s.sepLarge,
        sepPad: s.sepPad,
        avoidT: s.avoidT,
        arc: s.arc,
        flk: s.flk,
        volley: s.volley,
        wadeAng: s.wadeAng,
        wadeT: s.wadeT,
        dirCd: s.dirCd,
        pendingDir: s.pendingDir,
        pendingDirT: s.pendingDirT,
        idlePose: s.idlePose,
        sortY: s.sortY,
        panicAng: s.panicAng,
        panicTurnT: s.panicTurnT,
        playerPanicTimer: s.playerPanicTimer,
        casterPanic: s.casterPanic,
        casterConvertF: s.casterConvertF,
        casterTurns: s.casterTurns,
        skillMaxHp: s.skillMaxHp,
        skillHealPerSec: s.skillHealPerSec,
        defectInvulnTimer: s.defectInvulnTimer,
        lastObsSprite: s.lastObsSprite,
        lastObsAt: s.lastObsAt,
        y0: s.y0,
        guardPost: s.guardPost,
        outside1: s.outside1,
        post: s.post,
        exitGate: s.exitGate,
        exitViaGap: s.exitViaGap,
        prevX: s.prevX,
        prevY: s.prevY,
        stepMax: s.stepMax,
        walked: s.walked,
        mvX: s.mvX,
        mvY: s.mvY,
        anchorX: s.anchorX,
        anchorY: s.anchorY,
        netT: s.netT,
        stuckT: s.stuckT,
        jx: s.jx,
        jy: s.jy,
        shot: s.shot,
        slashed: s.slashed,
        chargeCd: s.chargeCd,
        flag: s.flag,
        std: s.std,
        fo: s.fo,
        march: s.march,
        co: s.co,
        kiting: s.kiting,
        rideShot: s.rideShot,
        ridePh: s.ridePh,
        rideRun: s.rideRun,
        rideSpent: s.rideSpent,
        chaser: s.chaser,
        rideLook: s.rideLook,
        rideHoldT: s.rideHoldT,
        siegeW: s.siegeW,
        blockedBy: s.blockedBy,
        blockedAt: s.blockedAt,
        ownWallAt: s.ownWallAt,
        ownWallStuckT: s.ownWallStuckT,
        wallGhostT: s.wallGhostT,
        port: s.port,
        dep: s.dep,
        slotY: s.slotY,
        pop: s.pop,
        claims: s.claims,
        claimsNext: s.claimsNext,
        atkers: s.atkers,
        atkNext: s.atkNext,
        lock: s.lock,
        atkSt: s.atkSt,
        accHit: s.accHit,
        hussiteSecondaryHits: s.hussiteSecondaryHits,
        unseen: s.unseen ?? isNinja(s.key),
    };
}
/** 编译期校验：上面的字段必须与 WarMan 完全一致（多了少了都报错） */
const _SHAPE_MAN_FIELDS: Record<keyof WarMan, true> = {
    f: true, key: true, lane: true, sq: true, hero: true, vt: true, leads: true, tally: true, zid: true, x: true, y: true, tx: true, ty: true, hp: true, dir: true, ph: true, st: true, foe: true, reservedFoe: true, aimFoe: true, rangeWait: true, hurtBy: true, hurtAt: true, answer: true, cutBy: true, cutAt: true, next: true, fightT: true, aimT: true, noFoeSec: true, rg: true, fadeT: true, fadeMax: true, atkFlip: true, sepX: true, sepY: true, sepR: true, sepLarge: true, sepPad: true, avoidT: true, arc: true, flk: true, volley: true, wadeAng: true, wadeT: true, dirCd: true, pendingDir: true, pendingDirT: true, idlePose: true, sortY: true, panicAng: true, panicTurnT: true, playerPanicTimer: true, casterPanic: true, casterConvertF: true, casterTurns: true, skillMaxHp: true, skillHealPerSec: true, defectInvulnTimer: true, lastObsSprite: true, lastObsAt: true, y0: true, guardPost: true, outside1: true, post: true, exitGate: true, exitViaGap: true, prevX: true, prevY: true, stepMax: true, walked: true, mvX: true, mvY: true, anchorX: true, anchorY: true, netT: true, stuckT: true, jx: true, jy: true, shot: true, slashed: true, chargeCd: true, flag: true, std: true, fo: true, march: true, co: true, kiting: true, rideShot: true, ridePh: true, rideRun: true, rideSpent: true, chaser: true, rideLook: true, rideHoldT: true, siegeW: true, blockedBy: true, blockedAt: true, ownWallAt: true, ownWallStuckT: true, wallGhostT: true, port: true, dep: true, slotY: true, pop: true, claims: true, claimsNext: true, atkers: true, atkNext: true, lock: true, atkSt: true, accHit: true, hussiteSecondaryHits: true, unseen: true
};
void _SHAPE_MAN_FIELDS;

/** 箭矢：远程每出一次手射一支（纯画面，伤害仍按秒结算，不改平衡） */
export interface WarArrow {
    x: number;
    y: number;
    /** 单位方向向量 */
    dx: number;
    dy: number;
    /** 起点到目标的距离（飞完就消失） */
    len: number;
    t: number;
    dur: number;
    f: 0 | 1;
    /** 抛射物素材 key（PROJ_ARROW / PROJ_SPEAR / ...），决定画哪支箭 */
    proj: string;
    /** 连发发射延迟（秒）：t < delay 尚未射出（诸葛弩 3/5 支依次射）。 */
    delay?: number;
    /** 箭塔直射：发射时锁定两端高度，空中不再贴地形修正。 */
    towerFlight?: { startLift: number; endLift: number };
}

/** DE 抛射物素材缓存：一张横排 fly_0.png + _meta.json 的帧框/hotspot。 */
export interface ProjAsset {
    img: HTMLImageElement | null;
    /** 帧数 */
    n: number;
    /** 每帧宽/高 */
    fw: number;
    fh: number;
    /** hotspot（旋转中心）相对帧左上角 */
    hx: number;
    hy: number;
}

/** 倒下的军旗：旗手战死后原地转倒 + 淡出（t 走到 FLAG_FALL 即移除） */
export interface WarFallenFlag {
    x: number;
    y: number;
    f: 0 | 1;
    t: number;
    /** 沿用旗手的飘动相位，倒下瞬间不跳帧 */
    fo: number;
    /** 倒下的是将旗（主将队全队战死） */
    std?: boolean;
}

/**
 * 场景云（飘动装饰，不参与任何战斗逻辑）。
 * 🔴 云盖在**最上层**（士兵、旗帜、箭矢之上）半透明飘过——俯视视角下云本来就在人上面。
 */
export interface SceneCloud {
    x: number;
    y: number;
    /** 水平漂移速度（px/秒，可正可负） */
    vx: number;
    alpha: number;
    scale: number;
    /** 水平镜像（随机翻转，丰富形态） */
    flip: boolean;
    img: HTMLImageElement | null;
}

/** 自然装饰 sheet 元数据（与 PROJ_* 同格式，静态装饰无 8 方向） */
export interface NatureMeta {
    frames: number;
    box_w: number;
    box_h: number;
    anchor_x: number;
    anchor_y: number;
    /** 🔴 2026-10-31 DE 原生帧数（动物支持降采样：尼斯湖水怪 180→45）。有它才能按 DE 原速播放 */
    src_frames?: number;
    /** 多行网格素材列数（如 BOX_TURTLES 30×6）；单行横条不填 */
    cols?: number;
}
export interface NatureAsset {
    img: HTMLImageElement | null;
    meta: NatureMeta | null;
}
/** 装饰层精灵（树/灌木/岩石/山体等静态装饰，画在尸体层之下，永不遮士兵） */
export interface DecorSprite {
    asset: string;      // SUCAI_NATURE/<asset> 目录名
    /** 随机种子：实际帧 = frame % meta.frames（meta 异步加载后稳定不变） */
    frame: number;
    x: number;
    y: number;          // 树基/岩心位置（屏幕坐标）
    flip: boolean;
    /** ground 烙入地面；world 与士兵按脚点 y 共同排序 */
    layer: 'ground' | 'world';
    /** 同一脚点的稳定次序 */
    z: number;
    /** 绘制缩放（1 = 原尺寸）。未设置走原尺寸路径，锚点随之等比缩放。 */
    scale?: number;
    /** 野战营帐的玩家色归属。 */
    campTentSide?: 0 | 1;
    /** 野战营旗的所属阵营。 */
    campFlagSide?: 0 | 1;
    /** 门塔或角墩顶部距地面的高度。 */
    campFlagHeight?: number;
    /** 城池旗插在哪段墙 / 哪座门上：那段塌了旗就不画。 */
    flagHost?: DecorSprite;
    /** 营寨轮廓的角点，供营地底图定位。 */
    campCorner?: true;
    /** DE DAT 对象碰撞半径（地图格）；未设置即不阻挡 */
    obstruction?: { x: number; y: number };
    /** 树连续阻挡若干秒后仅关闭碰撞；精灵图仍参与绘制。 */
    obstructionReleaseAfterSec?: number;
    obstructionContactSec: number;
    obstructionTouched: boolean;
    obstructionDisabled: boolean;
    /** 已销毁装饰（城门倒塌动画播完且无残骸兜底）→ 不再绘制、不再阻挡 */
    destroyed?: boolean;
    /** 地面高程抬升预计算值（静态物件避免逐帧双线性插值） */
    lift?: number;
    /** 空间密度哈希（远景 LOD 快速抽稀） */
    densityHash?: number;
    /** 奇观、城堡等特殊建筑：任何随机破损、倒塌与残骸入口都不得处理。 */
    indestructible?: boolean;
    /** 城里的大型箭塔：图放大、占两格见方，射程、箭数、血量另算 */
    greatTower?: boolean;
    /**
     * 倒塌动画状态（城门/城墙破墙时置入）：破墙后本 sprite 不立即 destroyed，
     * 而是切到倒塌动画素材（asset 已指向 collapseAsset），按 t 推进帧，
     * 播完（t ≥ dur）→ 切 rubble 残骸常驻 / 城墙留 D75 残垣。
     * 未设置 = 正常静态装饰。
     */
    collapse?: { t: number; dur: number; rubbleAsset: string | null };
}

/**
 * 战术野生动物与家畜（2026-10-13 按 DE 数据重写）。
 * 分类 / 速度 / 视野 / 血量 / 攻击 / 素材动作 —— 全部照 DE 本体，见下表 ANIMAL_DE。
 */
export type AnimalKind = 'prey' | 'danger' | 'predator' | 'livestock' | 'bird';
export type AnimalAction = 'idle' | 'walk' | 'run' | 'attack' | 'hover' | 'fly';

export interface TacticalAnimal {
    sprite: DecorSprite;
    species: string;
    kind: AnimalKind;
    action: AnimalAction;
    dir: number;
    /** 出生点：DE 的胆小猎物不被追就回自己的窝（不是就地停住） */
    homeX: number;
    homeY: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    /** 受惊 / 被追赶的剩余秒数 */
    fleeTimer: number;
    /** 🔴 [2026-10-13 主人令「只冒着一个方向跑」] 本次逃跑**锁定的朝向**（单位向量，首次受惊时定死，逃跑期间绝不重算） */
    fleeDX: number;
    fleeDY: number;
    /** 闲逛：下一次换方向的倒计时（飞鸟：盘旋/巡航的剩余秒数） */
    idleTimer: number;
    wanderX: number;
    wanderY: number;
    animPhase: number;
    hp: number;
    /** 下次咬人时刻（DE 装填 2 秒） */
    atkNext: number;
    flyX: number;
    flyY: number;
    hovering: boolean;
    /**
     * 🔴 [2026-10-31 主人令「战术模式中的鸟不成群，请和战略地图动物成群保持一致」]
     * 鸟群编号（与战略动物层同一概念）：同群由第一只当头鸟带飞 —— 目标同向平移、振翅/滑翔同步。
     * undefined / 单群只有一只 = 独飞，行为与原来一致。
     */
    flockId?: number;
    /** 群员相对头鸟的队形偏移（px，「人」字，头鸟身后左右交替张开） */
    flockDX?: number;
    flockDY?: number;
    /** 水生动物（尼斯湖水怪）：只在天然水域活动，不上岸、不进护城河 */
    aquatic?: boolean;
}

export interface AnimalDe {
    kind: AnimalKind;
    walk: number;
    run: number;
    los: number;
    hp: number;
    atk: number;
    reload: number;
    acts: readonly AnimalAction[];
}

/** 刀光剑影：近战攻击挥砍半月弧光 / 长枪突刺锐芒 */
export interface WarSlash {
    x: number;
    y: number;
    angle: number;
    kind: 'slash' | 'thrust';
    t: number;
    dur: number;
    radius: number;
    color: string;
    flip: boolean;
}

/** 兵刃碰撞火花：两军近战交锋时在交界处产生的金属飞溅火星线 */
export interface WarSpark {
    x: number;
    y: number;
    vx: number;
    vy: number;
    t: number;
    dur: number;
    color: string;
    size: number;
}

/** 火枪/宋火铳开火后的枪口硝烟残留：独立于弹丸生命周期，顺风（从左向右）缓慢飘散淡出 */
export interface WarGunSmoke {
    x: number;
    y: number;
    vx: number;
    vy: number;
    r0: number;
    r1: number;
    t: number;
    dur: number;
    alpha: number;
}

/** 一次性 DE 攻击特效实例（2026-08-19 替换手绘火花粒子，独立生命周期不挂兵相位）。 */
export interface WarFx {
    type: string;   // FX_CFG 的 key
    x: number;
    y: number;
    dir: number;    // 8 向（单组特效取 0）
    t: number;      // 已播放时长（秒）
    dur: number;    // 总时长（秒）
    scale: number;  // 缩放
}

/** DE 特效单个方向素材（多向特效各方向 box/anchor 独立，紧致裁边）。 */
export interface FxDir {
    img: HTMLImageElement | null;
    n: number;
    fw: number;
    fh: number;
    hx: number;
    hy: number;
}

/** DE 特效缓存：单组 = 1 个方向，多向（炮口焰）= 8 个方向。 */
export interface FxAsset {
    dirs: FxDir[];
}

export interface WarCorpse {
    x: number;
    y: number;
    f: 0 | 1;
    key: string;
    dir: number;
    t: number;
    /** 未判定为 undefined，漂行时记录河道方向和结束时刻，停下或留在原处为 false。 */
    drift?: { x: number; y: number; stopAge: number } | false;
    /**
     * true = 已交给 CorpseGround（待移除）。corpses 里只剩「确定保留」的尸体，
     * 死亡动画及可能的漂行结束后移交。留不留由 pushCorpse 在死亡时裁定，见 takeCorpseSlot。
     */
    keep?: boolean;
}

/** 溃逃兵（不保留尸体的那部分）：反向移动 + 渐隐，模拟逃跑（主人 2026-08-16） */
export interface WarFleer {
    x: number; y: number;
    f: 0 | 1;
    key: string;
    dir: number;   // 逃跑朝向（背离战场）
    ph: number;    // 跑动动画相位
    t: number;     // 已逃跑时间
    vx: number;    // 逃跑速度向量
    vy: number;    // 逃跑速度向量
}

/** 帧素材缓存：key -> { fh, frames, sets: {move,atk,die,melee}[faction][dir] } */
export interface WarBank {
    /**
     * 这个兵种是否**真的有一套单独的近战动作**。
     * 🔴 只有它为真时，远程兵被贴脸才切近战姿态（st=2，不放弹丸）。
     */
    realMelee: boolean;
    /**
     * 该兵种**没有攻击动画**（攻击帧与待命帧是同一批图）。
     */
    noAttackAnim: boolean;
    /** 帧高（S10DB 所有动作共享同一帧框高度；DE 动态帧框不依赖此值，见 dyn） */
    fh: number;
    /**
     * 是否 DE 素材（走 _meta.json 动态帧框）。
     */
    isDE: boolean;
    /** 各动作的帧数（S10DB=8，AoE2 武士/弓手=30~60；缺失兜底 8） */
    frames: Record<string, number>;
    /** 抠绿 + SpriteTinter 染色后的帧带（[阵营][朝向]） */
    sets: Record<string, CanvasImageSource[][]>;
    /**
     * DE 动态帧框元数据（有此项 = 走 AoE2 DE 的 hotspot 对齐渲染，无此项 = S10DB 正方形帧）。
     */
    dyn?: Record<string, Record<string, { fw: number; fh: number; hx: number; hy: number }>>;
    /**
     * 🔴 [2026-09-09] 各动作在 AoE2 DE 里的真实时长（秒）= dat 的 frame_count × frame_duration
     */
    dur?: Record<string, number>;
}

export interface Scene13WarInit {
    /** 本场营寨围栏的材质。 */
    campFence?: import('../../systems/cityWallShared').StockadeFenceKey;
    /** 攻方文化区 */
    attackerRegion: string;
    /** 守方文化区 */
    defenderRegion: string;
    /** 攻方势力 id（取势力本色染色） */
    attackerFactionId: string | null;
    /** 守方势力 id（取势力本色染色） */
    defenderFactionId: string | null;
    /** 攻方武将 id（武将专属编制判断用，如秦及先秦统一雁行阵） */
    attackerGeneralId?: string | null;
    /** 守方武将 id（同上） */
    defenderGeneralId?: string | null;
    /** 攻方总兵力 */
    attackerTroops: number;
    /** 守方总兵力 */
    defenderTroops: number;
    /** 晋级赛双方逐批接替的领兵武将，依次为攻方、守方。 */
    tournamentLineups?: import('../../quickbattle/Tournament').TournamentBattle['lineups'];
    /** 乱斗：双方逐批上场的武将（攻方、守方）。用当地战场，只有出兵先后照晋级赛 */
    relayLineups?: [readonly LineupGeneral[], readonly LineupGeneral[]];
    /** 收观众的援兵：晋级赛、乱斗的普通陆战 */
    viewerAid?: boolean;
    /** 晋级赛双方队名（文明名），依次为攻方、守方。 */
    tournamentNames?: import('../../quickbattle/Tournament').TournamentBattle['names'];
    /** 晋级赛双方所属文化键，依次为攻方、守方。 */
    tournamentCultures?: import('../../quickbattle/Tournament').TournamentBattle['cultures'];
    /** 晋级赛本届用过的地面类别，与本场地面的回报。 */
    tournamentGrounds?: import('../../quickbattle/Tournament').TournamentBattle['grounds'];
    /** [2026-08-11] 每兵总加成（八环战力比除掉兵力后的部分，作用在伤害上）；缺省 1 = 无加成 */
    attackerBonus?: number;
    /** 🔴 [2026-11-09] 经典战（名将军团 isFirstBattleHero 参战）——只给探针分类统计用 */
    classicBattle?: boolean;
    /** 历史事件胜方阵营（'attacker' | 'defender' | 'draw'）：战术模式中历史失败方不释放武将技，平局与未标注战斗双方照常 */
    historicalWinner?: 'attacker' | 'defender' | 'draw' | null;
    defenderBonus?: number;
    /** 战场中心坐标（由 GameAppCombatHooks 传入；P2 地形 biome 判定用） */
    centerLat?: number;
    centerLng?: number;
    /** 攻方战略地图来向坐标（出兵点八方向计算） */
    attackerFromLat?: number;
    attackerFromLng?: number;
    /** 守方战略地图来向坐标（出兵点八方向计算） */
    defenderFromLat?: number;
    defenderFromLng?: number;
    /** 攻防战守方据点坐标，仅供环境层判定该城是否临水。 */
    defenderCityLat?: number;
    defenderCityLng?: number;
    /** [军事科技] 当前年份 getter（由 GameAppCombatHooks 注入；战斗跨年时刷新科技分表） */
    getYear?: () => number;
    /** [环境生成] 显式种子（测试用）；不传则从经纬度 + 双方势力/武将 id 派生 */
    environmentSeed?: string;
    /** [2026-08-21] 战斗类型：siege=攻城（守方守城，只攻方布出兵口建筑）、field=野战（双方都布）。缺省 'field'。 */
    battleType?: BattleType;
    /** 水军攻城战：战场左侧强制出海（主人 2026-08-24 定） */
    isNaval?: boolean;
    /** [2026-08-22] 攻城战守方城等级（big_city/medium_city/small_city/pass）——决定守城建筑池的时代。 */
    defenderCityType?: CityType | null;
    /** [2026-10-21 主人令「把道路添加一个南北走向的」]
     *  🔴 [2026-12-08 主人令「该改就改」] 要塞、漠北大营有战略陆路时山谷对准道路（passValleyAxisFromRoads），没有路才按 8 朝向随机；关隘的谷道和关城同向（见 passGate）。
     *  关隘山谷凹地朝向：数值＝对准道路的格空间弧度；字母＝8 档朝向（兼容旧 'ew' / 'ns'）。 */
    defenderPassRoadDir?: PassValleyDir | null;
    /** [2026-08-24] 攻城战守方据点 cityId（名城挂世界奇观：守方城中央立奇观地标）。 */
    defenderCityId?: string | null;
    /** [2026-09-12] 剧本战斗标题（`fieldBattleData.title`，如「伊苏斯战役」）；战斗面板大标题直接用它。 */
    title?: string | null;
    /** 历史年份（公元前为负；供顶部玩家面板标题前缀展示） */
    battleYear?: number | null;
    /** 独立预览中的事件季节，实战由游戏时钟提供。 */
    calendarSeason?: CalendarSeason4;
    /** 编年史事件的专用底图按事件 ID 挂载。 */
    battleEventId?: string | null;
    /** 战斗类型标签（野战 / 攻城 / 守城 / 海战），用于在顶部玩家面板与底部六计之间展示 */
    battleKindLabel?: '野战' | '攻城' | '守城' | '海战' | null;
    /** [2026-08-31 主人定] 跟随军团在守方侧（回援守城）→ 攻守两侧左右对调，让跟随军团固定在屏幕左边。 */
    followedOnDefenderSide?: boolean;
    /** [2026-09-19] 攻方精锐番号（如「土默特精骑」） */
    attackerEliteName?: string | null;
    /** [2026-09-19] 守方精锐番号（如「东平镇营」） */
    defenderEliteName?: string | null;
    /** [2026-09-20 主人需求] 关隘城门大山自定义配置 */
    passMountainConfig?: PassMountainConfig;
    /** [2026-10-02 主人定] 战役战斗过程播报（进入战术模式后，等行军播报结束完毕才能播放；只描述战斗过程、不说结果） */
    battleBriefing?: string | null;
    /** 史实战场特殊天气（锁定天气粒子/氛围，不被当地季节气候改写） */
    weatherKind?: import('../../world/environment/weatherCatalog').WeatherKind | null;
    /** 编年史常规无特殊天气战：强制晴朗，不随机刷出风暴雨雪 */
    forceClearWeather?: boolean;
    /** 史实夜战：开启夜晚滤镜（与特殊天气叠加时自动防过暗） */
    isNightBattle?: boolean;
    /** DE 剧情地图 ID（如 cam1_1 等 236 张战役地图），传入时启用方式二：加载 DE 原始地形与关隘城墙/城门/箭塔/城堡/建筑 */
    deCampaignMapId?: string | null;
}

/** 关隘山谷顺谷轴：有战略陆路时是对准道路的格空间弧度角（见 passValleyAxisFromRoads），没有路才用 8 档字母朝向。 */
export type PassValleyDir = 'e' | 'se' | 's' | 'sw' | 'w' | 'nw' | 'n' | 'ne' | 'ew' | 'ns' | number;

export const PASS_VALLEY_DIRS_8: readonly ('e' | 'se' | 's' | 'sw' | 'w' | 'nw' | 'n' | 'ne')[] = [
    'e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne',
];

/** 将险要峡谷凹地朝向转换为格空间顺谷主轴弧度角 θ（字母朝向每隔 45° 一档；数值朝向原样返回） */
export function passValleyDirAngle(dir?: PassValleyDir | null): number {
    if (typeof dir === 'number') return dir;
    switch (dir) {
        case 'se': return Math.PI * 0.25;
        case 's':
        case 'ns': return Math.PI * 0.50;
        case 'sw': return Math.PI * 0.75;
        case 'w': return Math.PI;
        case 'nw': return Math.PI * 1.25;
        case 'n': return Math.PI * 1.50;
        case 'ne': return Math.PI * 1.75;
        case 'e':
        case 'ew':
        default: return 0;
    }
}

export interface PassMountainConfig {
    enabled?: boolean;
    asset?: string;
    x?: number;
    y?: number;
    scale?: number;
    flip?: boolean;
    northAsset?: string;
    northX?: number;
    northY?: number;
    northScale?: number;
    northFlip?: boolean;
}
