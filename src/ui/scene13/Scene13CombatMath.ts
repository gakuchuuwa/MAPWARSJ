import type { WarType } from '../../data/WarTypes';
import type { WarBuilding, WarMan } from './Scene13Types';

/** 🔴 [2026-08-29] 建筑/塔/城门「残骸」倒塌动画总时长（秒）：DESTR 帧铺满，播完切 rubble。
 *  🔴 [2026-09-12 主人定「改为一致」] 原 1.4 秒（≈35.7fps）比 DE 快约 6 倍——
 *  DE 实测（dat graphic 表）frame_duration=0.0833s/帧 × 100 帧 = **8.33 秒**（≈12fps）。
 *  改 8.33 对齐 DE 的坍塌速度。 */
export const COLLAPSE_ANIM_DUR = 8.33;

// 🔴 [2026-10-27 主人令「其他属性也高，请平衡下，看看最厉害的英雄，跟他的差不多就行。」]
//    探马者不再享有额外倍率；基础数值取已获兵模的历史峰值，当场科技/军团加成另算。
export const HERO_ATTACK_RATE = 1.0;
export const HERO_HP_MULT = 1.0;
export const HERO_DAMAGE_TAKEN = 1.0;
// 🔴 [2026-10-31 主人令「战术模式中，玩家移动速度特别慢，请修复」]
//    只把玩家本人的**移速**倍率加回来（1.0 → 1.8，即 10-27 之前玩家一直用的那个值）：
//    攻速、血量、免伤、出手伤害全部仍是 1.0，不动 10-27「跟最厉害的英雄差不多就行」那次的平衡结论。
//    玩家移速 = 他自己当前兵模的移速 × 本倍率（不再按所在出兵口兵种移速算，见 Scene13WarLayer.step）。
export const HERO_SPEED_MULT = 1.0;
export const HERO_DAMAGE_MULT = 1.0;

/**
 * 单次出手伤害（纯 DE 公式）：max(1, 攻 + 加成伤害 − 近防/远防)。
 */
export function dmgVs(shooter: WarType, target: WarType): number {
    const armor = shooter.dmgType === 'melee' ? target.meleeArmor : target.pierceArmor;
    let bonus = 0;
    if (shooter.bonus && target.armorTags) {
        // DE empires2_x2_p1.dat 护甲类 11(建筑)专属护甲：加固墙 24、城门 20、石墙 16、城堡 8
        const arm11 = target.name === '加固城墙' ? 24
            : (target.name === '城门' || target.name === '加固城门') ? 20
                : target.name === '石墙' ? 16
                    : target.name.includes('CASTLE') ? 8 : 0;
        for (const tag of target.armorTags) {
            if (shooter.bonus[tag]) bonus += Math.max(0, shooter.bonus[tag] - (tag === 11 ? arm11 : 0));
        }
    }
    return Math.max(1, shooter.atk + bonus - armor);
}

/** DE 胡斯战车的 5 发次级弹：每发独立以 3 攻击、建筑 +3、冲车 +3 结算。 */
export const HUSSITE_SECONDARY_SHOT: WarType = {
    name: '胡斯战车次级弹', cls: 'ranged', sz: 1, hp: 1, atk: 3,
    meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 1, spd: 0,
    dmgType: 'pierce', bonus: { 11: 3, 17: 3 }, armorTags: [],
};

/**
 * 单兵绘制尺寸（px）。
 * 实际缩放 = UNIT_PX / 64。
 */
export const UNIT_PX = 64;

/**
 * 🔴 [2026-11-04 主人令「要和 DE 统一一致」] DE 一格在战术地图上的像素：地块 96×48 的等轴边长
 * √(96²/4 + 48²/4) = 53.67（与墙碰撞、流场 STEP_PX 同一把尺）。
 * 兵种表（WAR_TYPES 的 spd / rng / kite、SIGHT_MAP、MIN_RANGE_TYPES）仍按旧尺「1 格 = 40px」记数，
 * 统一在 `Scene13WarLayer.statsFor` 等入口乘 DE_RULER_K 换到地图尺；表里的数仍可直接 ÷40 对 DE 本体核。
 * 碰撞半径、阵型间距、近战贴身距离按兵模像素调，不走这把尺。
 */
export const TABLE_TILE_PX = 40;
export const DE_TILE_PX = Math.hypot(96, 48) / 2;
export const DE_RULER_K = DE_TILE_PX / TABLE_TILE_PX;

/**
 * 落点散开半径（px）——每个兵出生时分到一个**固定**偏移，终身不变。
 */
export const AIM_JITTER = 120;

/**
 * 追击时绕着目标散开的半径（px）——治「一群兵冲着同一个点挤成团、来回颤抖」。
 */
export const CHASE_RING = 45;

/**
 * 🔴 **两道闸当前是「只观察、不动手」**
 */
export const STALL_GUARD_ENFORCE = false;

export const MELEE_QUIET_SEC = 2.5;
/** 🔴 [2026-12-07] 远程对射音景：RANGED_STORM_WINDOW 秒内常规远程放箭 ≥ RANGED_STORM_SHOTS 次、且无近战接触 ⇒ 播 arrow_storm；
 *  两次至少隔 RANGED_STORM_EVERY 秒（素材 10 秒，取 8 让它大致首尾相接） */
export const RANGED_STORM_WINDOW = 2;
export const RANGED_STORM_SHOTS = 10;
export const RANGED_STORM_EVERY = 8;
/**
 * 🔴 [2026-10-25 主人令「战术模式中，降低武将释放技能的次数」] 战术模式武将技集气槽**基准满槽秒数**
 * （普将 × 无精锐 = 集气倍率 ×1.00 时）：原 **45 秒** → 现 **90 秒**（释放频率减半）。
 * 实际满槽秒数 = 本值 ÷ 集气倍率（名将 ×1.25、精锐 T0–T4 ×1.5~1.1，见 `Scene13WarLayer.initScene13SkillSystem`）。
 * ⚠️ 只影响「武将技」自身的集气节奏；直播观众花钱放计（`castViewerSkill`）不走集气槽，不受此值影响。
 * ⚠️ UI 集气倍率换算也读这个常量（`CombatUI.renderScene13SkillBars`），改这里一处即可。
 */
export const SCENE13_SKILL_FILL_SEC = 90;
export const NO_KILL_SEC = 60;
export const HARD_STOP_SEC = 600;
/** 🔴 [2026-10-12 主人令] 一场战斗最长 5 分钟，到点未分胜负攻方输 */
export const BATTLE_LIMIT_SEC = 540;   // 🔴 [2026-10-21 主人令] 战斗时间改为 9 分钟
export const TOURNAMENT_LIMIT_SEC = 900;   // 🔴 [2026-12-21 主人令「把9分改为15分」] 晋级赛一场 15 分钟（一方五将五万兵）
/** 🔴 [2026-12-22 主人令「开局是第一批，如果到3分钟必出第二批。6分钟必出第三批。9分钟必出第四批。12分必须第五批」] 晋级赛每满这么多秒，至少出到下一批（场上不足触发线照旧提前出） */
export const TOURNAMENT_WAVE_FORCE_SEC = 180;
/** 🔴 [2026-12-22 主人「变攻城武器的士兵改为，距离城门的距离，离城门近的变攻城武器，优先打门」] 晋级赛士兵离敌方要塞城门这么近（px，门面等效距离，见 bldDist2）才可变攻城器械 */
export const TOURNAMENT_SIEGE_CONVERT_R = 150;
/** 晋级赛同一方两次变出自爆兵至少隔多久（战斗秒，与倒计时同一口径） */
export const TOURNAMENT_BLAST_GAP_SEC = 30;
/** 🔴 [2026-10-15 主人令「现在的建筑被击毁的又太快了，我觉得应该给每个建筑一个基础被摧毁保底时间」] */
export const BLD_MIN_DESTROY_BASE = 4;
export const BLD_MIN_DESTROY_PER_SIDE = 2;

/**
 * 🔴 [2026-10-27 主人令「这个时间应该根据大城，中城，险要，小城，城寨不同的类型，设置不同的保底时间」「城墙不要保底，本来就难打，还多。整体时间下调下。太长了。」]
 * 按五种城型（据点六类中除战场外：大城 > 中城 > 险要 > 小城 > 城寨）分别设定城门保底被摧毁秒数，以及城内建筑保底时间倍率（城墙不设保底）。
 *
 * 🔴 [2026-11-01 主人令「只改城门保底时间，不要擅自改动其他」] 按**门材质**再分三档：
 *    判据 = 保底取「4 台冲车自然破门时间」的 0.65~0.75（冲车 ≈25 伤害/秒/台：
 *    石城门 2750 → 4 台 27 秒、加固城门 4000 → 40 秒、木栅/篱笆门 540 → 5.5 秒）；
 *    原来三材质共用一档，540 血的篱笆门被拉到石门的保底，手感跟石门没差别。
 *    木门约 ×0.6、加固门约 ×1.2 —— 仅此一项改动，其它数值与逻辑未动。
 */
export const CITY_TYPE_GATE_FLOOR_SEC: Record<
    'big_city' | 'medium_city' | 'pass' | 'small_city' | 'stockade',
    { stone: number; fortified: number; wood: number }
> = {
    big_city: { stone: 45, fortified: 55, wood: 28 },
    medium_city: { stone: 35, fortified: 42, wood: 22 },
    pass: { stone: 35, fortified: 42, wood: 20 },
    small_city: { stone: 25, fortified: 30, wood: 16 },
    stockade: { stone: 16, fortified: 18, wood: 12 },
};

export const CITY_TYPE_BLD_FLOOR_MULT: Record<'big_city' | 'medium_city' | 'pass' | 'small_city' | 'stockade', number> = {
    big_city: 1.3,
    medium_city: 1.1,
    pass: 0.95,
    small_city: 0.8,
    stockade: 0.6,
};

/** 流场细分：每个等轴地块切成 FLOW_SUB×FLOW_SUB 小格 */
export const FLOW_SUB = 2;
/** 🔴 [2026-10-14 主人令「城内守军加防御，选1，先试20%」] 险要（关隘）守军站在城墙圈里时受到的伤害倍率（＝减伤 20%）。 */
export const PASS_INSIDE_DAMAGE_TAKEN = 0.8;
/** 🔴 [2026-10-14 主人令「两条都做」→「残兵应该是按每队算」] 一队剩余兵力（本队后备＋场上）不到本队开局的这个比例 ⇒ 这一队的残兵全图找最近的敌人（见 aimAt）。 */
export const REMNANT_FRAC = 0.05;
/** 🔴 [2026-10-14 主人令「背靠是有点小距离，不是紧挨着」] 城外列阵：守方最后一排最后一人离城墙外缘的空隙（px） */
export const DEF_WALL_GAP = 40;
/** 🔴 [2026-10-14] 守方城外列阵时，两军最前沿之间至少留的空地（px） */
export const SIEGE_FIELD_GAP = 1000;

// ── 场景云装饰（三国群英传素材，`云/9..10.png`，927×817 大朵积云）──
export const CLOUD_BASE_URL = '/sanguoqunying/云/';
export const CLOUD_FILES = [9, 10];
export const CLOUD_COUNT_MIN = 1;
export const CLOUD_COUNT_MAX = 2;
export const CLOUD_SCALE_MAX = 1.0;
export const CLOUD_SCALE_MIN = 1.0;
export const CLOUD_SPD_MIN = 6;
export const CLOUD_SPD_MAX = 16;
export const CLOUD_ALPHA_MIN = 0.30;
export const CLOUD_ALPHA_MAX = 0.55;

/** DE 自然装饰（树/灌木/岩石/山体/贴花）素材目录 */
export const NATURE_BASE_URL = '/SUCAI_NATURE/';
/** DE 出兵口军事建筑（营帐/堡垒，`public/SUCAI_BUILDING/`）素材目录 */
export const BUILDING_BASE_URL = '/SUCAI_BUILDING/';
export const BATTLEFIELD_BASE_URL = '/SUCAI_BATTLEFIELD/';
export const ANIMAL_BASE_URL = '/SUCAI_ANIMAL/';
export const MAPDATA_DIR = '/battlefields/';
export const FALLBACK_MAPDATA_URL = '/scratch/rms-out/mapdata_vienna_danube_120.json';

/**
 * 🔴 [2026-11-19 主人定] 军团陆战同屏与换算：
 *   · 1 模 = 10 兵（双方共用，悬殊按真实兵力比）
 *   · 单方同屏上限 1000 模（双方合计 ≤2000）；10 队 → 满编每队 100 模
 *   · 一波 ≈ 1 万兵（1000×10）；2 万 / 3 万 = 2 / 3 批；场上 <500 补下一波
 */
export const SIDE_CAP = 1000;
export const TRIGGER = 500;
export const SPRITE_TROOPS = 10;
/** 一波对应兵力（与 SIDE_CAP × SPRITE_TROOPS 对齐） */
export const WAVE_TROOPS = 10000;
/**
 * 晋级赛六计数值（2026-12-22 主人「按建议改」）：一万对一万时，每一计约拉开两千人的差距。
 * 别的模式照旧用 Scene13WarLayer 的 SKILL_* 与一成。胜战计两边相同，不在这里。
 */
export const TOURNAMENT_SIX = {
    /** 攻：伤害、攻速各乘这么多 */
    frenzy: 1.6,
    /** 混：混乱中受伤倍率。🔴 [2026-12-23 主人「混战计时间有点短，刚放就没了」] 时长与攻、胜一样 10 秒（实际约 6 秒），倍率由 2.5 降到这么多，威力不变 */
    panicTaken: 1.5,
    /** 敌增兵、败减兵、并夺兵各占基数几成；不论名将普将，至少是一万兵的这么多 */
    share: { dizhan: 0.2, baizhan: 0.2, bingzhan: 0.1 },
} as const;
/** 晋级赛观众一个兵符出的一队兵 */
export const VIEWER_TROOPS = 500;
/**
 * 🔴 [2026-12-24 主人「只要人数多，100队也行呀。为什么要限制呢」] 观众兵不限队数，也不跟武将走。
 * 这里只管同屏：本方场上（含武将的兵）到这么多兵模就先排队，倒下一批补一批，免得画面卡死；排队的照样算兵力。
 */
export const VIEWER_FIELD_CAP = 1500;
/**
 * 🔴 [2026-11-11 主人定「前期大部分是尸体，后期大部分是逃跑」「应该看比例」] 取代 08-22 的固定 40% 留尸。
 * 🔴 [2026-11-16 调整] 避免中后期叠传染后几乎全逃无尸（原 10%-40% 压到 5%），按真实战场溃败与追杀比例调为：
 *   0–25% → 85%；25–50% 线性降到 45%；50–70% 再降到 30%；之后 30%。
 */
export function corpseKeepChance(lossFrac: number): number {
    const r = Math.max(0, lossFrac);
    if (r <= 0.25) return 0.85;
    if (r <= 0.50) return 0.85 + (0.45 - 0.85) * ((r - 0.25) / 0.25);
    if (r <= 0.70) return 0.45 + (0.30 - 0.45) * ((r - 0.50) / 0.20);
    return 0.30;
}
/** 逃跑传染：同方在这个半径（px，约 4 格）内、刚逃不到 FLEE_CONTAGION_SEC 秒的逃兵，每个把留尸概率再压低 FLEE_CONTAGION_STEP */
export const FLEE_CONTAGION_R = 215;
export const FLEE_CONTAGION_SEC = 2.0;
export const FLEE_CONTAGION_STEP = 0.03;
/** 传染最多压低这么多（留尸概率下限见 takeCorpseSlot 的 0.25） */
export const FLEE_CONTAGION_MAX = 0.15;
export const FLEE_SPD = 150;
export const FLEE_DUR = 4.0;
export const FLAG_EVERY = 20;
export const FLAG_SCALE = 1.0;
export const FLAG_FALL = 1.2;
export const FLAG_POLE_RATIO = 0.8;
export const FLAG_POLE_LIFT = 0.4;
export const BATCH_COOLDOWN = 2;
export const FADE_IN = 0.5;
export const DEPLOY_SECS = 9.0;
export const DEPLOY_FADE = 2.0;
export const ARRIVE_EPS = 8;
export const MARCH_REL = 360;
export const LANE_REGROUP_SEC = 1.0;
export const LANE_TRACK_EPS = 1;
/** 🔴 [2026-10-25 主人令「只优化归队」] 归队槽位落在自己身后超过此距离（px，沿进军方向）⇒ 就地等，
 *  不许被拖回去（实测有 2474px 的整队回拉）。近距对齐照旧。 */
export const LANE_REGROUP_MAX_BACK = 150;
/** 🔴 [2026-10-25 同上] 归队槽位离自己超过此距离（px）⇒ 不回去，交给前方索敌兜底 */
export const LANE_REGROUP_MAX_DIST = 800;
/** 队级目标改派的方向闸（见 updateLaneTargets 第二遍）：敌队在本队身后 ≤ 此距离（px，沿进军方向）不罚，贴背后照样回头 */
export const LANE_BEHIND_FREE = 200;
/** 身后超出 LANE_BEHIND_FREE 的每 1px 折算多少分（打分单位 = px） */
export const LANE_BEHIND_PEN = 1.5;
export const LANE_W = 6;
export const MARCH_R = 450;
export const CHARGE_CYCLE = 8;
export const GANG_K = 0.15;
export const GANG_CAP = 3;
export const SPREAD_CAP = GANG_CAP + 1;
export const SEP_DIST = 17;
/**
 * 🔴 [2026-11-19 主人定] 推挤最小间距 = 两兵半径之和 + PAD（碰撞半径仍按 DE 不动，只给观感余量减叠模）：
 *   · 步骑互推 PAD=6
 *   · 任一方为大体型（象/车/攻城，pop≥2 或半径≥14）→ PAD=2（避免战线被撑稀）
 *   · 交战中（两人任一有目标）骑兵、象兵、车兵改用 SEP_PAD_CAVALRY（2026-12-07）
 * 交战仍乘 SEP_FIGHT；混乱时仍乘 1.85。
 */
export const SEP_PAD_FOOT = 6;
export const SEP_PAD_LARGE = 2;
/**
 * 🔴 [2026-12-07 主人令「战斗的时候，双方拥挤在一起，步兵可以插缝，拥挤，骑兵不行」，定 A 方案「步兵不动……骑兵、象兵、车兵在打起来时把余量加大，比如加到 12」]
 * 只在**交战时**（两人任一有目标）生效，列阵、行军、站定照旧；两人互推取两人里**较大**的余量：
 *   · 步兵、远程：照旧 6（步兵对步兵中心距 8+8+6=22）
 *   · 骑兵、象兵、车兵（及攻城器械）：12 ⇒ 骑兵离步兵至少 30、离骑兵至少 32；
 *     步兵之间的缝只有 22，骑兵挤不进去，只能沿阵线往两边铺开
 */
export const SEP_PAD_CAVALRY = 12;
/** 判定推挤用「大体型」的半径门槛（骑兵档 10 以下走步骑 PAD） */
export const SEP_LARGE_RADIUS = 14;
export const ZORDER_EPS = 4;
export const SEP_SMOOTH = 0.15;
export const SEP_SPD = 120;
export const SEP_FIGHT = 0.5;
/** 🔴 [2026-10-20 主人令「两军交战总是拥挤在一起，能不能展开战斗」] 野战阵位拴绳：士兵横向最多离开自己出生槽位多远（px） */
export const LEASH_LAT = 120;
export const CELL_S = 20;
export const STUCK_IDLE_SEC = 0.3;
export const NET_STUCK_WINDOW = 0.25;
export const SLIDE_RATE = 0.8;
export const SLIDE_W = 0.4;
/** 远程兵绕行（Scene13WarLayer.rangedArcDir）：从正前方往外一档一档找空当的偏角、往前看多远（px，人与人的间距之外）、绕不通歇几秒 */
export const RANGED_ARC_OFFS = [20, 40, 60, 80, 100, 120].map((d) => d * Math.PI / 180);
export const RANGED_ARC_LOOK = 26;
export const RANGED_ARC_REST = 3;
/** 野战涉水绕行（Scene13WarLayer.wadeDir）：探测距离≈1 格、离目标 3 格内不绕、候选偏转角 */
export const WADE_PROBE = 100;
export const WADE_MIN_DIST = 290;
export const WADE_OFFSETS = [0, Math.PI / 6, -Math.PI / 6, Math.PI / 3, -Math.PI / 3, Math.PI / 2, -Math.PI / 2];
/** 涉水交战（Scene13WarLayer.waterDmgMul）：岸上打水里 / 水里打岸上的伤害倍率 */
export const WATER_FOE_WET_DMG = 1.25;
export const WATER_SELF_WET_DMG = 0.75;
/** 冬季冷水（特雷比亚河之战式失温）：每秒掉本兵种满血的 1%，最多掉到 30%，冷水本身不致死 */
export const WINTER_WATER_BLEED = 0.01;
export const WINTER_WATER_FLOOR = 0.3;
export const KEEP_TARGET_HP = 0.5;
/**
 * 🔴 [2026-11-23 主人令「弓骑兵能改成一边移动一边攻击吗？要设定一个移动限制吗」] 骑射（边走边射）的几把尺，
 * 用法见 Scene13WarLayer 的骑射分支。起跑距离不在这里：用兵种表的 kite（70 旧尺 × DE_RULER_K ≈ 94px ≈ 1.75 格，
 * 刚好在对方挥刀距离外）。
 *   · RIDE_SHOT_GAP：起跑后再拉开这么远就停下回身站射（≈ 3.75 格，仍在 4 格弓程内，停下照样射）；
 *   · RIDE_SHOT_RUN_MAX：移动限制——每名弓骑本场边跑边射累计路程（不分方向）封顶，跑满就原地射到底；
 *   · RIDE_SHOT_HOLD_SEC：跑不动（撞墙、被挤住）就原地站射这么久再试，防止贴着障碍「原地跑」。
 */
export const RIDE_SHOT_GAP = 2 * DE_TILE_PX;
export const RIDE_SHOT_RUN_MAX = 20 * DE_TILE_PX;   // 2026-12-07 主人令 8→20 格（追兵也在跟，每次约跑 5 格才甩开，实测约撤 4～5 次）
export const RIDE_SHOT_HOLD_SEC = 1.5;
export const ATTRITION_START_SEC = 60;
export const ATTRITION_RAMP_SEC = 45;
export const ATTRITION_CAP = 4.0;
export const HKEY = (gx: number, gy: number): number => (gx + 4096) * 8192 + (gy + 4096);
export const CELL_M = 80;
export const CELL_R = 220;

/** 围殴加成：被 N 人同时攻击的人受伤 ×(1 + K×min(N-1, CAP))。见 GANG_K 处的长注释 */
export function gangMul(victim: WarMan | WarBuilding): number {
    return 1 + GANG_K * Math.min(GANG_CAP, Math.max(0, victim.atkers - 1));
}

/**
 * 🔴 [2026-10-26 主人令「按 DE 原版，把围殴加成改成只对近战生效，远程不吃这条加成」]
 * 远程兵器 = 射程 > 65px（与「贴身白刃」判据 `rng <= 65` 同一阈值）。按射程不按 dmgType：
 * 飞斧、投石车在 DE 里是 melee 伤害类，但它们是远程兵器。
 * 远程出手既不计入受害者的围攻人数（atkNext），伤害也不乘 gangMul；箭塔、城内建筑射箭同理。
 */
export function isRangedWeapon(t: WarType): boolean {
    return t.rng > 65;
}

/** 远程范围伤的落点半径（格），取自 DE 本体 empires2_x2_p1.dat 的 blast_width；表里没有的（弩炮战象、喷火车，DE 是直线穿透）按半格 */
export const DE_BLAST_TILES: Record<string, number> = {
    mangonel: 1, antiquity_mangonel: 1, onager: 1.25, antiquity_onager: 1.25, siege_onager: 1.5, antiquity_siege_onager: 1.5,
    bombard_cannon: 0.5, houfnice: 0.7, rocket_cart: 1, heavy_rocket_cart: 1.25,
};

/** 这一击该乘的围殴倍率：近战 = gangMul，远程 = 1 */
export function gangMulBy(shooter: WarType, victim: WarMan | WarBuilding): number {
    return isRangedWeapon(shooter) ? 1 : gangMul(victim);
}

/* ── 【迎面拒马】长枪/方阵类兵种正面顶住骑兵（2026-09-12 主人定「先做1试试」）──────────── */
export const PIKE_BRACE_ENABLED = true;
export const PIKE_BRACE_FRONT_DEG = 60;   // 「正面」扇区半角（度）
export const PIKE_BRACE_TAKEN = 0.5;      // 骑兵正面撞枪林时，这一击的伤害倍率（0.5 = 减半）

/** 长枪类：DE 护甲类 27（长枪）**或** 对骑兵(护甲类 8)有实质加成。两种写法都只认数据、不认名字。导出=供离线自检 */
export function isPikeBraceType(t: WarType | null | undefined): boolean {
    if (!t) return false;
    if (t.armorTags?.includes(27)) return true;
    return (t.bonus?.[8] ?? 0) >= 6;
}
/** 骑兵类：class 为 cav，或护甲类含 8（DE 骑兵类，战象亦归此类）。导出=供离线自检 */
export function isCavalryType(t: WarType | null | undefined): boolean {
    if (!t) return false;
    return t.cls === 'cav' || t.armorTags?.includes(8) === true;
}
/**
 * 🔴 [2026-12-24 主人「这是战争，是不是应该有点激情，尤其是骑兵」] 骑兵冲锋：近战骑兵盯上敌兵、还没贴上时撒开跑，移速 × 这么多
 * （约为步兵两倍，合战马奔驰）。列阵行军、归队不冲；水里、林里、沼地跑不起来。用法见 Scene13WarLayer.chargeMul。
 */
export const CAVALRY_CHARGE_MOVE = 1.5;
/** 会冲锋的：近战骑兵。战象、步战的英雄也挂着骑兵类，按表里移速（48 = DE 1.2 格/秒，最慢的斥候）排除 */
export function canCharge(t: WarType | null | undefined): boolean {
    return !!t && isCavalryType(t) && !isRangedWeapon(t) && t.spd >= 48;
}
/** 8 向朝向 → 方位角（度）。与 dir8() 的映射互逆：dir1=E(0°) dir0=NE(45°) dir7=N(90°) dir5=W(180°) …。导出=供离线自检 */
export function faceAngleDeg(dir: number): number {
    return ((((9 - dir) % 8) + 8) % 8) * 45;
}
/** 攻击者方位与该单位正面的夹角（0~180°）。0=正前方、90=正侧面、180=正后方。
 *  dx,dy = 攻击者相对该单位的位移，屏幕坐标 +y 向下。导出=供离线自检 */
export function attackArcDeg(dir: number, dx: number, dy: number): number {
    const bearing = ((Math.atan2(-dy, dx) * 180 / Math.PI) % 360 + 360) % 360;
    const d = Math.abs(bearing - faceAngleDeg(dir));
    return Math.min(d, 360 - d);
}
/** 攻击者是否落在该单位正面扇区内（dx,dy = 攻击者相对该单位的位移，屏幕坐标 +y 向下）。导出=供离线自检 */
export function inFrontArc(dir: number, dx: number, dy: number, halfDeg: number): boolean {
    return attackArcDeg(dir, dx, dy) <= halfDeg;
}

/* ── 【侧击·背击】绕到侧后打，这一刀更重（2026-09-17 主人定「先做背击判定这一条」）──────── */
export const FLANK_ENABLED = true;
export const FLANK_FRONT_DEG = 60;    // 正面扇区半角（度）：≤ 此角 = 正面，无加成
export const FLANK_REAR_DEG = 120;    // 背后起始夹角（度）：≥ 此角 = 背后
export const FLANK_SIDE_MUL = 1.15;   // 侧面受击伤害倍率
export const FLANK_REAR_MUL = 1.4;    // 背后受击伤害倍率

/** 侧背击伤害倍率：按受害者朝向 dir 与攻击者相对位移，返回 1 / FLANK_SIDE_MUL / FLANK_REAR_MUL。导出=供离线自检 */
export function flankMulOf(dir: number, dx: number, dy: number): number {
    const a = attackArcDeg(dir, dx, dy);
    if (a >= FLANK_REAR_DEG) return FLANK_REAR_MUL;
    if (a > FLANK_FRONT_DEG) return FLANK_SIDE_MUL;
    return 1;
}
