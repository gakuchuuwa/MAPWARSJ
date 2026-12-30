/**
 * 海战场面 · 基础模拟层（纯逻辑，不碰 DOM / 画布，离线可验算：tools/naval-sim-check.mts）
 *
 * 🔴 [2026-12-28 全面替换新海战] 全部海战（115 场史实海战与江湖水战、乱斗与普通遭遇战）均统一走新海战（src/naval/fleet/FleetSim.ts）：
 *   · 船数按史实比例，大的一方最多 40 条；
 *   · 阵型按逐场布阵表（src/naval/ships/battles.mjs、array.mjs，32 种阵）；
 *   · 船型与舰队谱走 src/naval/ships/fleets.mjs、types.mjs（立体船模）；
 *   · 旗舰沉没或被夺：士气大跌，武将下阵、不能再放武将技，余船接着打（见 generalAfield）；史实胜方的旗舰打不沉夺不走（见 holdsFast）。
 * 本类作为新海战 FleetSim 的基类（承载六计、天气、计谋槽、火势、残兵折算、胜负回写）。
 *
 * 坐标：世界平面（2800×1600，1 米＝4 单位），x 向右、y 向下；航向用屏幕数学角（弧度）。
 */

import {
    getNavalArrowVisual,
    getNavalDeStats,
    getNavalShipMass,
    getNavalWeapons,
    type NavalArrowVisual,
    type NavalWeapon,
} from '../types/NavalShipTiers';
import type { NavalWindCode } from '../data/NavalBattleParams.generated';
import { TACTICAL_SKILL_ENTRIES_V1, EFFECT_TO_SIX_SET, type TacticalSixSet } from '../data/TacticalSkillCatalog';
import { getGeneralProfile } from '../data/general-skills/profiles';
import { SCENE13_SKILL_FILL_SEC, BATTLE_LIMIT_SEC } from '../ui/scene13/Scene13CombatMath';
import { NAVAL_SHIP_TECH_EFFECTS } from '../data/NavalShipTechs.generated';

const SIX_CYCLE_NEXT: Readonly<Record<TacticalSixSet, TacticalSixSet>> = {
    hunzhan: 'shengzhan',
    shengzhan: 'bingzhan',
    bingzhan: 'baizhan',
    baizhan: 'dizhan',
    dizhan: 'gongzhan',
    gongzhan: 'hunzhan',
};

const SIX_POOL_BY_STANCE: Readonly<Record<'adv' | 'bal' | 'dis', readonly TacticalSixSet[]>> = {
    adv: ['gongzhan', 'shengzhan', 'dizhan', 'hunzhan'],
    bal: ['gongzhan', 'shengzhan', 'dizhan', 'hunzhan', 'bingzhan', 'baizhan'],
    dis: ['bingzhan', 'baizhan', 'dizhan', 'hunzhan'],
};

const ELITE_RATE_MULTS: Record<number, number> = { 0: 1.5, 1: 1.4, 2: 1.3, 3: 1.2, 4: 1.1 };

export type NavalSide = 'attacker' | 'defender';
export type NavalRole = 'front' | 'main' | 'back' | 'flag';
export type NavalRepRole = 'intruder' | 'keeper';
export type NavalShipState = 'alive' | 'sinking' | 'sunk' | 'fled';

export const NAVAL_WORLD_W = 2800;
export const NAVAL_WORLD_H = 1600;
/** 船体碰撞半径（世界单位） */
const SHIP_R = 52;
const FLAG_R = 62;
/** 基础航速（世界单位/秒），与战略地图海战均速 72px/s 同一量级 */
const BASE_SPEED = 62;
/**
 * DE 船速归一：speedMul = DE 航速 ÷ 它。
 * 🔴 [2026-11-18 主人「船移动的有点慢，能提升一点速度吗」] 1.35 → 1.15（各船航速约 +17%）。
 */
const NAVAL_SPEED_DIV = 1.15;
/** 回转率上限（弧度/秒）：船没有原地拧头，只能划弧 */
const TURN_RATE = 0.62;
/** 全场时限（场景秒）：与陆战同一个 BATTLE_LIMIT_SEC，到点按剩余船力判胜负；乱斗不限时（见 NavalSimInit.noTimeLimit） */
export const NAVAL_TIME_LIMIT = BATTLE_LIMIT_SEC;
/** 旗舰倒下 / 船数见底后：先全速撤离 ROUT_FADE_DELAY，再在 ROUT_FADE_DUR 内边航行边渐隐淡出（与陆战溃逃渐隐统一） */
const ROUT_FADE_DELAY = 3.5;
const ROUT_FADE_DUR = 7.5;
/** 溃散最长收场兜底（场景秒）：正常在淡出完成即提前结束 */
const ROUT_END_DELAY = 13;

/**
 * 🔴 [2026-11-16 主人令「海战六计效果与陆战一致」] 下列数值逐条照搬陆战 Scene13WarLayer 的六计常量，只把对象从士兵换成船：
 *   攻（振己威）10 秒：伤害 / 攻速 / 移速各 ×1.2
 *   胜（固己防）10 秒无敌，持续回血：本方开战船力 10% 摊到在场船上（每船至少 15%、至多 150%），10 秒内回完；解除本方混乱
 *   敌（伏兵袭）补开战船力 10% 的伏兵船，从屏幕边缘（战场外沿）沿敌阵斜后翼杀入（挑本舰队 HP 最高的主力重舰）
 *   混（乱敌阵）敌方 10 秒：不出手、不接舷、乱驶（航速 ×1.1）、受伤 ×2.5、持续掉血（10 秒共掉开战船力 10%，掉血本身不致死）；并解除敌方攻、胜
 *   并（夺敌兵）敌方开战船力 10% 当场倒戈换旗（整艘船倒戈，倒戈后无敌 3 秒）；凑不满一艘的零头从敌船身上转到本方船上
 *   败（减敌兵）直接歼灭敌方开战船力 10%，随机挑一排集中打，不够再打下一排，旗舰排最后
 * 持续三计按倍率只拉长时间、即时三计按倍率放大数量（与陆战「单维缩放」同口径）。
 */
const SIX_SEC = 10;
const SIX_FRAC = 0.10;
export const FRENZY_DMG = 1.2;
export const FRENZY_ATKSPD = 1.2;
export const FRENZY_MOVE = 1.2;
const PANIC_TAKEN = 2.5;
export const PANIC_MOVE = 1.1;
const DEFECT_INVULN_SEC = 3;
/** 两计之间至少隔多久（场景秒，同陆战 SKILL_CAST_GAP_SEC） */
const SKILL_CAST_GAP_SEC = 3.4;
/**
 * 🔴 [2026-11-16 主人令「两个都改」] 历史模式让画面胜负贴近史实，只走六计（不碰八环）：
 *   · 充槽：双方 1:1（HIST_WIN_MULT / HIST_LOSE_MULT＝1）；六计效果：史实胜方 ×1.8、败方 ×0.2（HIST_SIX_WIN / HIST_SIX_LOSE）；
 *   · 绝地反击：史实胜方船力落后到对方 RALLY_RATIO 倍时，技能槽立刻充满放一计，两次至少隔 RALLY_GAP_SEC。
 * 陆战 Scene13WarLayer 同一套数。离线实测（各 60 局）：同兵 60/60、胜方兵少四成 58/60、兵少一半 56/60。
 */
export const HIST_WIN_MULT = 1;
export const HIST_LOSE_MULT = 1;
/** 历史模式六计效果倍率：史实胜方 / 败方（陆战 Scene13WarLayer、海战 computeSixMult 共用） */
export const HIST_SIX_WIN = 1.8;
export const HIST_SIX_LOSE = 0.2;
export const RALLY_RATIO = 0.8;
export const RALLY_GAP_SEC = 20;
/**
 * 交战节奏：所有交战伤害（箭炮、火烧、冲撞、接舷）统一乘它。六计按开战船力的比例算，不受影响。
 * 拿它把一局拉到直播要的长度（见 tools/naval-sim-check.mts 的时长统计）。
 * 🔴 [2026-11-18 主人「舰船血和兵力槽掉的有点慢，看不出效果」] 0.32 → 0.45（实测平均时长见本次提交说明）。
 */
export const COMBAT_PACE = 0.45;

interface WeaponSpec {
    range: number;
    minRange: number;
    cooldown: number;
    damage: number;
    crewDamage: number;
    accuracy: number;
    /** 投射物飞行速度（世界单位/秒） */
    speed: number;
    /** 抛物线拱高（相对距离） */
    arc: number;
    splash: number;
    igniteChance: number;
}

const WEAPON_SPECS: Record<Exclude<NavalWeapon, 'ram'>, WeaponSpec> = {
    arrow: { range: 300, minRange: 0, cooldown: 1.9, damage: 3.4, crewDamage: 2.2, accuracy: 0.82, speed: 520, arc: 0.18, splash: 0, igniteChance: 0.03 },
    javelin: { range: 210, minRange: 0, cooldown: 2.4, damage: 4.2, crewDamage: 2.8, accuracy: 0.78, speed: 430, arc: 0.22, splash: 0, igniteChance: 0 },
    cannon: { range: 430, minRange: 60, cooldown: 4.2, damage: 10.5, crewDamage: 3.5, accuracy: 0.68, speed: 760, arc: 0.05, splash: 0, igniteChance: 0.06 },
    trebuchet: { range: 540, minRange: 150, cooldown: 6.2, damage: 15, crewDamage: 4, accuracy: 0.52, speed: 330, arc: 0.42, splash: 70, igniteChance: 0.02 },
    greekfire: { range: 165, minRange: 0, cooldown: 2.3, damage: 4, crewDamage: 2.5, accuracy: 0.9, speed: 300, arc: 0.08, splash: 0, igniteChance: 0.75 },
};

export interface NavalShip {
    id: number;
    side: NavalSide;
    /** 开战时属于哪方（被夺的船 side 会变） */
    origSide: NavalSide;
    role: NavalRole;
    /** 乱入者 / 维序者代表船标记（对峙代表，镜头优先跟随） */
    repRole?: NavalRepRole;
    shipKey: string;
    /** 画船用的势力（染色）：夺船后换成夺船方 */
    factionId: string;
    x: number;
    y: number;
    heading: number;
    speed: number;
    speedMul: number;
    mass: number;
    radius: number;
    hp: number;
    maxHp: number;
    crew: number;
    maxCrew: number;
    weapons: NavalWeapon[];
    cooldowns: Partial<Record<NavalWeapon, number>>;
    targetId: number | null;
    state: NavalShipState;
    /** 进入 sinking 的时刻（秒） */
    sinkAt: number;
    /** 剩余燃烧秒数（0 = 没着火） */
    burnT: number;
    boardingWith: number | null;
    /** 接舷冷却：刚打完一场接舷的船要缓一阵 */
    boardCd: number;
    ramCd: number;
    /** 被夺过（换过旗） */
    captured: boolean;
    routing: boolean;
    /** 最近一次开火时刻（画攻击帧） */
    lastFireAt: number;
    /** 最近一次中弹时刻（画受击闪） */
    lastHitAt: number;
    /** 绕敌方向：+1 顺时针 / −1 逆时针（每船固定，船队自然散开成弧） */
    orbitSign: number;
    /** 船头顶岸后选定的绕岸航向，保持到 shoreEscUntil（免得下一帧又被拉回岸边原地打转） */
    shoreEsc: number;
    shoreEscUntil: number;
    /** 航迹（画尾浪） */
    trail: { x: number; y: number }[];
    trailAcc: number;
    /** 科技倍数：DE 原表点名加给这种船的箭伤 / 重器伤害 / 射程（航速与船体已直接乘进 speedMul / hp） */
    tech: { arrow: number; heavy: number; range: number };
    /** 【胜】持续回血：每秒回多少、回到多少为止 */
    healPerSec: number;
    healTo: number;
    /** 【并】倒戈后无敌剩余秒数 */
    defectInvulnT: number;
    /** 【混】乱驶航向与下次换向倒计时 */
    panicAng: number;
    panicTurnT: number;
    /** 开局相对本方质心的阵位偏移（接敌前保队形；伏兵船为 0） */
    formOx: number;
    formOy: number;
}

/** 新海战（src/naval/fleet）另有的兵器：重弩、火绳枪、拍竿、火罐。这个基类自己不放，只有 FleetSim 放 */
export type FleetWeapon = 'bolt' | 'musket' | 'pole' | 'pot';
export interface NavalProjectile {
    kind: Exclude<NavalWeapon, 'ram'> | FleetWeapon;
    side: NavalSide;
    x0: number; y0: number;
    x1: number; y1: number;
    t: number;
    dur: number;
    arc: number;
    targetId: number;
    hit: boolean;
    damage: number;
    crewDamage: number;
    splash: number;
    ignite: boolean;
    /** 甲板箭层外观（仅 kind=arrow 时有意义） */
    arrowVisual?: NavalArrowVisual;
}

export type NavalEvent =
    | { type: 'fire'; weapon: Exclude<NavalWeapon, 'ram'> | FleetWeapon; side: NavalSide; x: number; y: number; shipId: number; tx: number; ty: number; dur: number; arrowVisual?: NavalArrowVisual }
    | { type: 'impact'; weapon: Exclude<NavalWeapon, 'ram'> | FleetWeapon; hit: boolean; x: number; y: number }
    | { type: 'ignite'; side: NavalSide; x: number; y: number; shipId: number; isFlag: boolean }
    | { type: 'ram'; side: NavalSide; x: number; y: number }
    | { type: 'boardStart'; side: NavalSide; x: number; y: number; a: number; b: number }
    | { type: 'capture'; side: NavalSide; x: number; y: number; shipId: number; isFlag: boolean; defect?: boolean }
    | { type: 'sink'; side: NavalSide; x: number; y: number; shipId: number; isFlag: boolean; explode: boolean }
    | { type: 'windShift'; windward: NavalSide | null }
    | { type: 'rout'; side: NavalSide; reason: 'flag' | 'losses' }
    | { type: 'phase'; phase: NavalPhase }
    | { type: 'sixSkill'; side: NavalSide; six: TacticalSixSet; mult: number; x: number; y: number; hitShipIds: number[] }
    | { type: 'rally'; side: NavalSide };

export type NavalPhase = 'approach' | 'exchange' | 'melee' | 'rout';

/**
 * 🔴 [2026-11-16 主人认可「海战接天气」] 天气对海战的影响（满强度时的乘数；天气强度 0..1 线性插值）。
 *   speed 航速 · range 射程 · acc 命中 · ignite 引燃概率（含火势蔓延）· burnOut 火灭得多快（>1 更快灭）· wind 风力下限
 * 依据：暴风雨船难操控、弓弦受潮、火点不着；海雾看不远只能贴上去打；雨打湿船板、火势难起。
 */
export type NavalWeatherKind =
    | 'SEA_STORM' | 'MONSOON_SQUALL' | 'DRIZZLE_MIST' | 'SEA_FOG'
    | 'SNOW' | 'BLIZZARD' | 'SANDSTORM'
    | 'GALE' | 'FREEZE' | 'HEATWAVE';
interface WeatherEffect { speed: number; range: number; acc: number; ignite: number; burnOut: number; wind: number }
const WEATHER_EFFECTS: Record<NavalWeatherKind, WeatherEffect> = {
    SEA_STORM: { speed: 0.78, range: 0.8, acc: 0.65, ignite: 0.25, burnOut: 2.2, wind: 1.0 },
    MONSOON_SQUALL: { speed: 0.9, range: 0.9, acc: 0.8, ignite: 0.4, burnOut: 1.8, wind: 0.85 },
    DRIZZLE_MIST: { speed: 1.0, range: 0.85, acc: 0.9, ignite: 0.7, burnOut: 1.3, wind: 0 },
    SEA_FOG: { speed: 0.92, range: 0.55, acc: 0.85, ignite: 1.0, burnOut: 1.0, wind: 0 },
    SNOW: { speed: 0.92, range: 0.85, acc: 0.85, ignite: 0.6, burnOut: 1.4, wind: 0 },
    BLIZZARD: { speed: 0.8, range: 0.7, acc: 0.7, ignite: 0.3, burnOut: 2.0, wind: 1.0 },
    SANDSTORM: { speed: 0.9, range: 0.75, acc: 0.75, ignite: 1.0, burnOut: 1.0, wind: 0.9 },
    // 大风/顺风/火攻风势：航速与风力抬高，火势更猛
    GALE: { speed: 1.08, range: 0.95, acc: 0.9, ignite: 1.35, burnOut: 0.85, wind: 1.0 },
    // 严寒无雪：操控略钝、弓弦发僵、火势难起
    FREEZE: { speed: 0.9, range: 0.9, acc: 0.88, ignite: 0.55, burnOut: 1.35, wind: 0.35 },
    // 酷暑：闷热少风，航速略降，火势偏旺
    HEATWAVE: { speed: 0.94, range: 1.0, acc: 0.95, ignite: 1.15, burnOut: 0.9, wind: 0 },
};
const NO_WEATHER: WeatherEffect = { speed: 1, range: 1, acc: 1, ignite: 1, burnOut: 1, wind: 0 };

/** 海战交战阵判定用的四时代（与 GeneralEra / 军团 age 同口径） */
export type NavalFleetEra = 'antiquity' | 'feudal' | 'castle' | 'imperial';

export interface NavalFleetInit {
    factionId: string;
    troops: number;
    shipKey: string;
    /** 旗舰船型（缺省同 shipKey） */
    flagShipKey?: string;
    /** 前/中/后角色混编船型（缺省同 shipKey；横队一线≈前、预备≈后；纵队按列段分） */
    rowShipKeys?: { front?: string; main?: string; back?: string };
    /** 是否名将（乱斗模式电脑放计 1.5 / 0.5 倍率判据） */
    isFamous?: boolean;
    generalId?: string | null;
    eliteTier?: number | null;
    hasGeneral?: boolean;
    /** 本方军团科技（MilitaryTech.de 原名；与陆战同一个 selectLegionTechs 挑出来的） */
    techs?: readonly string[];
    /**
     * 本方军团时代：imperial → 双列纵队；其余（或缺省）→ 横队。
     * 由画面层按 getGeneralEra / FACTION_ERA 传入。
     */
    era?: NavalFleetEra | null;
}

export interface NavalSimInit {
    attacker: NavalFleetInit;
    defender: NavalFleetInit;
    seed: string;
    /** 史实胜方（剧本 / 经典战）：演出向它倾斜，免得画面打赢、结算翻盘 */
    favored?: NavalSide | null;
    /** 是否历史/剧本模式（决定电脑放计走史实 1.8/0.2 还是乱斗名将 1.5/0.5） */
    isScriptMode?: boolean;
    /** 不限时，打到分出胜负（乱斗，2026-12-27 主人令） */
    noTimeLimit?: boolean;
    /** 乱斗遭遇按双方实际兵力折算船力，不给兵少的一方垫底。 */
    meleeEncounter?: boolean;
    /** 每方船数（含旗舰），缺省 10 */
    shipsPerSide?: number;
    /** 攻方摆在右边（跟随军团在守方时，让跟随的舰队在左边） */
    attackerRight?: boolean;
    /** 真实海陆：这一点是不是水（海战摆在战略地图真实海面上，船要绕开陆地）。不给 = 全是水 */
    isWater?: (x: number, y: number) => boolean;
    /** 史载风向（八方位；传入时直接锁定开场风向） */
    windCode?: NavalWindCode | null;
    /** 史载天气（传入时开场即应用该天气影响） */
    weatherKind?: NavalWeatherKind | null;
    /** 史实夜战：场面开夜幕 */
    isNightBattle?: boolean;
}

export interface NavalResult {
    winner: NavalSide;
    /** 胜方剩余船力占开战时的比例（0..1），用来折算战后兵力 */
    winnerStrength: number;
    loserStrength: number;
}

/** mulberry32：同一个种子同一场仗，可复现 */
function makeRng(seed: string): () => number {
    let h = 1779033703 ^ seed.length;
    for (let i = 0; i < seed.length; i++) {
        h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
        h = (h << 13) | (h >>> 19);
    }
    let a = h >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function angDiff(a: number, b: number): number {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
}

/** 风向（风往哪吹，屏幕数学角）→ 中文风名（风从哪来） */
export function windName(windAng: number): string {
    // 风从 windAng+π 方向来；屏幕上方 = 北
    const from = windAng + Math.PI;
    const deg = ((Math.atan2(Math.cos(from), -Math.sin(from)) * 180 / Math.PI) + 360) % 360; // 北=0 顺时针
    const names = ['北风', '东北风', '东风', '东南风', '南风', '西南风', '西风', '西北风'];
    return names[Math.round(deg / 45) % 8];
}

export class NavalBattleSim {
    public readonly ships: NavalShip[] = [];
    public readonly projectiles: NavalProjectile[] = [];
    public time = 0;
    /** 风往哪吹（屏幕数学角） */
    public windAng: number;
    public windStrength: number;
    public phase: NavalPhase = 'approach';
    public routSide: NavalSide | null = null;
    private noTimeLimit = false;
    public routAt = 0;
    public result: NavalResult | null = null;
    protected events: NavalEvent[] = [];
    protected readonly rng: () => number;
    protected windShiftAt: number;
    protected windShifted = false;
    protected lastDt = 0;
    protected order: number[] = [];
    protected readonly isWater: (x: number, y: number) => boolean;
    public weatherKind: NavalWeatherKind | null = null;
    public weatherStrength = 0;
    /** 当前天气折算后的乘数（强度插值后） */
    protected wx: WeatherEffect = NO_WEATHER;
    /** 风由天气接管：不再随机转风 */
    protected windLocked = false;
    protected readonly attackerRight: boolean;
    protected readonly initHp: Record<NavalSide, number> = { attacker: 0, defender: 0 };
    /** 开战船力（战斗面板兵力按它折算：伏兵船、回血、夺船都会让兵力涨过开战数，同陆战按人头算） */
    public getInitialHull(side: NavalSide): number { return this.initHp[side]; }
    protected readonly isScriptMode: boolean;
    protected readonly favored: NavalSide | null;
    protected readonly isFamous: Record<NavalSide, boolean>;
    public readonly skillFrenzyTimer: Record<NavalSide, number> = { attacker: 0, defender: 0 };
    public readonly skillShieldTimer: Record<NavalSide, number> = { attacker: 0, defender: 0 };
    public readonly skillPanicTimer: Record<NavalSide, number> = { attacker: 0, defender: 0 };
    /** 【混】敌方每秒掉血比例（占各船满血） */
    protected readonly skillPanicBleedRate: Record<NavalSide, number> = { attacker: 0, defender: 0 };
    protected readonly fleets: Record<NavalSide, NavalFleetInit>;
    private readonly hasGeneral: Record<NavalSide, boolean>;
    public readonly skillGauge: Record<NavalSide, number> = { attacker: 0, defender: 0 };
    public readonly skillRateMult: Record<NavalSide, number> = { attacker: 1, defender: 1 };
    public readonly skillRatePerSec: Record<NavalSide, number> = { attacker: 6.25, defender: 6.25 };
    public readonly queuedSkill: Record<NavalSide, TacticalSixSet | null> = { attacker: null, defender: null };
    public readonly lastCastSkill: Record<NavalSide, TacticalSixSet | null> = { attacker: null, defender: null };
    public readonly skillCastSeq: Record<NavalSide, number> = { attacker: 0, defender: 0 };
    public readonly skillAnsweredSeq: Record<NavalSide, number> = { attacker: 0, defender: 0 };
    protected readonly generalIds: Record<NavalSide, string | null>;
    protected readonly recentCastSkills: Record<NavalSide, TacticalSixSet[]> = { attacker: [], defender: [] };
    protected readonly plannedSkill: Record<NavalSide, { key: string; six: TacticalSixSet } | null> = { attacker: null, defender: null };
    protected skillCastCooldown = 0;
    /** 绝地反击冷却（场景秒） */
    protected rallyCd = 0;
    protected readonly mult: Record<NavalSide, { hp: number; dmg: number }>;
    protected readonly initCount: Record<NavalSide, number> = { attacker: 0, defender: 0 };
    /** 溃散后最多再演几秒收场 */
    protected get routEndDelay(): number { return ROUT_END_DELAY; }

    constructor(init: NavalSimInit) {
        this.rng = makeRng(init.seed || 'naval');
        this.isWater = init.isWater ?? (() => true);
        this.attackerRight = !!init.attackerRight;
        this.isScriptMode = !!init.isScriptMode;
        this.favored = init.favored ?? null;
        this.fleets = { attacker: init.attacker, defender: init.defender };
        this.generalIds = {
            attacker: init.attacker.generalId ?? null,
            defender: init.defender.generalId ?? null,
        };
        const profA = this.generalIds.attacker ? getGeneralProfile(this.generalIds.attacker) : null;
        const profD = this.generalIds.defender ? getGeneralProfile(this.generalIds.defender) : null;
        this.isFamous = {
            attacker: profA ? profA.tier === 'famous' : !!init.attacker.isFamous,
            defender: profD ? profD.tier === 'famous' : !!init.defender.isFamous,
        };
        const led = (f: NavalFleetInit): boolean => !!(f.generalId || f.hasGeneral || f.isFamous);
        this.hasGeneral = { attacker: led(init.attacker), defender: led(init.defender) };
        const BASE_RATE = 100 / SCENE13_SKILL_FILL_SEC;
        for (const s of ['attacker', 'defender'] as const) {
            const sideInit = init[s];
            // 与陆战一致：普将按基准充槽（名将 ×1.25、精锐按档另乘）；没有武将的一方不集气，见 generalAfield
            const genMult = this.isFamous[s] ? 1.25 : 1.0;
            const tier = sideInit.eliteTier;
            const eliteMult = (tier != null && ELITE_RATE_MULTS[tier] !== undefined) ? ELITE_RATE_MULTS[tier] : 1.0;
            // 🔴 [2026-12-01] 历史模式充槽双方 1:1（HIST_WIN_MULT＝HIST_LOSE_MULT＝1），倾斜只放在六计效果上
            const histMult = this.isScriptMode && this.favored !== null ? (this.favored === s ? HIST_WIN_MULT : HIST_LOSE_MULT) : 1;
            this.skillRateMult[s] = +(genMult * eliteMult * histMult).toFixed(2);
            this.skillRatePerSec[s] = BASE_RATE * genMult * eliteMult * histMult;
        }
        const r = this.rng;
        // 风：若有史载风向则优先按史实，否则大致横吹战场
        const WIND_CODE_ANG: Record<NavalWindCode, number> = {
            N: Math.PI / 2,
            NE: (3 * Math.PI) / 4,
            E: Math.PI,
            SE: (-3 * Math.PI) / 4,
            S: -Math.PI / 2,
            SW: -Math.PI / 4,
            W: 0,
            NW: Math.PI / 4,
        };
        if (init.windCode && WIND_CODE_ANG[init.windCode] !== undefined) {
            this.windAng = WIND_CODE_ANG[init.windCode];
            this.windStrength = 0.85;
            this.windShiftAt = Infinity;
        } else {
            this.windAng = (r() < 0.5 ? -Math.PI / 2 : Math.PI / 2) + (r() - 0.5) * 1.6;
            this.windStrength = 0.55 + r() * 0.45;
            this.windShiftAt = 38 + r() * 45;
            if (r() < 0.4) this.windShiftAt = Infinity;   // 六成场次中途转风
        }
        if (init.weatherKind) {
            this.setWeather(init.weatherKind, 1.0);
        }

        this.noTimeLimit = init.noTimeLimit === true;

        // 兵力 → 船体 / 火力乘区：总战力 ∝ 兵力比（hp × dmg 各取平方根）
        const ta = Math.max(1, init.attacker.troops);
        const td = Math.max(1, init.defender.troops);
        const avg = (ta + td) / 2;
        const clamp = (v: number) => init.meleeEncounter ? v : Math.max(0.45, Math.min(2.0, v));
        this.mult = {
            attacker: { hp: clamp(Math.sqrt(ta / avg)), dmg: clamp(Math.sqrt(ta / avg)) },
            defender: { hp: clamp(Math.sqrt(td / avg)), dmg: clamp(Math.sqrt(td / avg)) },
        };
        // 🔴 [2026-11-16 主人令「与陆战一致，只 + 六计倍率」] 史实胜方不再额外加船体 / 火力，只靠六计效果倍率（computeSixMult）
        const n = Math.max(4, Math.min(10, init.shipsPerSide ?? 10));
        this.spawnFleet('attacker', init.attacker, n);
        this.spawnFleet('defender', init.defender, n);
    }

    protected spawnFleet(side: NavalSide, fleet: NavalFleetInit, n: number): void {
        const onLeft = (side === 'attacker') !== this.attackerRight;
        const dirX = onLeft ? 1 : -1;
        // 本方「右翼」：面向敌方时顺时针一侧（heading=0 → +y；heading=π → −y）
        const rightY = onLeft ? 1 : -1;
        const baseX = onLeft ? 560 : NAVAL_WORLD_W - 560;
        const cy = NAVAL_WORLD_H / 2;
        const heading = onLeft ? 0 : Math.PI;
        const jx = () => (this.rng() - 0.5) * 28;
        const jy = () => (this.rng() - 0.5) * 28;
        const keyOf = (role: 'front' | 'main' | 'back') => fleet.rowShipKeys?.[role] ?? fleet.shipKey;
        const mk = (role: NavalRole, x0: number, y0: number, key: string): void => {
            this.makeShip(side, role, x0, y0, key, heading, 1);
        };
        // 帝国 → 双列纵队；古典/封建/城堡/缺省 → 横队
        if (fleet.era === 'imperial') {
            this.spawnColumnFleet(n, fleet, baseX, cy, dirX, rightY, jx, jy, keyOf, mk);
        } else {
            this.spawnAbreastFleet(n, fleet, baseX, cy, dirX, rightY, jx, jy, keyOf, mk);
        }
        let hpSum = 0;
        for (const s of this.ships) if (s.side === side) hpSum += s.maxHp;
        this.initHp[side] = hpSum;
        this.initCount[side] = n;
        this.captureFormOffsets(side);
        this.assignRepShip(side);
    }

    /** 本方交战阵：imperial → 纵队，其余 → 横队 */
    protected formOf(side: NavalSide): 'abreast' | 'column' {
        return this.fleets[side].era === 'imperial' ? 'column' : 'abreast';
    }

    /** 记下开局相对质心的阵位，接敌前用来拉回队形 */
    protected captureFormOffsets(side: NavalSide): void {
        const c = this.centroid(side);
        if (!c) return;
        for (const s of this.ships) {
            if (s.side !== side || s.state !== 'alive') continue;
            s.formOx = s.x - c.x;
            s.formOy = s.y - c.y;
        }
    }

    /**
     * 横队（line abreast）：一线船头对敌 + 少量预备 + 旗舰中军略后偏右翼。
     * 桨帆撞角/接舷主战期标准交战阵。
     */
    protected spawnAbreastFleet(
        n: number,
        fleet: NavalFleetInit,
        baseX: number,
        cy: number,
        dirX: number,
        rightY: number,
        jx: () => number,
        jy: () => number,
        keyOf: (role: 'front' | 'main' | 'back') => string,
        mk: (role: NavalRole, x0: number, y0: number, key: string) => void,
    ): void {
        const escorts = n - 1;
        const reserveN = escorts >= 8 ? 2 : escorts >= 5 ? 1 : 0;
        const lineN = Math.max(0, escorts - reserveN);
        const LINE_GAP = 210;
        const LINE_DX = 210;
        const RESERVE_BACK = 200;
        const FLAG_BACK = 320;
        for (let k = 0; k < lineN; k++) {
            const t = k - (lineN - 1) / 2;
            // 两翼偏前排角色（撞角优先），中段标 main，便于现有 AI 射程偏好仍有区分
            const role: NavalRole = Math.abs(t) <= 0.55 && lineN >= 5 ? 'main' : 'front';
            mk(role, baseX + LINE_DX * dirX + jx(), cy + t * LINE_GAP + jy(), keyOf(role === 'main' ? 'main' : 'front'));
        }
        for (let k = 0; k < reserveN; k++) {
            const t = reserveN === 1 ? 0 : k - (reserveN - 1) / 2;
            mk('back', baseX + (LINE_DX - RESERVE_BACK) * dirX + jx(), cy + t * LINE_GAP * 0.85 + jy(), keyOf('back'));
        }
        // 旗舰：一线中军略后，并略偏右翼（史籍统帅常居右/中）
        mk('flag', baseX + (LINE_DX - FLAG_BACK) * dirX, cy + LINE_GAP * 0.55 * rightY, fleet.flagShipKey ?? fleet.shipKey);
    }

    /**
     * 双列纵队（line ahead / DE Column）：两船宽、沿进军轴列开，旗舰居中段右列。
     * 帝国舷炮/风帆战列交战阵；双列控制纵深，避免与对方舰队开局重叠。
     */
    protected spawnColumnFleet(
        n: number,
        fleet: NavalFleetInit,
        baseX: number,
        cy: number,
        dirX: number,
        rightY: number,
        jx: () => number,
        jy: () => number,
        keyOf: (role: 'front' | 'main' | 'back') => string,
        mk: (role: NavalRole, x0: number, y0: number, key: string) => void,
    ): void {
        const FILE_GAP = 200;
        const RANK_GAP = 175;
        const VAN_DX = 210;
        const ranks = Math.ceil(n / 2);
        const flagRank = Math.floor((ranks - 1) / 2);
        let placed = 0;
        for (let r = 0; r < ranks; r++) {
            const inRank = Math.min(2, n - placed);
            for (let f = 0; f < inRank; f++) {
                // f=0 左列、f=1 右列（相对本方朝向：右列 = +rightY）
                const y = cy + (f === 0 ? -0.5 : 0.5) * FILE_GAP * rightY + jy() * 0.4;
                const x = baseX + (VAN_DX - r * RANK_GAP) * dirX + jx();
                const isFlag = r === flagRank && f === 1;
                if (isFlag) {
                    mk('flag', x, cy + 0.5 * FILE_GAP * rightY, fleet.flagShipKey ?? fleet.shipKey);
                } else {
                    const frac = ranks <= 1 ? 0 : r / (ranks - 1);
                    const role: NavalRole = frac < 0.34 ? 'front' : frac < 0.67 ? 'main' : 'back';
                    mk(role, x, y, keyOf(role));
                }
                placed++;
            }
        }
    }

    /** 这种船吃到本方哪些科技：DE 原表点名加给它的部分连乘（见 NavalShipTechs.generated） */
    protected techMulOf(side: NavalSide, key: string): { arrow: number; heavy: number; range: number; speed: number; hp: number } {
        const out = { arrow: 1, heavy: 1, range: 1, speed: 1, hp: 1 };
        for (const name of this.fleets[side].techs ?? []) {
            const e = NAVAL_SHIP_TECH_EFFECTS[name]?.[key];
            if (!e) continue;
            out.arrow *= e.arrowDmg ?? 1;
            out.heavy *= e.heavyDmg ?? 1;
            out.range *= e.range ?? 1;
            out.speed *= e.speed ?? 1;
            out.hp *= e.hp ?? 1;
        }
        return out;
    }

    /** 造一艘船（开局列阵与【敌】伏兵船共用）。hpScale：伏兵船按补兵量缩小船体与船员 */
    protected makeShip(side: NavalSide, role: NavalRole, x0: number, y0: number, key: string, heading: number, hpScale: number): NavalShip {
        const fleet = this.fleets[side];
        const m = this.mult[side];
        const { x, y } = this.nearestWater(x0, y0);
        const isFlag = role === 'flag';
        const de = getNavalDeStats(key);
        const tech = this.techMulOf(side, key);
        const mass = getNavalShipMass(key) * (isFlag ? 1.25 : 1);
        const hp = de.hp * (isFlag ? 1.55 : 1.15) * m.hp * tech.hp * hpScale;
        const crew = (isFlag ? 140 : 100) * m.hp * hpScale;
        const ship: NavalShip = {
            id: this.ships.length, side, origSide: side, role, shipKey: key, factionId: fleet.factionId,
            x, y, heading, speed: BASE_SPEED * 0.6, speedMul: de.speed / NAVAL_SPEED_DIV * tech.speed, mass, radius: isFlag ? FLAG_R : SHIP_R,
            hp, maxHp: hp, crew, maxCrew: crew,
            weapons: getNavalWeapons(key, fleet.factionId),
            cooldowns: {},
            targetId: null, state: 'alive', sinkAt: 0, burnT: 0, boardingWith: null, boardCd: 0, ramCd: 0,
            captured: false, routing: false, lastFireAt: -9, lastHitAt: -9,
            orbitSign: this.rng() < 0.5 ? 1 : -1,
            shoreEsc: heading, shoreEscUntil: -1,
            trail: [], trailAcc: 0,
            tech: { arrow: tech.arrow, heavy: tech.heavy, range: tech.range },
            healPerSec: 0, healTo: 0, defectInvulnT: 0, panicAng: heading, panicTurnT: 0,
            formOx: 0, formOy: 0,
        };
        // 错开冷却，别全队同一帧齐射
        for (const w of ship.weapons) if (w !== 'ram') ship.cooldowns[w] = this.rng() * WEAPON_SPECS[w].cooldown;
        this.ships.push(ship);
        this.order.push(ship.id);
        return ship;
    }

    /** 为指定阵营选定/补位一名代表船（乱入者或维序者）：优先中排居中护航船，其次前后排，最后旗舰 */
    public assignRepShip(side: NavalSide): NavalShip | null {
        const intruderSide: NavalSide = this.attackerRight ? 'defender' : 'attacker';
        const repRole: NavalRepRole = side === intruderSide ? 'intruder' : 'keeper';
        const existing = this.ships.find((s) => s.repRole === repRole && s.side === side && s.state === 'alive');
        if (existing) return existing;
        for (const s of this.ships) {
            if (s.repRole === repRole) s.repRole = undefined;
        }
        const cy = NAVAL_WORLD_H / 2;
        const pool = this.ships.filter((s) => s.side === side && s.state === 'alive');
        if (pool.length === 0) return null;
        // 优先由高耐久的旗舰担任乱入者/维序者，旗舰沉没前绝不轻易阵亡或频繁换船
        const rank = (r: NavalRole) => (r === 'flag' ? 0 : r === 'main' ? 1 : r === 'front' ? 2 : 3);
        pool.sort((a, b) => rank(a.role) - rank(b.role) || Math.abs(a.y - cy) - Math.abs(b.y - cy));
        pool[0].repRole = repRole;
        return pool[0];
    }

    /** 就近找水面（出生点压在陆地上时用） */
    protected nearestWater(x: number, y: number): { x: number; y: number } {
        if (this.isWater(x, y)) return { x, y };
        for (let r = 40; r <= 900; r += 40) {
            for (let k = 0; k < 16; k++) {
                const a = k * Math.PI / 8;
                const nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r;
                if (this.isWater(nx, ny)) return { x: nx, y: ny };
            }
        }
        return { x, y };
    }

    /** 沿某航向往前看：近、中、远三处都是水才算走得通 */
    protected clearAhead(x: number, y: number, ang: number): boolean {
        const c = Math.cos(ang), sn = Math.sin(ang);
        return this.isWater(x + c * 36, y + sn * 36)
            && this.isWater(x + c * 96, y + sn * 96)
            && this.isWater(x + c * 180, y + sn * 180);
    }

    /** 设天气（null = 晴）。强度 0..1；只改乘数，不发事件（播报由画面层负责） */
    public setWeather(kind: NavalWeatherKind | string | null, strength: number): void {
        const k = kind && (kind in WEATHER_EFFECTS) ? kind as NavalWeatherKind : null;
        const st = k ? Math.max(0, Math.min(1, strength)) : 0;
        this.weatherKind = k;
        this.weatherStrength = st;
        if (!k) { this.wx = NO_WEATHER; return; }
        const e = WEATHER_EFFECTS[k];
        const lerp = (v: number) => 1 + (v - 1) * st;
        this.wx = { speed: lerp(e.speed), range: lerp(e.range), acc: lerp(e.acc), ignite: lerp(e.ignite), burnOut: lerp(e.burnOut), wind: e.wind * st };
        if (this.wx.wind > this.windStrength) this.windStrength = Math.min(1, this.wx.wind);
    }

    /**
     * 风由天气接管：雨雪往哪边斜飘，风就往哪边吹（xSign：+1 往右、−1 往左）。
     * 方向变了（左右翻转）发一次转风事件；接管后不再随机转风。
     */
    public setWindFromWeather(xSign: number): void {
        if (!xSign) return;
        this.windLocked = true;
        if (Math.sign(Math.cos(this.windAng)) === Math.sign(xSign)) return;
        this.windAng = Math.PI - this.windAng;
        this.events.push({ type: 'windShift', windward: this.windwardSide() });
    }

    /** 取走本帧事件（画面层播特效 / 音效 / 播报） */
    public drainEvents(): NavalEvent[] {
        const e = this.events;
        this.events = [];
        return e;
    }

    /** 溃散船移动中的不透明度（1 → 0）：先全速撤离 ROUT_FADE_DELAY，再在 ROUT_FADE_DUR 内渐隐消失 */
    public routAlpha(s: NavalShip): number {
        if (!s.routing || s.state !== 'alive') return 1;
        const el = Math.max(0, this.time - this.routAt);
        if (el <= ROUT_FADE_DELAY) return 1;
        return Math.max(0, 1 - (el - ROUT_FADE_DELAY) / ROUT_FADE_DUR);
    }

    public getShip(id: number | null): NavalShip | undefined {
        return id === null ? undefined : this.ships[id];
    }

    public isActive(s: NavalShip): boolean {
        return s.state === 'alive';
    }

    public countAlive(side: NavalSide): number {
        let c = 0;
        for (const s of this.ships) if (s.side === side && s.state === 'alive') c++;
        return c;
    }

    public flagship(side: NavalSide): NavalShip | undefined {
        return this.ships.find((s) => s.role === 'flag' && s.origSide === side);
    }

    /**
     * 有武将在阵：他的旗舰还在本方手里、没沉没逃。集气、放计、名将压制都看它。
     * 🔴 [2026-12-30 主人「同意，海战也照这条改」] 与陆战主将队打光同一条：旗舰沉了或被夺，武将就下阵，不能再放武将技。海战每方只有一员武将，没有人可换。
     */
    public generalAfield(side: NavalSide): boolean {
        return this.hasGeneral[side] && this.ships.some((s) => s.role === 'flag' && s.side === side && s.state === 'alive');
    }

    /** 上风方：风从它那边吹向对方 */
    public windwardSide(): NavalSide | null {
        const ca = this.centroid('attacker');
        const cd = this.centroid('defender');
        if (!ca || !cd) return null;
        const wx = Math.cos(this.windAng), wy = Math.sin(this.windAng);
        const d = (cd.x - ca.x) * wx + (cd.y - ca.y) * wy;   // >0：风从攻方吹向守方
        const len = Math.hypot(cd.x - ca.x, cd.y - ca.y) || 1;
        if (Math.abs(d / len) < 0.25) return null;
        return d > 0 ? 'attacker' : 'defender';
    }

    public centroid(side: NavalSide): { x: number; y: number } | null {
        let x = 0, y = 0, c = 0;
        for (const s of this.ships) if (s.side === side && s.state === 'alive') { x += s.x; y += s.y; c++; }
        return c ? { x: x / c, y: y / c } : null;
    }

    public step(dt: number): void {
        if (this.result) return;
        dt = Math.min(dt, 0.1);
        this.lastDt = dt;
        this.time += dt;
        this.updateWind();
        const windward = this.windwardSide();
        // 每帧打乱结算顺序：固定先攻后守会让先动的一方占便宜（同兵同船实测攻方多赢一成多）
        const order = this.order;
        for (let i = order.length - 1; i > 0; i--) {
            const j = Math.floor(this.rng() * (i + 1));
            const tmp = order[i]; order[i] = order[j]; order[j] = tmp;
        }
        for (const idx of order) {
            const s = this.ships[idx];
            if (s.state === 'sinking') {
                if (this.time - s.sinkAt > 6) s.state = 'sunk';
                continue;
            }
            if (s.state !== 'alive') continue;
            this.updateBurn(s, dt, windward);
            if (s.state !== 'alive') continue;
            if (s.boardingWith !== null) {
                this.updateBoarding(s, dt);
                continue;
            }
            this.pickTarget(s);
            this.steer(s, dt);
            this.fireWeapons(s, dt, windward);
            if (s.ramCd > 0) s.ramCd -= dt;
            if (s.boardCd > 0) s.boardCd -= dt;
        }
        this.resolveContacts();
        this.updateProjectiles(dt);
        this.stepSixSkills(dt);
        this.stepSkillShips(dt);
        this.updatePhase();
        this.assignRepShip('attacker');
        this.assignRepShip('defender');
        this.checkEnd();
    }

    /** 历史模式赢家 1.8 / 输家 0.2；乱斗模式名将 1.5 / 普将 0.5 */
    public computeSixMult(side: NavalSide): number {
        if (this.isScriptMode && this.favored !== null) {
            return this.favored === side ? HIST_SIX_WIN : HIST_SIX_LOSE;
        }
        const opp: NavalSide = side === 'attacker' ? 'defender' : 'attacker';
        const oppFamous = this.isFamous[opp] && this.generalAfield(opp);   // 对方名将不在阵上，压不住这一计
        if (this.isFamous[side] !== oppFamous) {
            return this.isFamous[side] ? 1.5 : 0.5;
        }
        return 1.0;
    }

    public castSixSkill(side: NavalSide, six: TacticalSixSet): { mult: number; x: number; y: number } {
        const opp: NavalSide = side === 'attacker' ? 'defender' : 'attacker';
        const mult = this.computeSixMult(side);
        const allies = this.ships.filter((s) => s.side === side && s.state === 'alive');
        const enemies = this.ships.filter((s) => s.side === opp && s.state === 'alive');
        const rep = allies.find((s) => s.repRole) ?? allies.find((s) => s.role === 'flag') ?? allies[0];
        /** 即时三计实际落到的船（敌＝新驶入的伏兵船、并＝倒戈船、败＝被打的船），画面层按它出动画 */
        let hitShipIds: number[] = [];

        if (six === 'gongzhan') {
            this.skillFrenzyTimer[side] = SIX_SEC * mult;
        } else if (six === 'shengzhan') {
            const shieldSec = SIX_SEC * mult;
            this.skillShieldTimer[side] = shieldSec;
            this.skillPanicTimer[side] = 0;
            let living = 0;
            for (const s of allies) living += Math.max(0, s.hp);
            const baseHealFrac = Math.min(1.0, Math.max(0.15, (this.initHp[side] * SIX_FRAC) / Math.max(1, living)));
            const totalHealFrac = Math.min(1.5, baseHealFrac * mult);
            for (const s of allies) {
                const to = Math.max(s.maxHp, s.hp + s.maxHp * totalHealFrac);
                s.healTo = to;
                s.healPerSec = Math.max(0, (to - s.hp) / shieldSec);
                s.crew = Math.min(s.maxCrew, s.crew + s.maxCrew * totalHealFrac);
            }
        } else if (six === 'dizhan') {
            hitShipIds = this.spawnAmbush(side, this.initHp[side] * SIX_FRAC * mult);
        } else if (six === 'hunzhan') {
            let living = 0;
            for (const e of enemies) living += Math.max(0, e.hp);
            const baseBleedFrac = Math.min(1.0, Math.max(0.10, (this.initHp[opp] * SIX_FRAC) / Math.max(1, living)));
            this.skillPanicBleedRate[opp] = baseBleedFrac / SIX_SEC;
            this.skillPanicTimer[opp] = SIX_SEC * mult;
            this.skillFrenzyTimer[opp] = 0;
            this.skillShieldTimer[opp] = 0;
            for (const e of enemies) {
                e.healPerSec = 0;
                e.panicTurnT = 0;
                this.breakBoarding(e);
            }
        } else if (six === 'bingzhan') {
            hitShipIds = this.defectShips(side, opp, this.initHp[opp] * SIX_FRAC * mult);
        } else if (six === 'baizhan') {
            hitShipIds = this.strikeShips(opp, this.initHp[opp] * SIX_FRAC * mult);
        }
        // 大特效落点与陆战一致：敌/并/败落在受计目标船中心，混落在敌舰重心，攻/胜落在本舰重心
        const hitShips = hitShipIds.map((id) => this.getShip(id)).filter((s): s is NavalShip => !!s);
        const focusList = (six === 'dizhan' || six === 'bingzhan' || six === 'baizhan') && hitShips.length
            ? hitShips
            : (six === 'hunzhan' || six === 'bingzhan' || six === 'baizhan')
                ? enemies
                : allies;
        let x = rep ? rep.x : NAVAL_WORLD_W / 2;
        let y = rep ? rep.y : NAVAL_WORLD_H / 2;
        if (focusList.length > 0) {
            x = focusList.reduce((acc, s) => acc + s.x, 0) / focusList.length;
            y = focusList.reduce((acc, s) => acc + s.y, 0) / focusList.length;
        }
        // 两计不许同时放（同陆战）
        this.skillCastCooldown = SKILL_CAST_GAP_SEC;

        this.lastCastSkill[side] = six;
        this.recentCastSkills[side].push(six);
        if (this.recentCastSkills[side].length > 3) this.recentCastSkills[side].shift();
        this.skillCastSeq[side]++;
        this.skillAnsweredSeq[side] = this.skillCastSeq[opp];
        this.plannedSkill[side] = null;
        this.events.push({ type: 'sixSkill', side, six, mult, x, y, hitShipIds });
        return { mult, x, y };
    }

    /** 敌方受六计的船按「随机一排 → 其余排 → 旗舰最后」排队；同排内船力小的在前（好整艘处理） */
    protected sixVictims(opp: NavalSide, skipInvuln: boolean): NavalShip[] {
        const list = this.ships.filter((s) => s.side === opp && s.state === 'alive' && !(skipInvuln && s.defectInvulnT > 0));
        const rows = (['front', 'main', 'back'] as const).filter((r) => list.some((s) => s.role === r));
        const first = rows.length ? rows[Math.floor(this.rng() * rows.length)] : null;
        const rank = (s: NavalShip) => (s.role === 'flag' ? 2 : s.role === first ? 0 : 1);
        return list.sort((a, b) => rank(a) - rank(b) || a.hp - b.hp);
    }

    protected breakBoarding(s: NavalShip): void {
        const partner = this.getShip(s.boardingWith);
        if (partner && partner.boardingWith === s.id) partner.boardingWith = null;
        s.boardingWith = null;
    }

    /**
     * 【敌】伏兵船：补 quota 船力。
     * 🔴 [2026-11-20 主人令「海战的敌战计，援军要从屏幕边缘杀出」]
     * 沿敌阵斜后翼把出生点推到战场外沿（屏边观感），再朝敌阵中心冲入；
     * 不再用旧的「敌阵旁 380/420」近距刷船。不复制唯一旗舰模。
     */
    protected spawnAmbush(side: NavalSide, quota: number): number[] {
        const opp: NavalSide = side === 'attacker' ? 'defender' : 'attacker';
        const fleet = this.fleets[side];
        const keys = [fleet.rowShipKeys?.main, fleet.rowShipKeys?.front, fleet.rowShipKeys?.back, fleet.shipKey]
            .filter((k): k is string => !!k);
        const key = keys.reduce((a, b) => (getNavalDeStats(b).hp > getNavalDeStats(a).hp ? b : a), keys[0]);
        const fullHp = getNavalDeStats(key).hp * 1.15 * this.mult[side].hp * this.techMulOf(side, key).hp;
        const k = Math.max(1, Math.min(4, Math.ceil(quota / Math.max(1, fullHp))));
        const scale = Math.min(1, quota / k / Math.max(1, fullHp));
        const ec = this.centroid(opp) ?? { x: NAVAL_WORLD_W / 2, y: NAVAL_WORLD_H / 2 };
        const oc = this.centroid(side) ?? { x: ec.x - 1, y: ec.y };
        const L = Math.hypot(ec.x - oc.x, ec.y - oc.y) || 1;
        // 本方进攻方向（指向敌阵）与侧向；斜后翼 = 45°/135°（与陆战 ambushFlankAnchors 同口径）
        const advX = (ec.x - oc.x) / L;
        const advY = (ec.y - oc.y) / L;
        const sideX = -advY;
        const sideY = advX;
        const R2 = Math.SQRT1_2;
        const EDGE_INSET = 60;
        const FLANK_GAP = 140;
        const edgeDist = (sign: 1 | -1): number => {
            const dx = (advX + sideX * sign) * R2;
            const dy = (advY + sideY * sign) * R2;
            const e = this.pointOnWorldEdge(ec.x, ec.y, dx, dy, EDGE_INSET);
            return Math.hypot(e.x - ec.x, e.y - ec.y);
        };
        const dL = edgeDist(-1);
        const dR = edgeDist(1);
        const sign: 1 | -1 = Math.abs(dL - dR) > 80
            ? (dL > dR ? -1 : 1)
            : (this.rng() < 0.5 ? -1 : 1);
        const diagX = (advX + sideX * sign) * R2;
        const diagY = (advY + sideY * sign) * R2;
        const colX = (advX - sideX * sign) * R2;
        const colY = (advY - sideY * sign) * R2;
        const edge = this.pointOnWorldEdge(ec.x, ec.y, diagX, diagY, EDGE_INSET);
        const ids: number[] = [];
        for (let i = 0; i < k; i++) {
            const along = (i - (k - 1) / 2) * FLANK_GAP;
            let px = edge.x + colX * along;
            let py = edge.y + colY * along;
            px = Math.max(EDGE_INSET, Math.min(NAVAL_WORLD_W - EDGE_INSET, px));
            py = Math.max(EDGE_INSET, Math.min(NAVAL_WORLD_H - EDGE_INSET, py));
            const ship = this.makeShip(side, 'main', px, py, key, Math.atan2(ec.y - py, ec.x - px), scale);
            ship.speed = BASE_SPEED * ship.speedMul;
            ship.routing = this.routSide === side;
            ids.push(ship.id);
        }
        return ids;
    }

    /** 从原点沿方向推到战场矩形外沿内侧（inset 像素），供伏兵从屏边杀入 */
    protected pointOnWorldEdge(ox: number, oy: number, dx: number, dy: number, inset: number): { x: number; y: number } {
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        let t = Infinity;
        if (ux > 1e-8) t = Math.min(t, (NAVAL_WORLD_W - inset - ox) / ux);
        else if (ux < -1e-8) t = Math.min(t, (inset - ox) / ux);
        if (uy > 1e-8) t = Math.min(t, (NAVAL_WORLD_H - inset - oy) / uy);
        else if (uy < -1e-8) t = Math.min(t, (inset - oy) / uy);
        if (!Number.isFinite(t) || t < 0) t = Math.max(NAVAL_WORLD_W, NAVAL_WORLD_H);
        return { x: ox + ux * t, y: oy + uy * t };
    }

    /** 【并】敌船倒戈：整艘能凑进 quota 的就换旗；凑不满一艘的零头从敌船身上转到本方最伤的船上 */
    protected defectShips(side: NavalSide, opp: NavalSide, quota: number): number[] {
        let left = quota;
        const ids: number[] = [];
        const victims = this.sixVictims(opp, true).filter((v) => !this.holdsFast(v));
        for (const v of victims) {
            if (left <= 0) break;
            if (v.hp <= left) {
                left -= v.hp;
                const wasFlag = v.role === 'flag';
                this.breakBoarding(v);
                v.side = side;
                v.factionId = this.fleets[side].factionId;
                v.captured = true;
                v.burnT = 0;
                v.targetId = null;
                v.healPerSec = 0;
                v.routing = this.routSide === side;
                v.defectInvulnT = DEFECT_INVULN_SEC;
                if (wasFlag) v.role = 'main';
                this.events.push({ type: 'capture', side, x: v.x, y: v.y, shipId: v.id, isFlag: wasFlag, defect: true });
                ids.push(v.id);
                if (wasFlag) this.startRout(opp, 'flag');
            }
        }
        if (left <= 0) return ids;
        const v = victims.find((x) => x.state === 'alive' && x.side === opp);
        if (!v) return ids;
        const take = Math.min(left, v.hp - 1);
        if (take <= 0) return ids;
        v.hp -= take;
        v.crew = Math.max(0, v.crew - v.maxCrew * (take / v.maxHp));
        v.lastHitAt = this.time;
        const mine = this.ships.filter((x) => x.side === side && x.state === 'alive')
            .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (mine) {
            mine.hp = Math.min(mine.maxHp, mine.hp + take);
        }
        if (ids.length === 0) ids.push(v.id);
        return ids;
    }

    /** 【败】直接歼灭敌方 quota 船力：先整艘打沉，剩下的零头打在下一艘身上 */
    protected strikeShips(opp: NavalSide, quota: number): number[] {
        let left = quota;
        const ids: number[] = [];
        for (const v of this.sixVictims(opp, false)) {
            if (left <= 0) break;
            ids.push(v.id);
            const take = Math.min(left, v.hp);
            left -= take;
            v.hp -= take;
            v.crew = Math.max(0, v.crew - v.maxCrew * (take / Math.max(1, v.maxHp)));
            v.lastHitAt = this.time;
            if (v.hp <= 0.5) this.sink(v);
        }
        return ids;
    }

    /** 六计在船上的持续效果：【胜】回血、【混】掉血、【并】倒戈无敌倒计时 */
    protected stepSkillShips(dt: number): void {
        for (const s of this.ships) {
            if (s.state !== 'alive') continue;
            if (s.defectInvulnT > 0) s.defectInvulnT = Math.max(0, s.defectInvulnT - dt);
            if (s.healPerSec > 0) {
                if (this.skillShieldTimer[s.side] > 0) s.hp = Math.min(s.healTo, s.hp + s.healPerSec * dt);
                else s.healPerSec = 0;
            }
            if (this.skillPanicTimer[s.side] > 0 && s.hp > s.maxHp * 0.01) {
                // 掉血本身不致死（同陆战：最多扣到一丝血，要被打才沉）
                s.hp = Math.max(s.maxHp * 0.01, s.hp - s.maxHp * this.skillPanicBleedRate[s.side] * dt * this.takenMul(s) / PANIC_TAKEN);
            }
        }
    }

    /** 受伤倍率：【胜】无敌 / 倒戈无敌 = 0，【混】×2.5 */
    protected takenMul(s: NavalShip): number {
        if (this.skillShieldTimer[s.side] > 0 || s.defectInvulnT > 0) return 0;
        return this.skillPanicTimer[s.side] > 0 ? PANIC_TAKEN : 1;
    }

    protected isPanicked(s: NavalShip): boolean {
        return this.skillPanicTimer[s.side] > 0 && !s.routing;
    }

    public setQueuedSkill(side: NavalSide, six: TacticalSixSet | null): void {
        if (this.skillRatePerSec[side] <= 0) return;
        this.queuedSkill[side] = this.queuedSkill[side] === six ? null : six;
    }

    public getAutoNextSkill(side: NavalSide): TacticalSixSet {
        const opp: NavalSide = side === 'attacker' ? 'defender' : 'attacker';
        let myHp = 0, foeHp = 0;
        for (const s of this.ships) {
            if (s.state !== 'alive' && s.state !== 'fled') continue;
            if (s.side === side) myHp += Math.max(0, s.hp);
            else foeHp += Math.max(0, s.hp);
        }
        const ratio = myHp / Math.max(1, foeHp);
        const stance: 'adv' | 'bal' | 'dis' = ratio >= 1.15 ? 'adv' : (ratio <= 0.85 ? 'dis' : 'bal');
        const last = this.lastCastSkill[side];
        const oppNew = this.skillCastSeq[opp] > this.skillAnsweredSeq[side] ? this.lastCastSkill[opp] : null;
        const key = `${stance}|${oppNew ?? '-'}|${this.skillCastSeq[opp]}|${this.skillCastSeq[side]}|${last ?? '-'}`;
        const cached = this.plannedSkill[side];
        if (cached && cached.key === key) return cached.six;

        const pool = SIX_POOL_BY_STANCE[stance];
        const recent = this.recentCastSkills[side];
        const oppLast = this.lastCastSkill[opp];
        const base = oppLast ?? last;
        let six: TacticalSixSet | undefined;
        if (base) {
            const myLast = recent[recent.length - 1] ?? null;
            const tiers: Array<(s: TacticalSixSet) => boolean> = [
                (s) => !recent.includes(s) && s !== oppLast,
                (s) => s !== myLast && s !== oppLast,
                (s) => s !== myLast,
            ];
            for (const ok of tiers) {
                let cur = SIX_CYCLE_NEXT[base];
                for (let i = 0; i < 6; i++, cur = SIX_CYCLE_NEXT[cur]) {
                    if (pool.includes(cur) && ok(cur)) { six = cur; break; }
                }
                if (six) break;
            }
        }
        if (!six) {
            const gid = this.generalIds[side];
            if (gid) {
                const profile = getGeneralProfile(gid);
                const isDef = side === 'defender';
                const sigId = stance === 'adv'
                    ? (isDef ? (profile?.defAdvantageSkillId ?? profile?.advantageSkillId) : (profile?.atkAdvantageSkillId ?? profile?.advantageSkillId))
                    : stance === 'dis'
                        ? (isDef ? (profile?.defDisadvantageSkillId ?? profile?.disadvantageSkillId) : (profile?.atkDisadvantageSkillId ?? profile?.disadvantageSkillId))
                        : (isDef ? (profile?.defBalanceSkillId ?? profile?.balanceSkillId ?? profile?.tacticalSkillId) : (profile?.atkBalanceSkillId ?? profile?.balanceSkillId ?? profile?.tacticalSkillId));
                const entry = sigId ? TACTICAL_SKILL_ENTRIES_V1.find((e) => e.id === sigId) : undefined;
                const sig = entry ? EFFECT_TO_SIX_SET[entry.baseEffect] : undefined;
                if (sig && sig !== last && pool.includes(sig)) six = sig;
            }
        }
        if (!six) {
            const rest = pool.filter((s) => s !== last);
            six = rest[Math.floor(this.rng() * rest.length)] ?? pool[0];
        }
        this.plannedSkill[side] = { key, six };
        return six;
    }

    protected stepSixSkills(dt: number): void {
        for (const side of ['attacker', 'defender'] as const) {
            if (this.skillFrenzyTimer[side] > 0) this.skillFrenzyTimer[side] = Math.max(0, this.skillFrenzyTimer[side] - dt);
            if (this.skillShieldTimer[side] > 0) this.skillShieldTimer[side] = Math.max(0, this.skillShieldTimer[side] - dt);
            if (this.skillPanicTimer[side] > 0) this.skillPanicTimer[side] = Math.max(0, this.skillPanicTimer[side] - dt);
        }
        if (this.skillCastCooldown > 0) this.skillCastCooldown = Math.max(0, this.skillCastCooldown - dt);
        if (this.rallyCd > 0) this.rallyCd = Math.max(0, this.rallyCd - dt);
        if (this.routSide !== null) return;
        // 历史模式绝地反击：史实胜方船力落后到对方 0.8 倍 → 技能槽立刻充满
        if (this.isScriptMode && this.favored !== null && this.rallyCd <= 0 && this.phase !== 'approach' && this.generalAfield(this.favored)) {
            const fav = this.favored;
            const los: NavalSide = fav === 'attacker' ? 'defender' : 'attacker';
            let hf = 0, hl = 0;
            for (const s of this.ships) {
                if (s.state !== 'alive') continue;
                if (s.side === fav) hf += s.hp; else if (s.side === los) hl += s.hp;
            }
            if (hl > 0 && hf / hl < RALLY_RATIO) {
                this.skillGauge[fav] = 100;
                this.rallyCd = RALLY_GAP_SEC;
                this.events.push({ type: 'rally', side: fav });
            }
        }
        for (const side of ['attacker', 'defender'] as const) {
            if (this.skillRatePerSec[side] <= 0) continue;
            if (!this.generalAfield(side)) { this.skillGauge[side] = 0; this.queuedSkill[side] = null; continue; }
            this.skillGauge[side] = Math.min(100, this.skillGauge[side] + this.skillRatePerSec[side] * dt);
        }
        if (this.phase === 'approach' || this.skillCastCooldown > 0) return;
        for (const side of ['attacker', 'defender'] as const) {
            if (this.skillGauge[side] >= 100) {
                this.skillGauge[side] = 0;
                const manual = this.queuedSkill[side];
                this.queuedSkill[side] = null;
                const chosen = manual ?? this.getAutoNextSkill(side);
                this.castSixSkill(side, chosen);
                break;
            }
        }
    }

    protected updateWind(): void {
        if (this.windLocked || this.windShifted || this.time < this.windShiftAt) return;
        this.windShifted = true;
        this.windAng += (this.rng() < 0.5 ? 1 : -1) * (1.7 + this.rng() * 1.1);
        this.events.push({ type: 'windShift', windward: this.windwardSide() });
    }

    protected updateBurn(s: NavalShip, dt: number, windward: NavalSide | null): void {
        if (s.burnT <= 0) return;
        s.burnT -= dt * this.wx.burnOut;   // 雨雪天火灭得快
        this.damage(s, 1.7 * dt, 0.7 * dt, null);
        if (s.state !== 'alive') return;
        // 火往下风烧：下风的邻船更容易被引燃（火烧连营）
        const wx = Math.cos(this.windAng), wy = Math.sin(this.windAng);
        for (const o of this.ships) {
            if (o === s || o.state !== 'alive' || o.burnT > 0) continue;
            const dx = o.x - s.x, dy = o.y - s.y;
            const d = Math.hypot(dx, dy);
            if (d > 150) continue;
            const downwind = (dx * wx + dy * wy) / (d || 1);
            const p = (0.09 + Math.max(0, downwind) * 0.22 * this.windStrength) * (1 - d / 150) * dt * this.wx.ignite;
            if (this.rng() < p) this.ignite(o);
        }
        void windward;
    }

    protected ignite(s: NavalShip): void {
        if (s.state !== 'alive') return;
        const fresh = s.burnT <= 0;
        s.burnT = Math.max(s.burnT, 9 + this.rng() * 7);
        if (fresh) this.events.push({ type: 'ignite', side: s.side, x: s.x, y: s.y, shipId: s.id, isFlag: s.role === 'flag' });
    }

    protected pickTarget(s: NavalShip): void {
        const cur = this.getShip(s.targetId);
        if (cur && cur.state === 'alive' && cur.side !== s.side && this.rng() > 0.01) {
            // 正在打的目标太远了才换
            if (Math.hypot(cur.x - s.x, cur.y - s.y) < 700) return;
        }
        const column = this.formOf(s.side) === 'column';
        const hx = Math.cos(s.heading), hy = Math.sin(s.heading);
        let best: NavalShip | null = null;
        let bestScore = Infinity;
        for (const o of this.ships) {
            if (o.side === s.side || o.state !== 'alive') continue;
            let d = Math.hypot(o.x - s.x, o.y - s.y);
            // 横队：后排盯敌旗舰与带火船；纵队：略偏舷侧目标（点积≈0 更宜舷炮）
            if (!column && s.role === 'back' && o.role === 'flag') d *= 0.8;
            if (column && d > 1) {
                const ux = (o.x - s.x) / d, uy = (o.y - s.y) / d;
                const beam = 1 - Math.abs(hx * ux + hy * uy); // 0=正前方，1=正横
                d *= 1 - 0.22 * beam;
            }
            if (o.routing) d *= 1.15;
            if (o.burnT > 0) d *= 0.9;
            if (d < bestScore) { bestScore = d; best = o; }
        }
        s.targetId = best ? best.id : null;
    }

    protected maxRange(s: NavalShip): number {
        let r = 0;
        for (const w of s.weapons) if (w !== 'ram') r = Math.max(r, WEAPON_SPECS[w].range);
        // 海雾 / 暴雨看不远：射程缩短，远程船也只能往前凑
        return (r || 200) * this.wx.range * s.tech.range;
    }

    protected isMelee(s: NavalShip): boolean {
        if (s.routing) return false;
        // 纵队：舷侧射击为主，不船头冲撞（帝国战列线）
        if (this.formOf(s.side) === 'column') return false;
        // 横队：一线 / 带撞角的中军船头对敌（桨帆撞角·接舷）
        return s.role === 'front' || (s.weapons.includes('ram') && s.role === 'main');
    }

    protected steer(s: NavalShip, dt: number): void {
        const t = this.getShip(s.targetId);
        const column = this.formOf(s.side) === 'column';
        let desired = s.heading;
        let throttle = 1;
        if (this.isPanicked(s)) {
            // 【混】乱驶：不追敌，每隔 0.75–1.5 秒换个方向（同陆战乱走）
            s.panicTurnT -= dt;
            if (s.panicTurnT <= 0) {
                s.panicAng = s.heading + (this.rng() - 0.5) * 2.4;
                s.panicTurnT = 0.75 + this.rng() * 0.75;
            }
            desired = s.panicAng;
            throttle = PANIC_MOVE;
        } else if (s.routing) {
            // 溃逃：背离敌军中心，冲向最近的场边
            const enemy = this.centroid(s.side === 'attacker' ? 'defender' : 'attacker');
            if (enemy) desired = Math.atan2(s.y - enemy.y, s.x - enemy.x);
            throttle = 1.15;
        } else if (t) {
            const dx = t.x - s.x, dy = t.y - s.y;
            const d = Math.hypot(dx, dy);
            const toT = Math.atan2(dy, dx);
            if (this.isMelee(s)) {
                // 横队接敌前：先跟阵推进，进入近距再船头对冲
                if (this.phase === 'approach' && d > 420) {
                    const enemy = this.centroid(s.side === 'attacker' ? 'defender' : 'attacker');
                    desired = enemy ? Math.atan2(enemy.y - s.y, enemy.x - s.x) : toT;
                    throttle = 0.95;
                } else if (s.ramCd > 1.8 && d < 260) {
                    // 刚撞完进入冷却：先斜向脱离/绕弧拉开助跑距离，不贴脸顶牛
                    desired = toT + Math.PI - s.orbitSign * 0.85;
                    throttle = 1.05;
                } else {
                    // 冷却快好或已拉开距离：绕向敌船侧舷并加速冲刺猛撞
                    if (s.weapons.includes('ram') && d > 130 && d < 360) {
                        const flank = t.heading + s.orbitSign * Math.PI / 2;
                        const aimX = t.x + Math.cos(flank) * (t.radius * 0.65);
                        const aimY = t.y + Math.sin(flank) * (t.radius * 0.65);
                        desired = Math.atan2(aimY - s.y, aimX - s.x);
                    } else {
                        desired = toT;
                    }
                    if (s.ramCd <= 1.2 && d < 340 && Math.abs(angDiff(toT, s.heading)) < 0.55) {
                        throttle = 1.25;
                    }
                }
            } else {
                const pref = this.maxRange(s) * (column
                    ? (s.role === 'flag' ? 0.9 : 0.8)
                    : (s.role === 'back' || s.role === 'flag' ? 0.85 : 0.7));
                const tangent = toT + s.orbitSign * Math.PI / 2;
                if (d > pref * 1.15) desired = toT + s.orbitSign * (column ? 0.12 : 0.25);
                else if (d < pref * 0.75) desired = toT + Math.PI - s.orbitSign * (column ? 0.45 : 0.7);
                else desired = tangent;   // 进入射程：横过船身绕着打（舷侧对敌）
                // 纵队在射程带内更坚持舷侧航向与战列航速
                if (column && d <= pref * 1.15 && d >= pref * 0.7) {
                    desired = tangent;
                    throttle = 0.85;
                }
                // 旗舰：护航还多时压速（纵队略松，免得掉出战列）
                if (s.role === 'flag' && this.countAlive(s.side) > 5 && d < pref) {
                    throttle = column ? 0.78 : 0.6;
                }
            }
        } else {
            throttle = 0.3;
        }
        throttle *= this.skillFrenzyTimer[s.side] > 0 ? FRENZY_MOVE : 1;
        // 避碰：别和友船叠在一起；不是自己目标的敌船也绕开
        let ax = Math.cos(desired), ay = Math.sin(desired);
        // 接敌前：拉回开局阵位（横队保横线、纵队保双列），接战/混战减弱
        if (!s.routing && !this.isPanicked(s) && (this.phase === 'approach' || this.phase === 'exchange')) {
            const c = this.centroid(s.side);
            if (c && (s.formOx !== 0 || s.formOy !== 0)) {
                const sx = c.x + s.formOx, sy = c.y + s.formOy;
                const sd = Math.hypot(sx - s.x, sy - s.y);
                if (sd > 36) {
                    const w = (this.phase === 'approach' ? 1.15 : 0.55) * Math.min(1.4, sd / 160);
                    ax += ((sx - s.x) / sd) * w;
                    ay += ((sy - s.y) / sd) * w;
                }
            }
        }
        for (const o of this.ships) {
            if (o === s || o.state !== 'alive') continue;
            if (o.id === s.targetId && this.isMelee(s) && s.ramCd <= 1.8) continue;
            const dx = s.x - o.x, dy = s.y - o.y;
            const d = Math.hypot(dx, dy);
            const lim = (s.radius + o.radius) * 1.9;
            if (d < lim && d > 0.01) {
                const w = (1 - d / lim) * 1.6;
                ax += (dx / d) * w;
                ay += (dy / d) * w;
            }
        }
        // 场界：往中间拐（溃逃船除外，它们就是要出场）
        if (!s.routing) {
            const m = 180;
            if (s.x < m) ax += (m - s.x) / m * 2;
            if (s.x > NAVAL_WORLD_W - m) ax -= (s.x - (NAVAL_WORLD_W - m)) / m * 2;
            if (s.y < m) ay += (m - s.y) / m * 2;
            if (s.y > NAVAL_WORLD_H - m) ay -= (s.y - (NAVAL_WORLD_H - m)) / m * 2;
        }
        desired = Math.atan2(ay, ax);
        const onLandNow = !this.isWater(s.x, s.y);
        const exitWater = onLandNow ? this.nearestWater(s.x, s.y) : null;
        if (onLandNow && exitWater && (exitWater.x !== s.x || exitWater.y !== s.y)) {
            // 已在陆地上：只能往最近水面出海，禁止继续往陆地深处走
            desired = Math.atan2(exitWater.y - s.y, exitWater.x - s.x);
        } else if (!this.clearAhead(s.x, s.y, desired)) {
            // 绕开陆地：前方是岸就左右找最近一条走得通的航向
            for (let k = 1; k <= 9; k++) {
                const a1 = desired + k * 0.35 * s.orbitSign, a2 = desired - k * 0.35 * s.orbitSign;
                if (this.clearAhead(s.x, s.y, a1)) { desired = a1; break; }
                if (this.clearAhead(s.x, s.y, a2)) { desired = a2; break; }
            }
        }
        // 刚顶过岸：先照绕岸航向把船头转出去、走开一段，再回到原来的打法
        if (!onLandNow && s.shoreEscUntil > this.time) desired = s.shoreEsc;
        const diff = angDiff(desired, s.heading);
        const turn = TURN_RATE * (s.role === 'flag' ? 0.8 : 1) * dt;
        s.heading += Math.max(-turn, Math.min(turn, diff));
        // 顺风快、顶风慢；急转弯降速
        const windMul = 1 + 0.24 * this.windStrength * Math.cos(s.heading - this.windAng);
        const turnMul = 1 - Math.min(0.45, Math.abs(diff) / Math.PI * 0.6);
        // 横队前排略快冲锋；纵队全员同速保战列线
        const roleMul = this.formOf(s.side) === 'column'
            ? (s.role === 'flag' ? 0.92 : 1)
            : (s.role === 'front' ? 1.12 : s.role === 'flag' ? 0.88 : 1);
        const target = BASE_SPEED * s.speedMul * windMul * turnMul * roleMul * throttle * this.wx.speed;
        s.speed += (target - s.speed) * Math.min(1, dt * 0.8);
        const nx = s.x + Math.cos(s.heading) * s.speed * dt;
        const ny = s.y + Math.sin(s.heading) * s.speed * dt;
        const bowClear = this.isWater(nx, ny)
            && this.isWater(nx + Math.cos(s.heading) * (s.radius * 0.55), ny + Math.sin(s.heading) * (s.radius * 0.55));
        if (!onLandNow) {
            if (bowClear) {
                s.x = nx;
                s.y = ny;
            } else {
                // 在水面禁止进陆地：减速，慢慢转向一条走得通的航向绕岸（受回转率限制，不一帧甩头）
                // 刚顶岸才减速；已在绕岸时别一擦再擦把船速磨到零（贴着岸爬）
                if (s.shoreEscUntil <= this.time) s.speed *= 0.6;
                const c = Math.cos, sn = Math.sin;
                // 岸在哪边：船身一圈探 16 个点，陆地方向取平均，离岸方向 = 反过来
                let lx = 0, ly = 0;
                for (let k = 0; k < 16; k++) {
                    const a = k * Math.PI / 8;
                    if (!this.isWater(s.x + c(a) * s.radius * 1.4, s.y + sn(a) * s.radius * 1.4)) { lx += c(a); ly += sn(a); }
                }
                const away = (lx || ly) ? Math.atan2(-ly, -lx) : s.heading + Math.PI;
                // 绕岸航向：离当前船头最近、走得通、且明显朝离岸那边（不贴着岸平行开）
                const open = (a: number) => Math.abs(angDiff(a, away)) < 1.25
                    && this.isWater(s.x + c(a) * s.radius, s.y + sn(a) * s.radius)
                    && this.isWater(s.x + c(a) * 96, s.y + sn(a) * 96);
                let esc = away;
                for (let k = 0; k <= 9; k++) {
                    const a1 = s.heading + k * 0.35 * s.orbitSign, a2 = s.heading - k * 0.35 * s.orbitSign;
                    if (open(a1)) { esc = a1; break; }
                    if (open(a2)) { esc = a2; break; }
                }
                // 已在绕岸且原定航向仍走得通就别来回改主意；走不通了才换
                if (s.shoreEscUntil <= this.time || !open(s.shoreEsc)) s.shoreEsc = esc;
                s.shoreEscUntil = this.time + 1.6;
                const pivot = TURN_RATE * 2.5 * dt;
                s.heading += Math.max(-pivot, Math.min(pivot, angDiff(s.shoreEsc, s.heading)));
            }
        } else if (exitWater) {
            const curD = Math.hypot(exitWater.x - s.x, exitWater.y - s.y);
            const nextD = Math.hypot(exitWater.x - nx, exitWater.y - ny);
            if (this.isWater(nx, ny) || nextD < curD) {
                s.x = nx;
                s.y = ny;
            } else if (curD > 0.01) {
                // 只能出陆地不能进陆地：被朝陆方向阻挡时直接朝最近水面挪出
                const step = Math.min(curD, Math.max(s.speed, 35) * dt);
                s.x += (exitWater.x - s.x) / curD * step;
                s.y += (exitWater.y - s.y) / curD * step;
            }
        }
        s.trailAcc += s.speed * dt;
        if (s.trailAcc > 14) {
            s.trailAcc = 0;
            s.trail.push({ x: s.x, y: s.y });
            if (s.trail.length > 26) s.trail.shift();
        }
        if (s.routing && (
            this.routAlpha(s) <= 0
            || s.x < -120 || s.x > NAVAL_WORLD_W + 120 || s.y < -120 || s.y > NAVAL_WORLD_H + 120
        )) {
            s.state = 'fled';
        }
    }

    protected fireWeapons(s: NavalShip, dt: number, windward: NavalSide | null): void {
        const t = this.getShip(s.targetId);
        for (const w of s.weapons) {
            if (w === 'ram') continue;
            const spec = WEAPON_SPECS[w];
            const cd = (s.cooldowns[w] ?? 0) - dt;
            s.cooldowns[w] = cd;
            if (cd > 0 || !t || this.isPanicked(s)) continue;
            const rangeMul = (windward === s.side ? 1.12 : 1) * this.wx.range * s.tech.range;
            // 射程内任挑一条敌船（优先当前目标）
            let tgt: NavalShip | null = null;
            const dT = Math.hypot(t.x - s.x, t.y - s.y);
            if (dT <= spec.range * rangeMul && dT >= spec.minRange) tgt = t;
            else {
                let bd = Infinity;
                for (const o of this.ships) {
                    if (o.side === s.side || o.state !== 'alive') continue;
                    const d = Math.hypot(o.x - s.x, o.y - s.y);
                    if (d <= spec.range * rangeMul && d >= spec.minRange && d < bd) { bd = d; tgt = o; }
                }
            }
            if (!tgt) continue;
            const isDeckLight = w === 'arrow' || w === 'javelin';
            const archers = s.role === 'flag' ? 4 : 3;
            const frenzy = this.skillFrenzyTimer[s.side] > 0;
            const cdMul = (isDeckLight
                ? (0.45 + this.rng() * 1.10) / archers
                : (0.85 + this.rng() * 0.30)) / (frenzy ? FRENZY_ATKSPD : 1);
            s.cooldowns[w] = spec.cooldown * cdMul * (s.crew / s.maxCrew < 0.35 ? 1.6 : 1);
            s.lastFireAt = this.time;
            const d = Math.hypot(tgt.x - s.x, tgt.y - s.y);
            const acc = spec.accuracy * (1 - d / (spec.range * 2.2)) * (windward === s.side ? 1.08 : 1) * this.wx.acc;
            const hit = this.rng() < acc;
            // 起射点沿甲板纵向散布，落点落在船身不同部位或船边水里
            const deckShift = isDeckLight ? (this.rng() - 0.5) * s.radius * 1.15 : 0;
            const x0 = s.x + Math.cos(s.heading) * deckShift;
            const y0 = s.y + Math.sin(s.heading) * deckShift;
            const ang = this.rng() * Math.PI * 2;
            const miss = hit ? (isDeckLight ? this.rng() * tgt.radius * 0.45 : 0) : 50 + this.rng() * 70;
            const lead = tgt.speed * (d / spec.speed) * 0.8;
            const x1 = tgt.x + Math.cos(tgt.heading) * lead + Math.cos(ang) * miss;
            const y1 = tgt.y + Math.sin(tgt.heading) * lead + Math.sin(ang) * miss;
            const m = this.mult[s.side].dmg * (isDeckLight ? s.tech.arrow / 3 : s.tech.heavy) * (frenzy ? FRENZY_DMG : 1);
            const igniteBoost = w === 'arrow' && windward === s.side ? 1.6 : 1;
            const igniteBase = w === 'arrow' ? spec.igniteChance * 0.65 : spec.igniteChance;
            const dur = Math.max(0.15, Math.hypot(x1 - x0, y1 - y0) / spec.speed);
            const arrowVisual = w === 'arrow' ? getNavalArrowVisual(s.shipKey) : undefined;
            this.projectiles.push({
                kind: w, side: s.side, x0, y0, x1, y1, t: 0, dur,
                arc: spec.arc, targetId: tgt.id, hit,
                damage: spec.damage * m, crewDamage: spec.crewDamage * m, splash: spec.splash,
                ignite: this.rng() < igniteBase * igniteBoost * this.wx.ignite,
                arrowVisual,
            });
            this.events.push({ type: 'fire', weapon: w, side: s.side, x: x0, y: y0, shipId: s.id, tx: x1, ty: y1, dur, arrowVisual });
        }
    }

    protected updateProjectiles(dt: number): void {
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const p = this.projectiles[i];
            p.t += dt;
            if (p.t < p.dur) continue;
            this.projectiles.splice(i, 1);
            const tgt = this.getShip(p.targetId);
            let landedHit = false;
            if (p.hit && tgt && tgt.state === 'alive') {
                // 命中的炮弹跟着船走（飞行中船动了，按船当前位置算）
                if (Math.hypot(tgt.x - p.x1, tgt.y - p.y1) < 160) {
                    landedHit = true;
                    this.damage(tgt, p.damage, p.crewDamage, p.side);
                    if (p.ignite) this.ignite(tgt);
                }
            }
            if (p.splash > 0) {
                for (const o of this.ships) {
                    if (o === tgt || o.state !== 'alive' || o.side === p.side) continue;
                    const d = Math.hypot(o.x - p.x1, o.y - p.y1);
                    if (d < p.splash + o.radius) { this.damage(o, p.damage * 0.4, p.crewDamage * 0.4, p.side); landedHit = true; }
                }
            }
            this.events.push({ type: 'impact', weapon: p.kind, hit: landedHit, x: p.x1, y: p.y1 });
        }
    }

    protected damage(s: NavalShip, hp: number, crew: number, _from: NavalSide | null): void {
        if (s.state !== 'alive') return;
        const k = this.takenMul(s) * COMBAT_PACE;
        s.hp -= hp * k;
        s.crew = Math.max(0, s.crew - crew * k);
        if (_from !== null) s.lastHitAt = this.time;
        if (s.hp <= 0) this.sink(s);
    }

    /**
     * 史实战役里胜方的旗舰：打得再伤也不沉、不被夺（鸣梁的李舜臣、鄱阳湖的朱元璋，旗舰都没丢）。
     * 旗舰一丢武将就下阵、放不了计，史实胜方会反过来打输，所以必须守住；乱斗、平局不管。
     */
    protected holdsFast(s: NavalShip): boolean {
        return this.isScriptMode && this.favored !== null && s.role === 'flag' && s.side === this.favored;
    }

    protected sink(s: NavalShip): void {
        if (s.state !== 'alive') return;
        if (this.holdsFast(s)) { s.hp = s.maxHp * 0.05; return; }
        s.hp = 0;
        s.state = 'sinking';
        s.sinkAt = this.time;
        const partner = this.getShip(s.boardingWith);
        if (partner) partner.boardingWith = null;
        s.boardingWith = null;
        const explode = s.burnT > 0 && (s.weapons.includes('cannon') || s.weapons.includes('greekfire') || this.rng() < 0.3);
        this.events.push({ type: 'sink', side: s.side, x: s.x, y: s.y, shipId: s.id, isFlag: s.role === 'flag', explode });
        if (s.role === 'flag') this.startRout(s.origSide, 'flag');
    }

    /** 撞角冲撞 / 贴舷接舷 */
    protected resolveContacts(): void {
        const list = this.ships;
        for (let i = 0; i < list.length; i++) {
            const a = list[i];
            if (a.state !== 'alive') continue;
            for (let j = i + 1; j < list.length; j++) {
                const b = list[j];
                if (b.state !== 'alive') continue;
                const dx = b.x - a.x, dy = b.y - a.y;
                const d = Math.hypot(dx, dy) || 0.01;
                const min = (a.radius + b.radius) * ((a.boardingWith === b.id) ? 0.68 : 1.32);
                if (d >= min) continue;
                // 推开（不叠船）
                const push = (min - d) * 0.55;
                if (a.boardingWith === null && this.isWater(a.x - dx / d * push, a.y - dy / d * push)) { a.x -= dx / d * push; a.y -= dy / d * push; }
                if (b.boardingWith === null && this.isWater(b.x + dx / d * push, b.y + dy / d * push)) { b.x += dx / d * push; b.y += dy / d * push; }
                if (a.side === b.side) continue;
                if (a.boardingWith !== null || b.boardingWith !== null) continue;
                // 撞击 / 碾压：带撞角的战船或吨位更大的大船迎头撞上敌船，按吨位差与侧舷角度造成重创与撞飞
                for (const [att, def] of [[a, b], [b, a]] as const) {
                    const hasRam = att.weapons.includes('ram');
                    const massRatio = att.mass / Math.max(0.45, def.mass);
                    if ((!hasRam && massRatio < 1.15) || att.ramCd > 0 || att.speed < BASE_SPEED * 0.45 || this.isPanicked(att)) continue;
                    const toDef = Math.atan2(def.y - att.y, def.x - att.x);
                    if (Math.abs(angDiff(toDef, att.heading)) > 0.7) continue;
                    att.ramCd = 5.0;
                    const sp = Math.min(1.4, att.speed / BASE_SPEED);
                    // 撞击敌船侧舷（正横 90° 最高 +40% 伤、+25% 撞飞）
                    const broadside = Math.abs(Math.sin(angDiff(toDef, def.heading)));
                    const sideDmgMul = 1 + 0.4 * broadside;
                    const sideKickMul = 1 + 0.25 * broadside;
                    att.speed *= Math.min(0.82, 0.35 + 0.25 * Math.min(1.8, massRatio));
                    const kick = (16 + 22 * Math.min(2.6, massRatio)) * sp * sideKickMul;
                    const kx = Math.cos(toDef) * kick, ky = Math.sin(toDef) * kick;
                    if (this.isWater(def.x + kx, def.y + ky)) { def.x += kx; def.y += ky; }
                    this.events.push({ type: 'ram', side: att.side, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
                    const ramBonus = hasRam ? 1.45 : 1.0;
                    const dmg = (18 + 16 * Math.min(3.5, massRatio)) * sp * ramBonus * sideDmgMul * this.mult[att.side].dmg
                        * att.tech.heavy * (this.skillFrenzyTimer[att.side] > 0 ? FRENZY_DMG : 1);
                    this.damage(def, dmg, 6 + Math.round(4 * Math.min(2.5, massRatio) * sideDmgMul), att.side);
                }
                if (a.state !== 'alive' || b.state !== 'alive') continue;
                // 接舷：贴上了的前排船（或撞角船）抛钩跳帮；刚猛撞完进入脱离助跑的前 1.2 秒先不锁死接舷；
                // 双方均需有可战船员（>12%），避免空船瞬间触发 0.02 秒假接舷
                const justRammed = (a.weapons.includes('ram') && a.ramCd > 3.8) || (b.weapons.includes('ram') && b.ramCd > 3.8);
                const wants = !justRammed && (this.isMelee(a) || this.isMelee(b)) && a.boardCd <= 0 && b.boardCd <= 0
                    && a.crew > a.maxCrew * 0.12 && b.crew > b.maxCrew * 0.12
                    && !this.isPanicked(a) && !this.isPanicked(b);
                if (wants && this.rng() < 0.9 * this.lastDt) {
                    a.boardingWith = b.id;
                    b.boardingWith = a.id;
                    // 保留惯性缓慢同漂，不再一帧急刹定身
                    const vx = (Math.cos(a.heading) * a.speed + Math.cos(b.heading) * b.speed) * 0.25;
                    const vy = (Math.sin(a.heading) * a.speed + Math.sin(b.heading) * b.speed) * 0.25;
                    const drift = Math.max(10, Math.min(BASE_SPEED * 0.42, Math.hypot(vx, vy)));
                    a.speed = b.speed = drift;
                    this.events.push({ type: 'boardStart', side: this.isMelee(a) ? a.side : b.side, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, a: a.id, b: b.id });
                }
            }
        }
    }

    protected updateBoarding(s: NavalShip, dt: number): void {
        const o = this.getShip(s.boardingWith);
        if (!o || o.state !== 'alive' || o.boardingWith !== s.id) { s.boardingWith = null; return; }
        if (s.id > o.id) return;   // 一对只算一次
        // 两船抛钩拉近并排贴舷，保留惯性随波缓慢同漂
        const bx = o.x - s.x, by = o.y - s.y;
        const bd = Math.hypot(bx, by) || 0.01;
        const targetDist = (s.radius + o.radius) * 0.68;
        if (bd > targetDist + 1) {
            const pull = Math.min((bd - targetDist) * 0.5, 45 * dt);
            const nx = (bx / bd) * pull, ny = (by / bd) * pull;
            if (this.isWater(s.x + nx, s.y + ny)) { s.x += nx; s.y += ny; }
            if (this.isWater(o.x - nx, o.y - ny)) { o.x -= nx; o.y -= ny; }
        }
        // 航向逐渐拉成垂直于中心连线的并排贴舷姿态
        const axis = Math.atan2(by, bx);
        const perp1 = axis + Math.PI / 2;
        const perp2 = axis - Math.PI / 2;
        const pickClosest = (h: number) => (Math.abs(angDiff(perp1, h)) <= Math.abs(angDiff(perp2, h)) ? perp1 : perp2);
        const alignTurn = TURN_RATE * 1.15 * dt;
        const dS = angDiff(pickClosest(s.heading), s.heading);
        const dO = angDiff(pickClosest(o.heading), o.heading);
        s.heading += Math.max(-alignTurn, Math.min(alignTurn, dS));
        o.heading += Math.max(-alignTurn, Math.min(alignTurn, dO));
        // 合体缓慢同漂（受水阻温和衰减，保留微弱风推漂流）
        const driftSpd = Math.max(7, Math.min(s.speed, o.speed) * (1 - 0.12 * dt));
        s.speed = o.speed = driftSpd;
        const driftAng = Math.atan2(
            Math.sin(pickClosest(s.heading)) * 0.75 + Math.sin(this.windAng) * 0.25 * this.windStrength,
            Math.cos(pickClosest(s.heading)) * 0.75 + Math.cos(this.windAng) * 0.25 * this.windStrength,
        );
        const dx = Math.cos(driftAng) * driftSpd * dt;
        const dy = Math.sin(driftAng) * driftSpd * dt;
        const margin = 100;
        const inBounds = (x: number, y: number) =>
            x > margin && x < NAVAL_WORLD_W - margin && y > margin && y < NAVAL_WORLD_H - margin && this.isWater(x, y);
        if (inBounds(s.x + dx, s.y + dy) && inBounds(o.x + dx, o.y + dy)) {
            s.x += dx; s.y += dy;
            o.x += dx; o.y += dy;
            for (const u of [s, o]) {
                u.trailAcc += driftSpd * dt;
                if (u.trailAcc > 16) {
                    u.trailAcc = 0;
                    u.trail.push({ x: u.x, y: u.y });
                    if (u.trail.length > 26) u.trail.shift();
                }
            }
        }
        // 加快白刃接舷节奏：现实约 4–6 秒（场景 7–10 秒）利落分出胜负
        const ms = this.mult[s.side].dmg * (this.skillFrenzyTimer[s.side] > 0 ? FRENZY_DMG : 1);
        const mo = this.mult[o.side].dmg * (this.skillFrenzyTimer[o.side] > 0 ? FRENZY_DMG : 1);
        const lossS = (o.crew * 0.09 * mo + 4.2 * mo) * (0.75 + this.rng() * 0.5) * dt * this.takenMul(s);
        const lossO = (s.crew * 0.09 * ms + 4.2 * ms) * (0.75 + this.rng() * 0.5) * dt * this.takenMul(o);
        s.crew = Math.max(0, s.crew - lossS);
        o.crew = Math.max(0, o.crew - lossO);
        s.lastHitAt = o.lastHitAt = this.time;
        const sOut = s.crew <= s.maxCrew * 0.08;
        const oOut = o.crew <= o.maxCrew * 0.08;
        if (!sOut && !oOut) return;
        const [win, lose] = sOut && !oOut ? [o, s] : !sOut && oOut ? [s, o] : (s.crew >= o.crew ? [s, o] : [o, s]);
        win.boardingWith = null;
        lose.boardingWith = null;
        win.boardCd = 10;
        lose.boardCd = 10;
        // 打光了船上的人：船还完好就夺下来换旗，否则败兵点火弃船并推开脱离
        const captureP = lose.role === 'flag' ? 0.7 : 0.4;
        if (!this.holdsFast(lose) && lose.hp > lose.maxHp * 0.35 && this.rng() < captureP) this.capture(lose, win);
        else {
            this.ignite(lose);
            this.damage(lose, lose.maxHp * 0.3, 0, win.side);
            const sx = (lose.x - win.x) / (bd || 1) * 18, sy = (lose.y - win.y) / (bd || 1) * 18;
            if (this.isWater(lose.x + sx, lose.y + sy)) { lose.x += sx; lose.y += sy; }
            if (this.isWater(win.x - sx * 0.5, win.y - sy * 0.5)) { win.x -= sx * 0.5; win.y -= sy * 0.5; }
        }
    }

    protected capture(ship: NavalShip, by: NavalShip): void {
        const wasFlag = ship.role === 'flag';
        const fromSide = ship.side;
        const moved = Math.max(8, by.crew * 0.3);
        by.crew -= moved;
        ship.crew = moved;
        ship.side = by.side;
        ship.factionId = by.factionId;
        ship.captured = true;
        ship.burnT = 0;
        ship.targetId = null;
        ship.routing = this.routSide === by.side;
        // 夺来的船降为普通战船（旗舰被夺 = 敌方帅旗落地）
        if (wasFlag) ship.role = 'main';
        this.events.push({ type: 'capture', side: by.side, x: ship.x, y: ship.y, shipId: ship.id, isFlag: wasFlag });
        if (wasFlag) this.startRout(fromSide, 'flag');
    }

    protected startRout(side: NavalSide, reason: 'flag' | 'losses'): void {
        if (this.routSide) return;
        this.routSide = side;
        this.routAt = this.time;
        for (const s of this.ships) if (s.side === side && s.state === 'alive') {
            this.breakBoarding(s);
            s.routing = true;
            s.targetId = null;
        }
        this.events.push({ type: 'rout', side, reason });
    }

    protected updatePhase(): void {
        let next: NavalPhase = this.phase;
        if (this.routSide) next = 'rout';
        else if (this.ships.some((s) => s.boardingWith !== null) || this.minGap() < 140) next = 'melee';
        else if (this.phase === 'approach' && this.projectiles.length > 0) next = 'exchange';
        if (next !== this.phase && !(this.phase === 'melee' && next === 'exchange')) {
            this.phase = next;
            this.events.push({ type: 'phase', phase: next });
        }
        // 船数见底也溃散：只剩两成且不足 3 艘
        if (!this.routSide) {
            for (const side of ['attacker', 'defender'] as const) {
                const alive = this.countAlive(side);
                if (alive <= Math.max(2, Math.floor(this.initCount[side] * 0.2))) { this.startRout(side, 'losses'); break; }
            }
        }
    }

    protected minGap(): number {
        let best = Infinity;
        for (const a of this.ships) {
            if (a.side !== 'attacker' || a.state !== 'alive') continue;
            for (const b of this.ships) {
                if (b.side !== 'defender' || b.state !== 'alive') continue;
                const d = Math.hypot(a.x - b.x, a.y - b.y) - a.radius - b.radius;
                if (d < best) best = d;
            }
        }
        return best;
    }

    protected strength(side: NavalSide): number {
        let hp = 0;
        for (const s of this.ships) {
            if (s.side !== side) continue;
            if (s.state === 'alive') hp += s.hp * (0.5 + 0.5 * s.crew / s.maxCrew);
            else if (s.state === 'fled') hp += s.hp * 0.5;
        }
        return Math.max(0, Math.min(1, hp / (this.initHp[side] || 1)));
    }

    protected checkEnd(): void {
        const a = this.countAlive('attacker');
        const d = this.countAlive('defender');
        let winner: NavalSide | null = null;
        if (a === 0 && d === 0) winner = this.routSide === 'attacker' ? 'defender' : 'attacker';
        else if (a === 0) winner = 'defender';
        else if (d === 0) winner = 'attacker';
        else if (this.routSide && this.time - this.routAt > this.routEndDelay) winner = this.routSide === 'attacker' ? 'defender' : 'attacker';
        else if (!this.noTimeLimit && this.time >= NAVAL_TIME_LIMIT) winner = this.strength('attacker') >= this.strength('defender') ? 'attacker' : 'defender';
        if (!winner) return;
        const loser: NavalSide = winner === 'attacker' ? 'defender' : 'attacker';
        // 溃逃中的败方船算逃掉了：结算前把还在场上的败船收成 fled
        this.result = {
            winner,
            winnerStrength: Math.max(0.05, this.strength(winner)),
            loserStrength: this.strength(loser),
        };
    }
}
