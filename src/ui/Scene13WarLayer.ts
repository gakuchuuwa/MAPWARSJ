/**
 * Scene13WarLayer — 13 战斗模式 v2：出兵口互攻演出（2026-08-11 主人定稿）
 *
 * 模块化拆分结构（src/ui/scene13/）：
 *   - Scene13Types.ts            ：战术接口与类型定义
 *   - Scene13SpriteCache.ts      ：抠绿与干净贴图 LRU 缓存管线
 *   - Scene13UnitTables.ts       ：兵种视野、占地半径、阵型排布与攻城建筑配置表
 *   - Scene13ProjectilesAndFx.ts ：投射物弹道、出手相位、攻击特效与建筑起火点位表
 *   - Scene13CombatMath.ts       ：伤害计算、迎面拒马、侧翼背击、围殴加成与战斗常量
 *   - Scene13Animals.ts          ：野生动物/家畜/飞鸟数据表与生态 AI
 *   - Scene13MapWaterAdapter.ts  ：战术水体搬迁与真实海向自适应校正
 */

import { getCultureTier, getFactionCompositionSlots, getFactionLegionComposition, getRegionLegionComposition, getCultureLegionName, inferFormationModeFromSlots, resolveGeneralLegionName, resolveCityLegionName, resolveCityLegionComposition, type FormationMode } from '../types/CultureFormations';
import { arrangeLegionRows } from '../types/LegionRowOrder';
import { Scene13GroundLayerGL, TAC_MAP_HALF_W, TAC_MAP_HALF_H, TAC_TILE_W, TAC_TILE_H } from './scene13/Scene13GroundLayerGL';
// @ts-ignore
import { planSpawns } from '../systems/battlefield/spawnPlan.mjs';
import { strategicCityHtmlNative, type StrategicCityHtml } from './scene13/Scene13StrategicCity';
import { FACTION_COMPOSITIONS } from '../data/FactionCompositions';
import { expandCompositionSlots } from '../types/LegionComposition';
import { SPRITE_PATHS } from '../config/UnitAssets';
import { SpriteTinter } from '../systems/tinting/SpriteTinter';
import { LegionFlagDrawer } from '../map/legion/LegionFlagDrawer';
import { syncTacticalWeatherAt, type TacticalWeatherContext } from '../map/WeatherLayer';
import { type RegionType } from '../systems/RegionSystem';
import { resolveCastleAsset } from '../config/deCastleAssets';
import { CITIES_V2 } from '../data/cities_v2';
import { passShapeForCity } from '../data/passShapes';
import { mirrorPassShape } from '../systems/cityWallShared';
import { REGION_TO_DE_STYLE, resolveCityDeBuildingStyle } from '../systems/cityDeStyle';
import type { BattleType } from '../combat/CombatSystem';
import type { CityType } from '../types/core';
import { resolveEnvironmentClimate, type Scene13ClimatePlan, type Scene13ClimateInput } from './scene13/Scene13EnvironmentGenerator';
import { resolveTimeOfDay, isNightBattle, Scene13TimeOfDayGrader } from './scene13/Scene13TimeOfDay';
import { selectLegionTechs, applyTechsToStats, normalizeTechCulture66 } from '../systems/MilitaryTechState';
import type { MilitaryTech, TechCulture } from '../data/MilitaryTechs';
import { getGeneralCulture } from '../data/GeneralCulture';
import { popCostOf } from '../data/UnitPopCost';
import { GameConfig } from '../config/GameConfig';
import { getSiegeWeaponsForCulture } from '../data/SiegeWeaponsByCulture';
import { destrFamilyOf, destrCandidatesOf, rubbleCandidatesOf, DE_DESTR_FALLBACK, DE_RUBBLE_FALLBACK } from '../data/buildingDestructionAssets';
import { needsSail, getSailDeltas, getSailPartDir, loadSailPartAsync, DE_STYLE_TO_SAIL_GROUP } from '../data/NavalSails';
import { getGameMode } from '../data/generalOnStage';
import { HIST_WIN_MULT, HIST_LOSE_MULT, HIST_SIX_WIN, HIST_SIX_LOSE, RALLY_RATIO, RALLY_GAP_SEC } from '../naval/NavalBattleSim';
import { audioManager } from '../audio/AudioManager';
import { speechAnnouncer } from '../audio/SpeechAnnouncer';
import DechromaWorker from '../workers/DechromaWorker?worker';
import { WAR_TYPES, type WarType } from '../data/WarTypes';
import { categorizeUnit } from '../legion/formation/deUnitCategories';
import { computeDeFormationLayout, type DeCategoryGroup } from '../legion/formation/deFormationLayout';
import type { Scene13PlayerSetup } from '../player/PlayerHero';
import { withPlayerPeakStats } from '../player/PlayerGrowth';
import { playerLiveSkillAffects } from '../player/PlayerLiveSkill';
import { withCommander } from '../data/generalHeroUnits';
import { currentChronicleEvent } from '../data/chronicle/ChronicleDirector';
import { isGeneralOnStage } from '../data/generalOnStage';
import { isBattlefieldCharacter } from '../data/BattlefieldCharacters';
import { getGeneralProfile } from '../data/GeneralSkills';
import { getFactionGeneral, getFactionIdOfGeneral, getGeneralOwnFactionId } from '../data/FactionGenerals';
import { isBlankRebelFaction } from '../data/RebelFaction';
import { CITY_ELITE_LEGIONS, getFactionEliteConfig, getCityEliteConfig, getGeneralEliteConfig, getEliteTierDisplayName } from '../data/ExpeditionLegions';
import { TACTICAL_SKILL_ENTRIES_V1, getTacticalSkillEntry, EFFECT_TO_SIX_SET, thirtySixStratagemSetOf, THIRTY_SIX_BY_SET, type TacticalSixSet } from '../data/TacticalSkillCatalog';

import {
    PASS_VALLEY_DIRS_8,
    type PassValleyDir,
    shapeMan,
    type WarBuilding, type ArrowTower, type CityBuildingEntry, type WarSpawn, type WarMan, type WarArrow,
    type ProjAsset, type WarFallenFlag, type SceneCloud, type NatureMeta, type NatureAsset, type DecorSprite,
    type AnimalAction, type TacticalAnimal, type WarSlash, type WarSpark, type WarFx, type FxDir, type FxAsset,
    type WarCorpse, type WarFleer, type WarBank, type Scene13WarInit, type PassMountainConfig, type Scene13SkirmishSpec,
} from './scene13/Scene13Types';
import type { Scene13SkillVfx, Scene13SkillVfxPoint, Scene13SkillVisualState } from './scene13/Scene13SkillVfx';
export type { TechBrief, Scene13WarInit, PassMountainConfig } from './scene13/Scene13Types';

import {
    ensureCleanImage, getCachedViennaMapData,
} from './scene13/Scene13SpriteCache';

import {
    RANGED_TYPES, WALL_GATE_STATS, deBuildingStats, SIGHT_MAP, DE_FORMATION_LAYOUT, LAYOUT,
    SIDE_LANES, COMMANDER_CELL, bldFootprintSide, DE_DYN_DIRS, REGION_BUILDING_STYLE,
    FACTION_BUILDING_STYLE,
    marchFilesOf, marchFilesForSide, MARCH_FILES_DEFAULT, MARCH_SP, MARCH_SP_DEPTH_MAX, ROW_DEPTH, ROW_PITCH, COL_SPACING, marchSpacingOf, marchDepthSpacingOf,
    UNIT_RADIUS, LOOP_WINDOW_IDLE_SEC,
} from './scene13/Scene13UnitTables';

import {
    DEATH_ANIM, ARROW_DUR, SHOOT_PHASE_BY_TYPE, DEFAULT_SHOOT_PHASE, MUZZLE_LIFT_BY_TYPE,
    PROJ_ASSET_KEY, PROJ_TYPE, accuracyOf,
    NO_ATTACK_ANIM, SHOT_DUST_COLORS, CASTER_TYPES,
    GREEK_FIRE_COLORS, FIREARM_TYPES, PROJ_VOLLEY, ORGAN_GUN_TYPES,
    ORGAN_GUN_DISPERSION_PX, PROJ_VOLLEY_DELAY, PROJ_DUR, PROJ_SPEED_PX,
    SUICIDE_TYPES, SUICIDE_BLD_MULT, MIN_RANGE_TYPES, FIRE_LANCER_TYPES, FIRE_LANCER_VOLLEY,
    FIRE_LANCER_CHARGE, WALL_PASS_TYPES, FX_CFG, FX_SCALE, FX_DUR, FIREARM_MUZZLE, DE_FIRE_DELTAS,
} from './scene13/Scene13ProjectilesAndFx';

import {
    COLLAPSE_ANIM_DUR, HERO_ATTACK_RATE, HERO_HP_MULT, HERO_DAMAGE_TAKEN, HERO_SPEED_MULT, HERO_DAMAGE_MULT, dmgVs,
    HUSSITE_SECONDARY_SHOT, UNIT_PX, DE_RULER_K, DE_TILE_PX, AIM_JITTER, CHASE_RING, STALL_GUARD_ENFORCE,
    MELEE_QUIET_SEC, NO_KILL_SEC, HARD_STOP_SEC, BATTLE_LIMIT_SEC, BLD_MIN_DESTROY_BASE,
    BLD_MIN_DESTROY_PER_SIDE, CITY_TYPE_GATE_FLOOR_SEC, CITY_TYPE_BLD_FLOOR_MULT, FLOW_SUB, PASS_INSIDE_DAMAGE_TAKEN, REMNANT_FRAC,
    DEF_WALL_GAP, SIEGE_FIELD_GAP, CLOUD_BASE_URL, CLOUD_FILES, CLOUD_COUNT_MIN,
    CLOUD_COUNT_MAX, CLOUD_SCALE_MAX, CLOUD_SCALE_MIN, CLOUD_SPD_MIN, CLOUD_SPD_MAX,
    CLOUD_ALPHA_MIN, CLOUD_ALPHA_MAX, NATURE_BASE_URL, BUILDING_BASE_URL,
    BATTLEFIELD_BASE_URL, ANIMAL_BASE_URL,
    SIDE_CAP, TRIGGER, SPRITE_TROOPS, corpseKeepChance, FLEE_CONTAGION_R, FLEE_CONTAGION_SEC, FLEE_CONTAGION_STEP, FLEE_CONTAGION_MAX, FLEE_SPD, FLEE_DUR, FLAG_EVERY,
    FLAG_SCALE, FLAG_FALL, FLAG_POLE_RATIO, FLAG_POLE_LIFT, BATCH_COOLDOWN, FADE_IN,
    DEPLOY_SECS, DEPLOY_FADE, ARRIVE_EPS, MARCH_REL, LANE_REGROUP_SEC, LANE_TRACK_EPS, LANE_BEHIND_FREE, LANE_BEHIND_PEN,
    LANE_REGROUP_MAX_DIST,
    LANE_W, MARCH_R, SPREAD_CAP, SEP_DIST, SEP_PAD_FOOT, SEP_PAD_LARGE, SEP_LARGE_RADIUS,
    SEP_SMOOTH, SEP_SPD, SEP_FIGHT, LEASH_LAT, CELL_S, STUCK_IDLE_SEC, NET_STUCK_WINDOW,
    SLIDE_RATE, SLIDE_W, WADE_PROBE, WADE_MIN_DIST, WADE_OFFSETS, KEEP_TARGET_HP, RIDE_SHOT_GAP, RIDE_SHOT_RUN_MAX, RIDE_SHOT_HOLD_SEC,
    ATTRITION_START_SEC, ATTRITION_RAMP_SEC, ATTRITION_CAP, HKEY, CELL_M, CELL_R,
    SCENE13_SKILL_FILL_SEC,
    gangMulBy, isRangedWeapon, PIKE_BRACE_ENABLED, PIKE_BRACE_FRONT_DEG, PIKE_BRACE_TAKEN,
    isPikeBraceType, isCavalryType, attackArcDeg, inFrontArc,
    FLANK_ENABLED, flankMulOf,
} from './scene13/Scene13CombatMath';
export { isPikeBraceType, isCavalryType, faceAngleDeg, attackArcDeg, inFrontArc, flankMulOf } from './scene13/Scene13CombatMath';

import { animalDeOf, stepTacticalAnimals } from './scene13/Scene13Animals';
import { relocateTemplateWater, adaptMapDataSeaOrientation } from './scene13/Scene13MapWaterAdapter';
import { applySpawnBuildings } from './scene13/Scene13CityLayout';
import { requestGroundLayerGL } from './scene13/Scene13GroundSetup';
import { ensureDeCampaignSpriteMeta, getDeCampaignSpriteMetaSync, loadDeCampaignSpriteQueued } from './scene13/Scene13DeCampaignLoader';
import { render } from './scene13/Scene13Render';

/**
 * 🔴 [2026-10-22 主人令「武将技能要有明显效果；减兵 8% 非常有效，其他的不是很平衡」] 六计持续类数值。
 *   实测（真机三场）：正常交战每秒只折损对方总兵力约 0.16%~0.36%，【败】一下 8% ≈ 正常打 20~50 秒；
 *   旧【攻/敌/混】只有 8 秒、加成三到七成，折算仅 3~6 秒交战，差一个数量级。
 *   以【败】为尺把三计拉到同一量级：攻 输出 ×2.25 持续 20 秒（≈25 秒交战）、敌 满血＋减伤六成 20 秒、混 乱阵 15 秒且受伤翻倍。
 *   🔴 [2026-10-22 主人定「败 6%」] 同批把即时三计收一档：败 8%→6%（劣势翻盘计，留一点翻盘感）、胜 8%→6%（主人令「胜也6%」，与败对称）、并 5%→3%（并＝敌减我增，净差约 6%）。
 */
/** 🔴 [2026-10-27 主人令「寻敌优先前方」] search 前方加权：横向距离按 ×1.5、身后距离按 ×2 计（正前方按原距离） */
const SEARCH_LAT_K = 1.5;

/**
 * 🔴 [2026-11-07 主人报「战术模式中，探马者不和其他军团站一起，请修复」]
 * 玩家（探马者）离本军多远就算「被甩出阵外」：本军活兵**一个都不在**这个圈里 ⇒ 并入最近的活队。
 * 取 300：一排队距 375、同排队距 240~336（见 ROW_PITCH / COL_SPACING），
 * 正常站在方阵里最近战友不会超过一个列距，300 绝不会误触；一旦落到阵外空地立刻算数。
 */
const HERO_STRAY_DIST = 300;
/** 上面那条的检查周期（秒）：每半秒看一次，落单半秒就并队，不会来回抖 */
const HERO_REJOIN_SEC = 0.5;
const SEARCH_BACK_K = 2;
const SKILL_FRENZY_SEC = 10;        // 【攻】振己威持续（10秒）
const SKILL_FRENZY_DMG = 1.2;       // 【攻】伤害倍率（2026-11-07 主人令「先把攻战计改为1.2吧」）
const SKILL_FRENZY_ATKSPD = 1.2;    // 【攻】攻速倍率（2026-11-07 主人令改为 1.2）
const SKILL_FRENZY_MOVE = 1.2;      // 【攻】移速倍率（2026-11-07 主人令改为 1.2）
const SKILL_SHIELD_SEC = 10;        // 【胜】持续（10秒：释放瞬间回满血 + 10秒内无敌）
const SKILL_SHIELD_TAKEN = 0;       // 【胜】受伤倍率（0＝无敌）
const SKILL_PANIC_SEC = 10;         // 【混】乱敌阵持续（10秒，2026-11-03 主人令改 10 秒）
const SKILL_PANIC_TAKEN = 2.5;      // 【混】混乱中受伤倍率（2026-11-03 主人定）
const SKILL_PANIC_MOVE = 1.1;       // 【混】混乱中移速倍率（2026-11-03 主人令「不要增加这么高的移速，增加一点就行。1.1倍吧。」）
const SKILL_DEFECT_INVULN_SEC = 3;  // 【并】倒戈士兵倒戈后无敌秒数（2026-11-03 主人令「并战计的倒戈士兵增加+3秒的倒戈后无敌。」）
/**
 * 🔴 [2026-11-08 主人令「法术兵释放的频率请降低」]
 * 法术兵（CASTER_TYPES 里的僧侣/祭司/传教士/异教徒…，**不含英雄**）的施法周期倍率。
 * 基础 reload 是 2.0s（WAR_TYPES），×2.0 ⇒ 每 4 秒一次。
 * 只拉长「出手锁定 / 攻击动画 / 施法音效」的周期；伤害仍按连续 DPS 结算（见下方 dps 行），
 * 所以兵种战力不变，只是不再满屏甩法术。
 */
const CASTER_RELOAD_MULT = 2.0;
/** 普通法术兵（非英雄）：施法仅触发单体轻量混战计（混乱 + 掉血） */
const BASIC_CASTER_TYPES = new Set(['priestess', 'missionary', 'priest', 'pagan_priest', 'monk']);
const CASTER_PANIC_SEC = 2.5;
const HERO_CASTER_PANIC_SEC = 3.0;
const CASTER_PANIC_TAKEN = 1.35;

// 🔴 [2026-10-27 主人令「为了避免 AI 武将随便乱放，只作为释放顺序……不附加效果，只是技能本身效果。就是不要克制了」]
//   六计**没有克制**：这只是 AI 武将的放计顺序，回应的计不加任何效果，界面也不写「拆招 / 破」。
// 🔴 [2026-10-30 主人定·第二版] 放计循环（对方放某计 → 我方接着放下一计）：
//   敌混我胜、敌胜我并、敌并我败、敌败我敌、敌敌我攻、敌攻我混
//   即 混 → 胜 → 并 → 败 → 敌 → 攻 → 混
//   另两条（主人定）：不重复自己最近三计、不和对方上一计重复；被挡就顺着圈往下找（见 resolveAutoNextSkill）。
const SIX_CYCLE_NEXT: Readonly<Record<TacticalSixSet, TacticalSixSet>> = {
    hunzhan: 'shengzhan',
    shengzhan: 'bingzhan',
    bingzhan: 'baizhan',
    baizhan: 'dizhan',
    dizhan: 'gongzhan',
    gongzhan: 'hunzhan',
};
/** 玩家点地面令：连续这么多秒没往点上靠近 HERO_CLICK_PROGRESS_PX 像素就作废（走不到的令不许一直挂着） */
const HERO_CLICK_STALL_SEC = 1.5;
const HERO_CLICK_PROGRESS_PX = 10;
/** 守方据点建筑（箭塔 / 城堡 / 城内建筑）射击的抛射物：DE 火焰弓箭手 / 火箭车同款火箭（2026-11-04 主人令「射击才用火箭连射」） */
const DEF_BLD_PROJ = 'PROJ_ARROW_FIRE';
/** 守方建筑一轮齐射里各弓手松弦的随机错开上限（秒）：几人差不多同时放，不是同一点等间隔连发（2026-11-04 主人令） */
const DEF_BLD_RELEASE_JITTER = 0.4;
/** 城堡 / 奇观一轮齐射支数（驻守弓手最多） */
const DEF_BLD_SHOOTERS_CASTLE = 5;
/**
 * 守方建筑一轮齐射支数 = 里面的弓手数：照 DE「驻军越多箭越多」按建筑大小分档
 * （2026-11-04 与主人议定）：城堡/奇观 5、城镇中心 4、兵营/靶场/马厩/市场/修道院/大学/攻城工坊 3、
 * 箭塔/哨站/铁匠铺 2、民居/磨坊/毡帐等小建筑 1。
 */
function defBuildingShooters(name: string): number {
    const n = name.toUpperCase();
    if (n.includes('CASTLE') || n.includes('WONDER') || n.includes('KREPOST')) return DEF_BLD_SHOOTERS_CASTLE;
    if (n.includes('TOWN_CENTER')) return 4;
    if (/BARRACKS|ARCHERY_RANGE|STABLE|MARKET|MONASTERY|UNIVERSITY|SIEGE_WORKSHOP/.test(n)) return 3;
    if (/TOWER|OUTPOST|BLACKSMITH/.test(n)) return 2;
    return 1;
}
/** 【败】折损的兵在这么多秒内随火箭雨陆续倒下（见 stepSkillKills） */
const SKILL_KILL_SPREAD_SEC = 2.4;
/** 每帧最多烙进地面的尸体数（见 stepCorpses）：【败】一次几百具时分摊到后续几帧 */
const CORPSE_BAKE_PER_FRAME = 24;
const RIVER_CORPSE_DRIFT_LIMIT = 64;
const RIVER_CORPSE_DRIFT_INTERVAL = 2;
const RIVER_CORPSE_DRIFT_MIN_SEC = 10;
const RIVER_CORPSE_DRIFT_MAX_SEC = 15;
const RIVER_CORPSE_DRIFT_SPEED = 32;
const RIVER_CORPSE_AXES = Array.from({ length: 8 }, (_, i) => {
    const angle = i * Math.PI / 8;
    return { x: Math.cos(angle), y: Math.sin(angle) };
});
/** 自己最近几计不重复（见 SIX_CYCLE_NEXT） */
const SIX_RECENT_NO_REPEAT = 3;
/** 三势计池（六计三类见 `SIX_SET_TO_TRI_CLASS`）：优势＝优势组＋均势组；劣势＝劣势组＋均势组；均势＝六计全有 */
const SIX_POOL_BY_STANCE: Readonly<Record<'adv' | 'bal' | 'dis', readonly TacticalSixSet[]>> = {
    adv: ['gongzhan', 'shengzhan', 'dizhan', 'hunzhan'],
    bal: ['gongzhan', 'shengzhan', 'dizhan', 'hunzhan', 'bingzhan', 'baizhan'],
    dis: ['bingzhan', 'baizhan', 'dizhan', 'hunzhan'],
};

/**
 * 放计循环选计：从 SIX_CYCLE_NEXT[base] 起顺着圈找第一个合格的计。
 *   合格＝在本方计池里、不在自己最近三计里、不是对方上一计；
 *   计池只有四计时可能一个都不合格 ⇒ 依次放宽：只避开自己上一计＋对方上一计 → 只避开自己上一计。
 * base 为空（双方都还没放过）返回 undefined，交给开场选计。
 */
export function pickCycleSkill(
    base: TacticalSixSet | null,
    pool: readonly TacticalSixSet[],
    recent: readonly TacticalSixSet[],
    oppLast: TacticalSixSet | null,
): TacticalSixSet | undefined {
    if (!base) return undefined;
    const myLast = recent[recent.length - 1] ?? null;
    const tiers: Array<(s: TacticalSixSet) => boolean> = [
        (s) => !recent.includes(s) && s !== oppLast,
        (s) => s !== myLast && s !== oppLast,
        (s) => s !== myLast,
    ];
    for (const ok of tiers) {
        let s = SIX_CYCLE_NEXT[base];
        for (let i = 0; i < 6; i++, s = SIX_CYCLE_NEXT[s]) {
            if (pool.includes(s) && ok(s)) return s;
        }
    }
    return undefined;
}

/** 任何镜头切换的保底停留秒数（防频繁切镜头） */
const CAM_HOLD_SEC = 4.5;
/**
 * 计策「演完」的**真实秒数**：技能特效（spawnSkillVfx 的 dur）与配乐截取都以它为长，别拿它当镜头计时。
 */
const SKILL_CAM_SEC = 4.5;
/**
 * 放计后镜头停在落点的时长，单位是**场景秒**（tick 收到的 dt 已乘 SCENE13_TIME_SCALE）：
 * 换算成真实时间正好等于 SKILL_CAM_SEC —— 镜头、特效、配乐三者同进同出，不再提前跑掉。
 */
const SKILL_CAM_HOLD_SEC = SKILL_CAM_SEC * GameConfig.COMBAT.SCENE13_TIME_SCALE;
/** 放计去程的收敛速度（场景秒单位）：实时约 3.1/s，90% 到位约 0.72 秒，不再是「唰一下就没了」 */
const SKILL_CAM_SPEED = 1.8;
/** 放计回程曲线时长（场景秒，与 CAM_HOLD_SEC 同步）：速度自 1.4 缓收至 0.53，收尾接回平时跟拍 */
const SKILL_CAM_RETURN_SEC = CAM_HOLD_SEC;
/** 镜头平移的最大屏幕速度（真实像素/秒）：再远的落点也按这个速度飞过去，不许一帧窜出去 */
const CAM_MAX_PX_PER_SEC = 1400;

export class Scene13WarLayer {
    /** [2026-09-20 主人定稿] 关隘城门大山配置（未指定 asset/northAsset 时默认从 11 种大山随机抽取，支持两山夹一关） */
    public passMountainConfig: PassMountainConfig = {};
    canvas: HTMLCanvasElement | null = null;
    ctx: CanvasRenderingContext2D | null = null;
    active = false;
    /**
     * 残局待命中（战斗已结束、场景还没退的那 5 秒）。
     * active=false 但仍逐帧渲染：士兵播待命帧、旗帜飘、云走、尸体渐隐。见 beginLinger()。
     */
    lingering = false;
    spawns: WarSpawn[] = [];
    /** 战斗类型（siege 攻城 / field 野战）——决定出兵口建筑是否双方都布 */
    battleType: BattleType = 'field';
    /** [2026-08-22] 攻城战守方城等级（big_city/medium_city/small_city/pass）——决定守城建筑池时代 */
    defenderCityType: CityType | null = null;    /** [2026-08-24] 攻城战守方据点 cityId（名城挂世界奇观，守方城中央立奇观地标） */
    defenderCityId: string | null = null;
    /** 🔴 [2026-10-20] 险要**视觉**形制：'rect'＝矩形 2:1、'rect_mirror'＝镜像矩形；null/方形＝现状。
     *  视觉形制 = 据点显式形制（`passShapes.ts`）按**战术模式每场随机**的镜像翻一次；
     *  建筑栈本身用 `defenderPassLayoutShape`（再反一次，外面还有 scaleX(-1) 外壳）。 */
    defenderPassShape: 'square' | 'rect' | 'rect_mirror' | null = null;
    /** 险要**建筑布局**形制（画墙/夹道点位用的、未镜像的形制；镜像由 `city.mirror` 外壳负责） */
    defenderPassLayoutShape: 'square' | 'rect' | 'rect_mirror' | null = null;
    /** 🔴 [2026-10-20 主人令「你先把高地抹平了／或者把高地也改为矩形」] 险要地形：'flat'＝抹平、'plateau'＝整块矩形高台；null＝现状多层高台 */
    defenderPassTerrain: 'mound' | 'flat' | 'plateau' | null = null;
    /** 🔴 [2026-11-04 主人令「可以改为8个朝向随机凹地吗，每张图不一样」] 关隘山谷凹地朝向（8 朝向随机，兼容 'ew' / 'ns'） */
    defenderPassRoadDir: PassValleyDir | null = null;
    /** 🔴 [2026-09-11 主人「和游戏同步」] 守方据点经**战略地图同一解析**得到的 DE 建筑风格前缀（null = 该据点无风格，走旧的两层）。 */
    private defenderMapStyle: string | null = null;
    men: WarMan[] = [];
    corpses: WarCorpse[] = [];
    fleers: WarFleer[] = [];
    arrows: WarArrow[] = [];
    slashes: WarSlash[] = [];
    sparks: WarSpark[] = [];
    /** DE 攻击特效实例（爆炸/炮口焰，一次性生命周期） */
    fxs: WarFx[] = [];
    /** 六计释放特效：Canvas 手绘大形＋真实受影响士兵高光，付费计另带金色认主扫光。 */
    skillVfx: Scene13SkillVfx[] = [];
    /** DE 攻击特效素材缓存（单组 1 向 / 炮口焰 8 向） */
    fxBank: Record<string, FxAsset> = {};
    fallenFlags: WarFallenFlag[] = [];
    /** 场景云（最上层飘动装饰） */
    clouds: SceneCloud[] = [];
    /** 本场季节（0=绿夏 1=橙秋 2=白冬）：start 时定一次，树/湖全场统一，禁混季 */
    sceneSeason: 0 | 1 | 2 = 0;
    /** 本场环境方案（生成器产出，纯数据；Scene13WarLayer 只负责画） */
    environmentPlan: Scene13ClimatePlan | null = null;
    /** [2026-09-03] 时段色调：画布内每帧固定两次整画布合成（DOM 混合层版实测卡死已废） */
    timeOfDay = new Scene13TimeOfDayGrader();
    /** 史载特殊天气与晴朗锁定（编年史/经典战由 init 传入） */
    private forcedWeatherKind: import('../world/environment/weatherCatalog').WeatherKind | null = null;
    private forceClearWeather = false;
    perfTint: number[] = [];
    /** 战场中心坐标（海拔判定用；start 时从 init 读） */
    centerLat: number | undefined;
    centerLng: number | undefined;
    /**
     * 地面图（尸体永久层）。🔴 主人 2026-08-11「保留所有尸体」：
     * 一场打下来双方共 6000 个精灵，全留成活动尸体的话每帧要多画 6000 个、还要参与排序。
     * 所以死亡动画播完就把最后一帧**烙**进这张图，之后每帧只 drawImage 一次，开销恒定。
     * 代价：窗口 resize 会丢失已烙的尸体（画布尺寸变了，位置无从换算）。
     */
    ground: HTMLCanvasElement | null = null;
    private groundCtx: CanvasRenderingContext2D | null = null;
    groundHasContent = false;
    decorSprites: DecorSprite[] = [];
    tacticalAnimals: TacticalAnimal[] = [];
    /** 🔴 [2026-10-31] 战术飞鸟群编号（一递增，一场一个号，与战略动物层 flock 同一概念）：同群共用一个号，见 Scene13GroundSetup */
    birdFlockSeq = 0;
    private animalMetaCache: Record<string, any> = {};
    /** 🔴 [2026-10-31] 动物帧图按 URL 复用同一张 Image（水怪 idle/walk/run 共用同一份 90 帧图，只解码一次） */
    private animalImgCache = new Map<string, HTMLImageElement>();
    /** 攻城战守方城墙/城门装饰贴图（纯视觉，不可攻击不阻挡）；30 秒随机塌一半 */
    wallGates: WarBuilding[] = [];
    /** 🔴 [2026-10-12] 守方城内可攻击建筑/箭塔（攻城武器第二优先目标，城墙城门之后） */
    defBuildings: WarBuilding[] = [];
    /** 🔴 [2026-10-12] 攻城战中心建筑（城堡 > 城镇中心 > 最居中的一栋）；undefined = 未选，null = 本场没有 */
    private centerBld: WarBuilding | null | undefined = undefined;
    /** 🔴 [2026-10-12 主人令「开始」流场寻敌] 攻城战流场：每格到中心建筑的步数（INF=不通），格 = 1 个等轴地块，a/b 为地块坐标 */
    private flowDist: Int16Array | null = null;
    private flowR = 0;
    /** 🔴 [2026-10-14] 守方出城流场：每座城门一张，从「门外 120px」反向 BFS（城门对守方不算障碍） */
    private defGateFlow: Map<WarBuilding, Int16Array> | null = null;
    private defFlowSig = -1;
    /** 🔴 [2026-10-20 主人令「守军破墙后仍绕城门」] 守方出城总流场：从城墙圈外一圈所有可走格反向 BFS（城门、缺口都算出口） */
    private defExitFlow: Int16Array | null = null;
    /** 🔴 [2026-10-20 主人令「攻方流场每秒重算」] 攻方流场缓存：障碍件数 + 中心建筑不变就不重跑 BFS */
    private atkFlowSig = -1;
    private atkFlowGoal: WarBuilding | null = null;
    private atkFlowNoGate: Int16Array | null = null;
    private atkFlowViaGate: Int16Array | null = null;
    private gateSpriteSet: Set<DecorSprite> | null = null;
    /** 城墙/城门精灵（含附属碰撞件）→ 所属墙段，用来认出「是哪段墙挡住了我」 */
    private wallBySprite = new Map<DecorSprite, WarBuilding>();
    /** 城墙外圈在地块坐标里的范围（判断「在城内」），null = 未建 / 本场无城墙 */
    private ringBox: { a0: number; a1: number; b0: number; b1: number } | null | undefined = undefined;
    private ringOpenSec = -1;
    private ringOpenVal = false;
    /** 🔴 [2026-10-14 主人令「残兵应该是按每队算」] 残兵主动找敌：每队（lane）开局兵力（后备＋场上，精灵×人口，第一帧记下）与「本队已剩不到 REMNANT_FRAC」的队号 */
    private laneStart: Map<number, number> | null = null;
    /** 🔴 [2026-10-14 主人令「最后一排背靠城墙……看到敌人再发起进攻，或者挨打发起进攻」] 城外列阵、还在原地待敌的守方队号；任何一人看到敌人或挨打，全军出击 */
    private holdLanes = new Set<number>();
    /** 🔴 [2026-11-04 主人令] 攻城战中攻方使用并战计使城中守军倒戈：一旦发生，城内守军无需等城门被毁即可发起攻击 */
    private defenderGarrisonDefected = false;
    /** 🔴 [2026-10-14 主人令「开战时把世界中心定死，之后不再读画布尺寸」] 世界坐标的中心（开战那一刻的画布中心）。
     *  城池、出兵口、地面格子、寻路图、战场边界都以它为原点；之后窗口缩放只影响「画到屏幕哪里」，不动世界坐标。 */
    worldCX = 960;
    worldCY = 540;
    /** 三排之间的排距（布阵时记下，城外列阵算后排位置用） */
    private rowDepth = 260;
    private remnantLanes = new Set<number>();
    private flowBuiltAt = -99;
    /** 中心建筑血归零的战斗秒（未归零 = -1）：等倒塌动画播完才判定结束 */
    private centerKilledAt = -1;
    /** 🔴 [2026-08-29 主人需求] 攻城战守方城墙内侧并列箭塔（射箭 + 30 秒随机三形态） */
    arrowTowers: ArrowTower[] = [];
    /** 🔴 [主人需求] 攻城战守方城堡射手（险要专属；30 秒不坍塌，持续射击） */
    castleTowers: ArrowTower[] = [];
    /** 🔴 [2026-08-29 主人需求] 攻城战守城 9 建筑（含城堡/城镇中心/城市塔楼）；30 秒随机三形态 + 未坍塌射冷箭 */
    private cityBuildings: CityBuildingEntry[] = [];
    private natureCache: Record<string, NatureAsset> = {};
    /** M3 WebGL 地面层渲染器与底层画布（开战由 requestGroundLayerGL 启用；真实地理＝site 烘焙，非 Scene13RealGeography） */
    glCanvas: HTMLCanvasElement | null = null;
    /** 🔴 [2026-10-11 主人「城池在中心，样式和战略地图一致」] 新战术模式攻城战：战略地图同款城池（null = 旧 13 左右布阵） */
    deCity: StrategicCityHtml | null = null;
    /** 城心（逻辑坐标）＝地图中心 */
    deCityCenter = { x: 0, y: 0 };
    /** 城池地基层（战略地图同款 SUCAI_TERRAIN 贴图，DOM，叠在 WebGL 地面与士兵画布之间） */
    deCityGround: HTMLDivElement | null = null;
    /** 城郊 DE 碎石残破石路离线分块烘焙缓存（z 位于地面贴图之上、尸体/桥梁/建筑之下） */
    suburbanRoadChunks: Array<{ cv: HTMLCanvasElement; x: number; y: number; w: number; h: number }> = [];
    groundLayerGL: Scene13GroundLayerGL | null = null;
    useGroundGL = false;
    /** DE 剧情地图 ID（方式二：使用 DE 原有地形与关隘城墙/城门/箭塔/城堡/建筑） */
    deCampaignMapId: string | null = null;
    private userInteractingTimer = 0;
    /**
     * 🔴 [2026-10-23 主人「防守方第二波在城里呆着不动的时候，镜头可以跟随释放技能区域，然后9秒拉回」]
     * 玩家守城放计时登记落点；[2026-10-27] 只在六档完全无跟随目标时兜底展示，不再抢占六档镜头。
     */
    private skillCamTimer = 0;
    /** 放计镜头已结束、正在归位的剩余场景秒（0 = 不在归位）：走 1.4→0.53 的 ease-out，只放计回程用 */
    private skillCamReturn = 0;
    /** 镜头刚切回跟随目标或刚换锁新目标后的 4.5 秒保底计时（期间不响应新技能切镜） */
    private camSwitchLockTimer = 0;
    /** 镜头锁定的本方兵（主将队员或普通兵）；活着就一直跟他，见 pickCamTarget */
    private camWatchMan: WarMan | null = null;
    /** 盯的兵阵亡后，镜头原地停留的剩余秒数（停完才挑下一个，避免兵死太快时连续换镜头） */
    private camHoldT = 0;
    /** 镜头锁定时所在的档（-1 = 未锁定；0/3 = 锁定玩家），见 pickCamTarget */
    private camTier = -1;
    private skillCamX = 0;
    private skillCamY = 0;
    /** 放计特写期间实时跟随的单位列表（如【敌】伏兵冲锋时镜头一路跟进） */
    private skillCamFollowUnits: WarMan[] = [];
    private lastCamFocusX = 0;
    private lastCamFocusY = 0;
    private hasLastCamFocus = false;
    /** 八方向行军前进单位向量（两军对冲） */
    advanceVec: [{ x: number; y: number }, { x: number; y: number }] = [{ x: 1, y: 0 }, { x: -1, y: 0 }];
    /** 八方向行军侧翼单位向量 */
    private sideVec: [{ x: number; y: number }, { x: number; y: number }] = [{ x: 0, y: 1 }, { x: 0, y: -1 }];
    /** 🔴 [2026-10-15 主人令「让每一队有一个统一的攻击目标」] 每支分队（50 人）统一锁定的队级目标（敌方某支分队 targetLane 或某栋建筑/城门 targetBld），不消灭不换目标 */
    private laneTargets = new Map<number, { targetLane?: number; targetBld?: WarBuilding; x: number; y: number }>();
    /** 攻守双方阵营出兵中心（屏幕逻辑坐标） */
    private spawnBases: [{ x: number; y: number }, { x: number; y: number }] = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
    private over = false;
    bank: Record<string, WarBank> = {};
    /** DE 抛射物素材缓存（箭/标枪/飞镖/飞斧/火箭）：key -> ProjAsset */
    projBank: Record<string, ProjAsset> = {};
    pending = 0;
    private bankSides = new Map<string, Set<0 | 1>>();
    /** 只保留最近一套“已全部加载完成”的兵种表；同攻守势力连续开战时直接复用，不重复异步装帧。 */
    private completedBankCache: { key: string; bank: Record<string, WarBank>; sides: Map<string, Set<0 | 1>> } | null = null;
    private deferredAssetLoads: Array<() => void> = [];
    private coveredMap: {
        element: HTMLElement;
        visibility: string;
        priority: string;
        contain: string;
        containPriority: string;
    } | null = null;
    /** 🔴 [2026-10-02 主人定] 等待行军播报完毕再播放战役战斗播报的轮询计时器 */
    private battleBriefingTimer: any = null;
    /** 🔴 [2026-10-02 主人定] 战役战斗播报是否正在播放（播放期间与战斗音效互斥，绝不重叠） */
    private battleBriefingSpeaking = false;
    /** 战术开场播报序号：停场/新开场递增，旧一场异步回调据此自废，不串入下一场 */
    private tacticalIntroSeq = 0;

    private restoreStrategyMap(): void {
        const saved = this.coveredMap;
        if (!saved) return;
        saved.element.style.setProperty('visibility', saved.visibility, saved.priority);
        saved.element.style.setProperty('content-visibility', saved.contain, saved.containPriority);
        this.coveredMap = null;
    }

    coverStrategyMap(): void {
        // 战场底图铺满后，底下的地图不再参与浏览器绘制/合成与布局重排；保留尺寸和镜头状态。
        // 地形缺图时仍显示原地图，不能用空白战场盖住它。
        if (this.coveredMap || !this.useGroundGL) return;
        // 淡入期间底下的战略地图要留着（画布半透明，盖掉地图会透出空白底）；淡入走完后的下一帧再盖
        // 等素材期间画布还是全透明，淡入期间半透明：都得留着底下的战略地图，不然透出空白底
        if (this.entryFadePending || this.entryFadeActive) return;
        /* 🔴 [2026-09-17 主人报障「一直都是战略地图白屏」· 第二刀] 演出已停就绝不许再盖。
         * 只把 stop() 改成无条件 restore **不够** —— 实测调用序列（scratch/_probe_cover_hook.mjs）：
         *     306.9s restoreStrategyMap()  → covered=false vis=空      ← 恢复成功
         *     306.9s stop("场景自愈退出")   → active=false             ← 演出停了
         *     306.9s coverStrategyMap()    → covered=true vis=hidden   ← 同一毫秒又盖回去
         * stop() 之后**还有一帧已经排进 requestAnimationFrame 的 render 会跑完**，
         * 它照旧调本函数，于是刚恢复的地图立刻被重新盖上，且此后再没有人 restore → 永久白屏。
         * （这也是为什么原来那版 `if (!keepFrame) restore` 从来救不回来。）
         * 守卫判据与 tick/供数那几处一致：active 与 lingering 都为假 = 演出确已收场。 */
        if (!this.active && !this.lingering) return;
        const element = document.getElementById('map');
        if (!element) return;
        this.coveredMap = {
            element,
            visibility: element.style.getPropertyValue('visibility'),
            priority: element.style.getPropertyPriority('visibility'),
            contain: element.style.getPropertyValue('content-visibility'),
            containPriority: element.style.getPropertyPriority('content-visibility'),
        };
        element.style.setProperty('visibility', 'hidden');
        // 🔴 [2026-11-26 性能优化] 仅设 visibility:hidden 不免除布局计算：CombatUI 放六计 Cut-in 读 offsetWidth 时
        //    会连带重排 #map 内 4163 个战略 DOM 节点（实测单帧 Layout 1125ms）。改用 content-visibility:hidden：整棵子树跳过样式与布局（contain 只挡回流外溢、不省子树自身的样式重算），#map 自身尺寸 100% 不受影响。
        element.style.setProperty('content-visibility', 'hidden');
    }
    /**
     * 素材加载的**场次代号**：每次 start() 自增，`pending` 归零的同时作废上一场的在途回调。
     *
     * 🔴 [2026-08-30 修 pending 记错数] `start()` 把 `pending` 清 0，但上一场发出去的图还在路上；
     *    它们回来时照样执行 `this.pending -= inc`，于是新一场的计数被**倒扣**（实测跑到 **-64**）。
     *    后果两头都坏：倒扣后 `pending > 0` 提前变假 → 素材没齐就开演（兵没图）；
     *    反过来若某场倒扣不足，又会虚高卡住画面。
     *    回调只在自己那一场的代号还有效时才加减，跨场的一律忽略。
     */
    assetGen = 0;
    /* 🔴 [2026-09-17 主人报障「又白了」→ 实测归因] `_meta.json` 解析结果缓存，**跨战斗永久保留**。
     *
     * 病根：start() 里 `this.bank = {}` 每场无条件清空，注释理由是「bank 里存的是**已染色**的帧，
     *   换势力会把上一场的颜色带过来」—— 这对染色帧成立，但 bank 里**还存着 `_meta.json` 读来的
     *   dyn/frames/dur（帧框、方向数、每帧时长）**，那是纯静态数据，与势力、染色毫无关系。
     *   连它一起丢掉的后果：每场战斗重新 fetch 一遍全部 `_meta.json`。
     *
     * 实测（scratch/_probe_s13_blank.mjs）：进 13 后 pending 从 235 降到 0 要 **18 秒**，
     *   这 18 秒 `frames=0` —— 一帧都没渲染过，画面就是纯白，主人两次截图都落在这段里。
     *   三处 pending++ 全是 fetch `_meta.json`（兵种帧框 / 投射物 / 特效），没有一处是图片解码。
     *
     * 解法：静态 meta 单独缓存，按目录键；bank（染色帧）照旧每场清，一点不动。
     * ⚠️ 必须返回**拷贝**：调用方会 `b.dyn = meta.dyn` 把引用挂进 bank，直接返回缓存对象会被后续写污染。
     * ⚠️ 失败（null）不入缓存，留给下次重试。 */
    private readonly dynMetaCache = new Map<string, { dyn: NonNullable<WarBank['dyn']>; frames: Record<string, number>; dur: Record<string, number> }>();
    private readonly projMetaCache = new Map<string, { frames: number; box_w: number; box_h: number; anchor_x: number; anchor_y: number }>();
    /** [2026-08-11 防死锁] 素材加载开始时间戳（pending 卡死 10s 强制判负用） */
    private pendingStartedAt = 0;
    private enemyCen: ({ x: number; y: number } | null)[] = [null, null];
    private gm = new Map<number, WarMan[]>();
    private gr = new Map<number, WarMan[]>();
    private gs = new Map<number, WarMan[]>();
    /** 空间网格桶复用池：避免每帧为三张网格反复创建数百个短命数组，触发长 GC 停顿。 */
    private gridBucketPool: WarMan[][] = [];
    /** [2026-08-11 势力本色] 攻/守双方染色 rgba（start 时按 factionId 解析） */
    sideFaction: [string, string] = ['', ''];
    /**
     * 每兵总加成（攻/守），乘在伤害上。把战略层的强弱带进 13 —— 将领、精锐、武将技、
     * 文化、运气都在里面（兵力已除掉，它由精灵数量体现）。兵种相克不受影响：
     * 三类的相对关系不变，只是整体强弱平移。
     */
    private sideBonus: [number, number] = [1, 1];
    /**
     * 八环质量优势里**分给血量**的那一半（攻/守各一个乘数），与 `sideBonus`（分给伤害的那一半）同源。
     * 见 start() 里的拆分说明。1 = 无优势。
     */
    private sideHpMult: [number, number] = [1, 1];
    /** [军事科技] 双方文化区（start 时从 init 存；科技按文化门控，每方按自己的算） */
    sideCulture: [string, string] = ['CENTRAL', 'STEPPE'];
    /** [军事科技] 当前生效年份（跨年时重建分表 + 播报新解锁） */
    private techYear: number = GameConfig.TIME.TIMELINE_START_YEAR;
    /** [军事科技] 年份 getter（由 GameAppCombatHooks 注入；解耦 TimeSystem） */
    private techYearGetter: (() => number) | null = null;
    /** [性能] getSideTechs 的按年缓存（面板每帧调，科技只随跨年变） */
    private techListYear = Number.NaN;
    private techListCache: { attacker: MilitaryTech[]; defender: MilitaryTech[] } | null = null;
    /** [军事科技] 双方兵种分表（key → 基础档 + 该方已解锁科技；🔴 绝不原地改 WAR_TYPES，否则逐场累积爆表） */
    private techStats: [Map<string, WarType & { sight?: number }>, Map<string, WarType & { sight?: number }>] = [new Map(), new Map()];
    /** 成批增援冷却（秒），一次只补一边所以单值 */
    private batchCd = 0;
    /** 开场列阵待命剩余时间（秒）：阶段内全军静止渐显，结束才开打（主人 2026-08-16） */
    deployT = 0;
    /** 列阵推进阶段是否仍在进行（见 MARCH_REL）；解除后整场不再回到列阵 */
    private marching = false;
    /**
     * 🔴 [2026-10-20 主人令「城墙的坍塌不是血量0，是随机形成75.50.25.0四种效果」]
     * 每段城墙/垛墙/栅栏/篱笆的破口档（0.75 / 0.50 / 0.25 / 0），首次用到时随机定下、本场不变（见 wallBreachRatio）。
     */
    private wallBreachRatios = new WeakMap<WarBuilding, number>();
    /** 墙件坍塌前的原始素材名（坍塌会换成残骸贴图；城门连带塌墙要靠原名认出城垛 `_POST`） */
    private wallOrigAsset = new WeakMap<WarBuilding, string>();
    /**
     * 🔴 [2026-10-03] 本场是不是「**真有城墙的攻城战**」（城寨守方、漠北蒙古守方按野战算 —— 见 2026-09-03、
     *    2026-09-19 主人定「城寨/漠北蒙古与野战一致：直接开战」）。
     * 用途只有一个：**分队归队只给野战** —— 主人 2026-08-23 定过「攻城战不再列阵行军……30 秒城墙坍塌后
     * 直接各自索敌接战（aimAt/search）；march 列阵只保留给野战」，所以攻城战不许从后门把队形放回来。
     * 在 start() 里算一次：`isMobeiMongolDefender()` 要查据点表，不能逐帧逐兵算。
     */
    private siegeWithWalls = false;
    /** 两方阵型各自已推进的距离（px），列阵解除后不再使用 */
    private adv: [number, number] = [0, 0];
    /** 开局总兵力（精灵），攻/守各一 —— 补兵触发线按「剩余占比」缩放时当分母 */
    private initPool: [number, number] = [1, 1];
    /** 🔴 [2026-10-22] 小队模式（故事块小仗）；null＝军团战 */
    private skirmish: Scene13SkirmishSpec | null = null;
    /** 1 个精灵代表几个兵：军团战＝本场动态比（按兵多方），小队模式＝1 */
    private troopsPerSprite = SPRITE_TROOPS;
    /** 本场场上人口上限 / 补兵触发线（随 troopsPerSprite 缩放，保持一波≈1 万兵） */
    private sideCap = SIDE_CAP;
    private trigger = TRIGGER;
    /** 尸体保留累加器（每方一个，攒够 1 留一具）：确定性均匀，不随机斑驳。见 corpseKeepChance */
    private corpseAcc: [number, number] = [0, 0];
    private riverCorpseCount = 0;
    private readonly riverCorpseFlow = new WeakMap<Scene13GroundLayerGL, { x: number; y: number }>();
    /** 各方已阵亡人口（象车按 pop 加权，与 initPool 同口径），算留尸/溃逃比例用；每场开局在 initPool 处清零 */
    private deadPop: [number, number] = [0, 0];
    /** 本场已打了多少秒（真实秒，开场列阵也算）。见 HARD_STOP_SEC / NO_KILL_SEC */
    private battleSec = 0;
    public battleSpeed: 1 | 10 = 1;
    /** 上一帧实际推演了几步（倍速受每帧预算限制时 < battleSpeed）；真实时钟的放计闸门按它缩短 */
    private effSpeed = 1;
    private static readonly STEP_BUDGET_MS = 8;
    /** 最近一次有人阵亡的时刻（秒，battleSec 计）。长时间没人死 = 卡住了 */
    private lastKillSec = 0;
    /** 本场是否已报过「打不完」（只报一次，别刷屏也别重复落盘） */
    private stallReported = false;
    /**
     * 「接触交战」循环音景（land_contact）的驱动状态。
     * 🔴 [2026-09-15 主人定]「这个音效主要是近战音效，战斗到后期往往只剩下远程兵了，可以停吗？渐隐。」
     *    改前是一次性开关：接触那一刻起循环，一直垫到演出退场 —— 于是近战全死光、
     *    场上只剩弓弩对射时，绞杀声还在响。现在改成**跟着近战接触实时开关**：
     *    每帧数「有多少近战兵正够得着活人」，>0 就开，连续 MELEE_QUIET_SEC 秒没有就淡出，
     *    近战再接上就淡入。startLoop/stopLoop 本身带淡入淡出，且互相撤销，反复切也不会爆音。
     */
    private meleeContactCount = 0;
    /**
     * 🔴 [2026-10-22 主人令「交战的时候放技能，就好像战斗音效，交战的时候才播放一样」]
     * 连续多少秒没有交战了（判据与战斗音景同一个数 meleeContactCount）；武将技集满后只在交战中才放。
     * 与音景不同：不受播报静音影响（音景是为了不和语音重叠，放计没有这层顾虑）。
     */
    private engagedQuietSec = MELEE_QUIET_SEC;
    /** 连续多少秒没有近战接触了（喂给淡出判据） */
    private meleeQuietSec = 0;
    /** 音景此刻是否开着（只为省掉每帧重复调用，start/stop 本身幂等） */
    private contactSfxOn = false;
    /** 首批素材是否已经全部就绪过一次：之后再有素材加载都不许冻结演出（见 tick 里那道闸） */
    assetsReadyOnce = false;

    /** 攻方主帅武将 id（攻城武器时代判定用） */
    private attackerGeneralId: string | null = null;

    /** 演出判负回调（winner: 'attacker' | 'defender' | 'draw'）——由 GameAppCombatHooks 接 */
    public onDecision: ((winner: 'attacker' | 'defender' | 'draw', survivors: { attacker: number; defender: number }) => void) | null = null;

    // ── 战术模式：武将技集气槽与六计放计循环/玩家钦定系统 ──
    /** 攻/守双方主将 ID（若为无名统帅则为 null，按普将 ×1.00 档位计算） */
    private sideGeneralId: [string | null, string | null] = [null, null];
    /**
     * 🔴 [2026-10-20 主人令「一个武将一个势力，哪个武将登场挂哪个势力的旗帜」]
     * 该侧的**显示势力**：主将自带势力优先（旗/染色/名牌走这个），否则战场势力。
     * 只影响显示，战斗判定仍按 `sideFaction`。
     */
    private displayFaction(side: 0 | 1): string {
        // 🔴 [2026-10-24 主人「城被占武将归占领者，依然生效」] 所有模式：旗号用战场势力（城主）
        // 🔴 [2026-10-26 主人令「有武将的，为什么是叛军？不对呀」「防守方旗帜不显示」]
        //    叛军 panshu 只是**没有武将的据点**的占位：史实内战（如 312 米尔维安大桥 罗马 vs 罗马）开打时，
        //    引擎拿 panshu 占位让两军能互打；照抄它，整侧就是无字叛军旗（看着像没旗）+ 不染势力色 +
        //    直播站队榜写「守方叛军」。带主将的一侧一律回到主将自己的势力
        //    （与 `Army.getDisplayFactionId` / `CombatUI.displayFactionId` 同一口径，只影响显示）。
        return this.resolveDisplayFaction(this.sideFaction[side], this.sideGeneralId[side]);
    }

    /** 显示势力解析：panshu 占位 + 有主将 → 主将自己的势力；其余照旧＝战场势力（城主）。只影响显示。 */
    private resolveDisplayFaction(fid: string | null | undefined, generalId: string | null | undefined): string {
        if (isBlankRebelFaction(fid) && generalId) {
            return getFactionIdOfGeneral(generalId) ?? fid ?? '';
        }
        return fid ?? '';
    }
    /** 攻/守双方是否为名将（名将 ×1.25 / 普将 ×1.00） */
    private sideIsFamous: [boolean, boolean] = [false, false];
    /** 攻/守双方精锐层级（T0=0 .. T4=4，无精锐=null；倍率 1.5 / 1.4 / 1.3 / 1.2 / 1.1 / 1.0） */
    private sideEliteTier: [number | null, number | null] = [null, null];
    /** 攻/守双方当前集气进度（0 ~ 100） */
    private skillGauge: [number, number] = [0, 0];
    /** 攻/守双方每秒集气速率（基准 90 秒满槽 = 100/SCENE13_SKILL_FILL_SEC × 武将档位 × 精锐档位） */
    private skillRatePerSec: [number, number] = [0, 0];
    /** 攻/守双方集气总倍率（用于 UI 展示） */
    private skillRateMult: [number, number] = [1, 1];
    /** 攻/守双方上一次释放的六计类型（对方按放计循环接着放下一计） */
    private lastCastSkill: [TacticalSixSet | null, TacticalSixSet | null] = [null, null];
    /** 【败】已选定、还没倒下的兵（t＝还剩几秒倒下；f＝选定时的阵营，被【并】策反换边了就不再杀） */
    private skillKillQueue: Array<{ m: WarMan; f: 0 | 1; t: number }> = [];
    /** 攻/守双方最近放过的几计（新的在后，最多 SIX_RECENT_NO_REPEAT 个；观众替这一方放的也算） */
    private recentCastSkills: [TacticalSixSet[], TacticalSixSet[]] = [[], []];
    /** 攻/守双方上一次释放的技能四字名称 */
    private lastCastSkillName: [string, string] = ['', ''];
    /** 双方各自已放了几计（每放一计 +1）——判断「对方刚放的那一计我回应过没有」 */
    private skillCastSeq: [number, number] = [0, 0];
    /** 我方已回应到对方第几计（= 对方 skillCastSeq）；对方又放了新计且未回应 ⇒ 按放计循环接着放 */
    private skillAnsweredSeq: [number, number] = [0, 0];
    /** 自动选好的下一计（含随机部分）：同一局面下定死，免得 UI 预告每帧乱跳；局面一变重选 */
    private plannedSkill: [{ key: string; six: TacticalSixSet } | null, { key: string; six: TacticalSixSet } | null] = [null, null];
    /** 玩家手动预点亮（钦定）的下一计；null 表示按放计循环自动选 */
    private queuedSkill: [TacticalSixSet | null, TacticalSixSet | null] = [null, null];
    /** 【攻】振己威持续倒计时（秒）：己方全场士兵伤害、攻速、移速加成（数值见 SKILL_FRENZY_*） */
    private skillFrenzyTimer: [number, number] = [0, 0];
    /** 【敌】固己防持续倒计时（秒）：释放瞬间全军满血 + 持续期间己方士兵受伤减免（数值见 SKILL_SHIELD_*） */
    private skillShieldTimer: [number, number] = [0, 0];
    /** 【混】乱敌阵持续倒计时（秒）：该侧（受害方）士兵陷入混乱——胡乱走动（守城站岗的原地发愣）、不攻击、受一切伤害 ×2 */
    private skillPanicTimer: [number, number] = [0, 0];
    /** 【混】乱敌阵每秒掉血占自身最大生命的比例（由全场在场敌兵平摊「全军初始总兵力 10%」的血量除以 10 秒算出） */
    private skillPanicBleedRate: [number, number] = [0.03, 0.03];
    /** 剧本模式历史胜方阵营（0=攻方 / 1=守方 / null=平局或非指定胜负） */
    private historicalWinnerSide: 0 | 1 | null = null;
    /** 玩家（观众）按官职局部释放六计时的持续计时（斥候本人 / 探马本队 / 先锋本排；将军及以上仍走全军计时） */
    private playerSixFrenzyTimer = 0;
    private playerSixShieldTimer = 0;
    /** 玩家献计在官职范围内的加倍：斥候 ×3、探马 ×2、先锋 ×1.5（将军全军 = 武将同档，不走这里） */
    private playerSixBoost = 1;
    private playerSixPanicMaxTimer = 0;
    /** 双方武将技错开释放冷却（秒）：禁止双方同帧同时放技；同时满槽时攻方（0）先放，守方（1）隔 SKILL_CAST_GAP_SEC 再放 */
    private skillCastCooldown: number = 0;
    /** 本场是否向史实胜方倾斜（历史模式且有史实胜方）：六计效果倍率、绝地反击都看它（充槽 2026-12-01 起双方 1:1） */
    private historyTilt = false;
    /** 历史模式绝地反击：冷却（场景秒）与检查间隔 */
    private rallyCd = 0;
    /** 砍城门音效（剑击＋攻城碎裂混用）上次响的时刻，两键共用 450ms 限流 */
    private gateHitSfxAt = 0;
    private rallyCheckT = 0;
    /**
     * 🔴 [2026-10-20 主人令「攻守双方武将技不要同时释放」]
     * 错开窗口必须盖住整段 Cut-in（skill-cut-in 动画 3s）再留余量：旧值 2.6s < 3s，前一个大字没收尾后一个就弹出，看上去像同时放。
     * 另加**真实时间**闸门：战斗加速时 dt 被放大，游戏秒冷却会被压缩到不足 3 秒真实时间。
     */
    private static readonly SKILL_CAST_GAP_SEC = 3.4;
    /** 下一次允许放技的真实时间（performance.now 毫秒） */
    private skillCastWallUntil: number = 0;

    /** 初始化本场战术模式双方武将技集气槽与速率 */
    private initScene13SkillSystem(init: Scene13WarInit): void {
        const rawAttGid = init.attackerGeneralId?.trim()
            // 🔴 [2026-11-11 主人令「不应该有兜底吧…没有武将的据点，就只有守将，什么都不加成的」] 不再兜底取势力首位武将
            || null;
        const rawDefGid = init.defenderGeneralId?.trim()
            // 🔴 [2026-11-11] 同上：无将据点只有守将（无名将/精锐倍率），不兜底
            || null;
        const defGid = (rawDefGid && rawDefGid !== rawAttGid) ? rawDefGid : null;
        this.sideGeneralId = [rawAttGid, defGid];
        this.skillCastCooldown = 0;
        this.skillCastWallUntil = 0;

        const resolveEliteTier = (eliteName: string | null | undefined, factionId: string | null | undefined, cityId: string | null | undefined, isDef: boolean, generalId: string | null): number | null => {
            const cleanName = eliteName?.trim();
            // 🔴 [2026-10-25 主人令「按标准修改」] 武将专属精锐（条目上的 eliteName/eliteTier）优先按该武将配置定档：
            //    这类番号（例：定襄道行军、河源军）不在势力/据点精锐表里，按名字查不到就会错落到势力精锐档
            //    （唐势力＝玄甲军 T0），把武将自己的精锐档抬高——档位必须和战斗面板/环7 同源，故先查武将配置。
            if (generalId) {
                const gCfg = getGeneralEliteConfig(generalId);
                if (gCfg && (!cleanName || gCfg.name === cleanName)) return gCfg.tier;
            }
            if (cleanName) {
                for (const cfg of Object.values(CITY_ELITE_LEGIONS)) {
                    if (cfg.name === cleanName) return cfg.tier;
                }
            }
            // 🔴 [2026-11-11 主人令「不应该有兜底吧…没有武将的据点，就只有守将，什么都不加成的」]
            //    精锐只跟在场武将走：不再按据点精锐表（isDef && cityId）/ 势力精锐（factionId）兜底定档。
            void factionId; void cityId; void isDef;
            return null;
        };

        const ELITE_RATE_MULTS: Record<number, number> = { 0: 1.5, 1: 1.4, 2: 1.3, 3: 1.2, 4: 1.1 };
        // 🔴 [2026-10-25 主人令「战术模式中，降低武将释放技能的次数」] 基准 45 秒 → **90 秒**满槽（频率减半），
        //    再乘名将/精锐倍率；直播观众花钱放计不走这里（见 castViewerSkill）。
        const BASE_RATE = 100 / SCENE13_SKILL_FILL_SEC; // 普将+无精锐基准 90 秒满槽

        for (const f of [0, 1] as const) {
            const gid = this.sideGeneralId[f];
            const isDef = f === 1;
            const tier = resolveEliteTier(
                isDef ? init.defenderEliteName : init.attackerEliteName,
                isDef ? init.defenderFactionId : init.attackerFactionId,
                isDef ? init.defenderCityId : null,
                isDef,
                gid,
            );
            this.sideEliteTier[f] = tier;
            const profile = gid ? getGeneralProfile(gid) : null;
            const famous = profile?.tier === 'famous';
            this.sideIsFamous[f] = famous;
            const genMult = famous ? 1.25 : 1.0;
            const eliteMult = (tier !== null && ELITE_RATE_MULTS[tier] !== undefined) ? ELITE_RATE_MULTS[tier] : 1.0;
            this.skillRateMult[f] = +(genMult * eliteMult).toFixed(2);
            this.skillRatePerSec[f] = BASE_RATE * genMult * eliteMult;
            this.skillGauge[f] = 0;
            this.lastCastSkill[f] = null;
            this.recentCastSkills[f] = [];
            this.lastCastSkillName[f] = '';
            this.queuedSkill[f] = null;
            this.skillCastSeq[f] = 0;
            this.skillAnsweredSeq[f] = 0;
            this.plannedSkill[f] = null;
            this.skillFrenzyTimer[f] = 0;
            this.skillShieldTimer[f] = 0;
            this.skillPanicTimer[f] = 0;
        }
        this.historicalWinnerSide = init.historicalWinner === 'attacker' ? 0 : init.historicalWinner === 'defender' ? 1 : null;
        // 🔴 [2026-11-16 主人令「两个都改」] 历史模式让画面胜负贴近史实，只走六计（八环已不进战术模式）：
        //    ① 充槽：🔴 2026-12-01 主人令双方 1:1（HIST_WIN_MULT＝HIST_LOSE_MULT＝1，乘了不变）；② 绝地反击见 stepSkill 充槽处。与海战 NavalBattleSim 同一套数。
        this.rallyCd = 0;
        this.rallyCheckT = 0;
        // ⚠️ 不能再用 isScriptPeriod()：剧本模式 11-12 已删、它恒 false ⇒ 原「剧本期」倾斜一直没生效。
        //    🔴 [2026-11-19 主人令「请和历史模式同步」] 改按「本场有史实胜方」判，不再看 gameMode：
        //    即时战斗（?quickbattle=1）的经典战与历史模式用同一套倾斜（六计效果倍率 + 绝地反击；充槽 1:1）。
        //    随机/自由战斗、乱斗、平局没有史实胜方（historicalWinnerSide = null），照旧不倾斜。
        this.historyTilt = this.historicalWinnerSide !== null;
        if (this.historyTilt && this.historicalWinnerSide !== null) {
            const w = this.historicalWinnerSide, l: 0 | 1 = w === 0 ? 1 : 0;
            this.skillRatePerSec[w] *= HIST_WIN_MULT;
            this.skillRateMult[w] = +(this.skillRateMult[w] * HIST_WIN_MULT).toFixed(2);
            this.skillRatePerSec[l] *= HIST_LOSE_MULT;
            this.skillRateMult[l] = +(this.skillRateMult[l] * HIST_LOSE_MULT).toFixed(2);
        }
        this.playerSixFrenzyTimer = 0;
        this.playerSixShieldTimer = 0;
        this.playerSixPanicMaxTimer = 0;
        this.skillKillQueue = [];
        // 🔴 [2026-10-22] 小队模式没有武将：不集气、不放武将技
        if (init.skirmish) {
            this.sideGeneralId = [null, null];
            this.skillRatePerSec[0] = 0;
            this.skillRatePerSec[1] = 0;
        }
    }

    /**
     * 自动选下一计（玩家没钦定时）：
     *   ① 放计循环（见 SIX_CYCLE_NEXT / pickCycleSkill）：从对方上一计的下一计起顺着圈找，
     *      须在本方当前形势的计池里、不在自己最近三计里、不是对方上一计；
     *   ② 开场第一计（双方都还没放过）：优先本武将该形势的专属计，否则在池里随机。
     *   计池（六计三类见 `SIX_SET_TO_TRI_CLASS`：攻·胜=优势 / 敌·混=均势 / 并·败=劣势）：
     *     优势＝攻胜敌混；均势＝六计全有；劣势＝并败敌混 —— 「败」只有均势、劣势时才放得出。
     *   同一局面（形势、对方第几计、我上一计）下结果定死，UI 预告不乱跳。
     */
    private resolveAutoNextSkill(f: 0 | 1, precomputedPops?: readonly [number, number]): TacticalSixSet {
        const ef: 0 | 1 = f === 0 ? 1 : 0;
        // 双方当前战力比（场上存活人口 + 后备池人口）
        let myPop = 0, foePop = 0;
        if (precomputedPops) {
            myPop = precomputedPops[f];
            foePop = precomputedPops[ef];
        } else {
            for (const m of this.men) {
                if (m.hp <= 0) continue;
                if (m.f === f) myPop += m.pop || 1;
                else foePop += m.pop || 1;
            }
            for (const sp of this.spawns) {
                if (sp.pool <= 0) continue;
                if (sp.f === f) myPop += sp.pool * Math.max(1, sp.pop);
                else foePop += sp.pool * Math.max(1, sp.pop);
            }
        }
        const ratio = myPop / Math.max(1, foePop);
        const stance: 'adv' | 'bal' | 'dis' = ratio >= 1.15 ? 'adv' : (ratio <= 0.85 ? 'dis' : 'bal');
        const last = this.lastCastSkill[f];
        const oppNew = this.skillCastSeq[ef] > this.skillAnsweredSeq[f] ? this.lastCastSkill[ef] : null;
        const key = `${stance}|${oppNew ?? '-'}|${this.skillCastSeq[ef]}|${this.skillCastSeq[f]}|${last ?? '-'}`;
        const planned = this.plannedSkill[f];
        if (planned && planned.key === key) return planned.six;

        const pool: readonly TacticalSixSet[] = SIX_POOL_BY_STANCE[stance];
        const usable = (s: TacticalSixSet | undefined): s is TacticalSixSet => !!s && s !== last && pool.includes(s);
        // ① 放计循环：从「对方上一计的下一计」起顺着圈找（对方还没放过就从「我上一计的下一计」起）
        let six: TacticalSixSet | undefined = pickCycleSkill(
            this.lastCastSkill[ef] ?? last, pool, this.recentCastSkills[f], this.lastCastSkill[ef]);
        // ② 开场第一计（双方都还没放过）：本武将该形势专属计优先
        if (!six) {
            const gid = this.sideGeneralId[f];
            if (gid) {
                const profile = getGeneralProfile(gid);
                const sigId = stance === 'adv'
                    ? (f === 0 ? (profile?.atkAdvantageSkillId ?? profile?.advantageSkillId) : (profile?.defAdvantageSkillId ?? profile?.advantageSkillId))
                    : stance === 'dis'
                        ? (f === 0 ? (profile?.atkDisadvantageSkillId ?? profile?.disadvantageSkillId) : (profile?.defDisadvantageSkillId ?? profile?.disadvantageSkillId))
                        : (f === 0 ? (profile?.atkBalanceSkillId ?? profile?.balanceSkillId ?? profile?.tacticalSkillId) : (profile?.defBalanceSkillId ?? profile?.balanceSkillId ?? profile?.tacticalSkillId));
                const entry = sigId ? getTacticalSkillEntry(sigId) : null;
                const sig = entry ? EFFECT_TO_SIX_SET[entry.baseEffect] : undefined;
                if (usable(sig)) six = sig;
            }
        }
        if (!six) {
            const rest = pool.filter((s) => s !== last);
            six = rest[Math.floor(Math.random() * rest.length)] ?? pool[0];
        }
        this.plannedSkill[f] = { key, six };
        return six;
    }

    /** 玩家在 UI 上点击六计徽章：预点亮（钦定）下一计，再次点击同枚则取消钦定恢复自动选计 */
    public setScene13QueuedSkill(sideOrF: 0 | 1 | 'attacker' | 'defender', six: TacticalSixSet | null): void {
        const f: 0 | 1 = (sideOrF === 0 || sideOrF === 'attacker') ? 0 : 1;
        if (this.skillRatePerSec[f] <= 0) return;
        this.queuedSkill[f] = this.queuedSkill[f] === six ? null : six;
    }

    /** 供 CombatUI 实时读取战术模式双方的集气槽与六计状态 */
    /** 🔴 [2026-10-22] 本场是不是小队模式（故事块小仗）；界面与布景据此隐藏军团战专属的东西 */
    public isSkirmish(): boolean { return this.skirmish !== null; }

    /**
     * 🔴 [2026-10-23 主人「技能槽保持原定不动。既然观众花钱了，就可以直接释放。想放多少次放多少次」]
     * 直播观众替某一方放计：不走技能槽（槽照旧自己集气、自己放），只守「两计不许同时放」那道闸。
     *   'cast'＝放出去了；'wait'＝上一计的大字还没播完，稍后再试；'closed'＝这一仗没在打（没开打/布阵中/已分胜负）。
     * paid＝这一计是观众花钱放的（大字另有打赏标记）。
     */
    public castViewerSkill(side: 0 | 1, six: TacticalSixSet, viewerName: string, paid = false): 'cast' | 'wait' | 'closed' {
        if (!this.active || this.over) return 'closed';
        if (this.deployT > 0) return 'wait';
        // 🔴 [2026-11-07 主人定·战术模式「乱入者 VS 维序者」]
        //    观众可站在乱入者或维序者任一侧释放六计；若己方代表（乱入者或维序者）正在阵亡读秒，则六计留在队列里等其复活后再放。
        const rep = (this.playerSetup && side === this.playerSetup.side) ? this.heroMan : this.keeperMan;
        if (rep && rep.hp <= 0) return 'wait';
        const targetSide: 0 | 1 = side;
        const wallNow = performance.now();
        // 两计不许同时放：上一计大字没收尾就稍后再试（战术模式六计只播 DE 音效，不再阻塞等待 TTS 语音）
        if (wallNow < this.skillCastWallUntil) return 'wait';
        this.skillCastCooldown = Scene13WarLayer.SKILL_CAST_GAP_SEC;
        this.skillCastWallUntil = wallNow + Scene13WarLayer.SKILL_CAST_GAP_SEC * 1000 / this.effSpeed;
        this.viewerCaster = { name: viewerName, paid };
        try { this.triggerScene13Skill(targetSide, six); } finally { this.viewerCaster = null; }
        return 'cast';
    }

    /** 渲染层每帧各读一次；持续余效直接跟随战斗计时，不另存第二份 Buff 状态。 */
    public getScene13SkillVisualState(f: 0 | 1): Scene13SkillVisualState {
        return {
            frenzy: Math.max(0, this.skillFrenzyTimer[f]),
            shield: Math.max(0, this.skillShieldTimer[f]),
            panic: Math.max(0, this.skillPanicTimer[f]),
        };
    }

    public hasExtraPlayerSkillVisuals(): boolean {
        return this.playerSixFrenzyTimer > 0
            || this.playerSixShieldTimer > 0
            || this.playerSixPanicMaxTimer > 0;
    }

    public getUnitSkillVisualState(m: WarMan): Scene13SkillVisualState {
        const affects = this.playerLiveAffects(m);
        return {
            frenzy: Math.max(0, this.skillFrenzyTimer[m.f], affects ? this.playerSixFrenzyTimer : 0),
            shield: Math.max(0, this.skillShieldTimer[m.f], affects ? this.playerSixShieldTimer : 0),
            panic: Math.max(0, this.skillPanicTimer[m.f], m.playerPanicTimer ?? 0),
        };
    }

    /** 释放爆发按真实毫秒播放：5× 加速时仍能让直播观众看清，且绝不参与战斗结算。 */
    private spawnSkillVfx(
        f: 0 | 1,
        six: TacticalSixSet,
        x: number,
        y: number,
        playerCast: boolean,
        targets: WarMan[],
        points: Scene13SkillVfxPoint[],
    ): void {
        const dur = SKILL_CAM_SEC;
        const dir = this.advanceVec[f];
        this.skillVfx.push({
            six, side: f, x, y,
            angle: Math.atan2(dir.y, dir.x),
            startMs: performance.now(), dur, playerCast, paid: this.viewerCaster?.paid === true, targets, points,
        });
        // 正常 3.4 秒释放闸下最多同时存在一条；上限只防调试接口异常连发造成无界增长。
        if (this.skillVfx.length > 12) this.skillVfx.splice(0, this.skillVfx.length - 12);
    }

    /** 正在替哪位观众放计（大字上带他的名字） */
    private viewerCaster: { name: string; paid: boolean } | null = null;
    /** 这一方刚放的那一计叫什么（直播播报用） */
    public lastSkillNameOf(side: 0 | 1): string { return this.lastCastSkillName[side] ?? ''; }
    /** 这一方现在显示的势力名（直播面板用） */
    public sideDisplayFactionId(side: 0 | 1): string { return this.displayFaction(side); }

    public getScene13SkillState() {
        if (!this.active && !this.lingering) return null;
        let pop0 = 0, pop1 = 0;
        for (const m of this.men) {
            if (m.hp <= 0) continue;
            if (m.f === 0) pop0 += m.pop || 1;
            else pop1 += m.pop || 1;
        }
        for (const sp of this.spawns) {
            if (sp.pool <= 0) continue;
            if (sp.f === 0) pop0 += sp.pool * Math.max(1, sp.pop);
            else pop1 += sp.pool * Math.max(1, sp.pop);
        }
        const pops: readonly [number, number] = [pop0, pop1];
        const buildSide = (f: 0 | 1) => {
            const autoNext = this.resolveAutoNextSkill(f, pops);
            // 对方「刚放、我还没回应」的那一计（= 自动选计真正会去克的目标）；已回应过就不再算新招
            const oppNew = this.skillCastSeq[1 - f] > this.skillAnsweredSeq[f] ? this.lastCastSkill[1 - f] : null;
            return {
                // 小队模式或无充能速率（不集气、不放武将技）不显示武将技栏；观众放计不走此槽，不受影响
                hasGeneral: !this.skirmish && this.skillRatePerSec[f] > 0,
                generalId: this.sideGeneralId[f],
                isFamous: this.sideIsFamous[f],
                // 🔴 [2026-11-03] 档位名走五级制（传奇/战略/战术/知名/存在），不再显示 T0–T4 代号
                eliteTier: this.sideEliteTier[f] !== null ? (getEliteTierDisplayName(this.sideEliteTier[f]!) || null) : null,
                rateMult: this.skillRateMult[f],
                /** 本场史实充槽倾斜倍率（2026-12-01 起双方 1:1，恒为 1）：CombatUI 的集气倍率说明据此拆出基础倍率 */
                tiltMult: (this.historyTilt && this.historicalWinnerSide !== null)
                    ? (this.historicalWinnerSide === f ? HIST_WIN_MULT : HIST_LOSE_MULT)
                    : 1,
                gauge: this.skillGauge[f],
                ratePerSec: this.skillRatePerSec[f],
                lastCastSkill: this.lastCastSkill[f],
                lastCastSkillName: this.lastCastSkillName[f],
                queuedSkill: this.queuedSkill[f],
                autoNextSkill: autoNext,
                oppLastCast: this.lastCastSkill[1 - f],
                /** 对方刚放、尚未被我回应的一计（null = 没有新招要拆） */
                oppNewCast: oppNew,
                frenzySec: Math.max(0, this.skillFrenzyTimer[f]),
                shieldSec: Math.max(0, this.skillShieldTimer[f]),
                panicSec: Math.max(0, this.skillPanicTimer[f]),
                isSiege: this.battleType === 'siege',
            };
        };
        return {
            attacker: buildSide(0),
            defender: buildSide(1),
        };
    }

    /** 推进双方集气槽与六计持续状态计时（在 step 中调用） */
    private tickScene13Skills(dt: number, deploying: boolean): void {
        for (const f of [0, 1] as const) {
            if (this.skillFrenzyTimer[f] > 0) this.skillFrenzyTimer[f] = Math.max(0, this.skillFrenzyTimer[f] - dt);
            if (this.skillShieldTimer[f] > 0) this.skillShieldTimer[f] = Math.max(0, this.skillShieldTimer[f] - dt);
            if (this.skillPanicTimer[f] > 0) this.skillPanicTimer[f] = Math.max(0, this.skillPanicTimer[f] - dt);
        }
        if (this.playerSixFrenzyTimer > 0) this.playerSixFrenzyTimer = Math.max(0, this.playerSixFrenzyTimer - dt);
        if (this.playerSixShieldTimer > 0) this.playerSixShieldTimer = Math.max(0, this.playerSixShieldTimer - dt);
        if (this.playerSixPanicMaxTimer > 0) {
            this.playerSixPanicMaxTimer = Math.max(0, this.playerSixPanicMaxTimer - dt);
            for (const m of this.men) {
                if ((m.playerPanicTimer ?? 0) > 0) {
                    m.playerPanicTimer = Math.max(0, m.playerPanicTimer! - dt);
                    if (m.playerPanicTimer === 0) {
                        m.casterPanic = undefined;
                        m.casterConvertF = undefined;
                    }
                }
            }
        }
        if (this.skillCastCooldown > 0) {
            this.skillCastCooldown = Math.max(0, this.skillCastCooldown - dt);
        }
        if (deploying || this.over) return;
        this.stepSkillKills(dt);
        for (const f of [0, 1] as const) {
            if (this.skillRatePerSec[f] <= 0) continue;
            this.skillGauge[f] = Math.min(100, this.skillGauge[f] + this.skillRatePerSec[f] * dt);
        }
        // 🔴 [2026-11-16 主人令「两个都改」] 历史模式绝地反击：史实胜方兵力落后到对方 0.8 倍 → 技能槽立刻充满
        //    （照常等交战时放出），两次至少隔 RALLY_GAP_SEC。与海战 NavalBattleSim 同一套数。
        if (this.rallyCd > 0) this.rallyCd = Math.max(0, this.rallyCd - dt);
        this.rallyCheckT -= dt;
        if (this.rallyCheckT <= 0 && this.rallyCd <= 0 && this.historyTilt && this.historicalWinnerSide !== null
            && this.skillRatePerSec[this.historicalWinnerSide] > 0) {   // 小队模式不集气，也不反击
            this.rallyCheckT = 0.5;
            const live = this.getLiveTroops();
            const w = this.historicalWinnerSide;
            const mine = live ? (w === 0 ? live.attacker : live.defender) : 0;
            const foe = live ? (w === 0 ? live.defender : live.attacker) : 0;
            if (foe > 0 && mine / foe < RALLY_RATIO) {
                this.skillGauge[w] = 100;
                this.rallyCd = RALLY_GAP_SEC;
            }
        }
        // 严禁同时释放：按 [0(攻方), 1(守方)] 顺序检视，同时满槽时攻方优先释放；
        // 之后进入错开窗口（游戏秒 + 真实秒双闸），前一方 Cut-in 完整收尾后另一方才能放
        const wallNow = performance.now();
        // 集满的计只在交战中放（与战斗音景同一判据，连续 MELEE_QUIET_SEC 秒没交战才算停）；没交战就攒着，不浪费
        const engaged = this.engagedQuietSec < MELEE_QUIET_SEC;
        const anyFull = this.skillGauge[0] >= 100 || this.skillGauge[1] >= 100;
        if (engaged && anyFull && this.skillCastCooldown <= 0 && wallNow >= this.skillCastWallUntil) {
            for (const f of [0, 1] as const) {
                if (this.skillGauge[f] >= 100) {
                    this.skillGauge[f] = 0;
                    const chosen = this.queuedSkill[f] ?? this.resolveAutoNextSkill(f);
                    this.queuedSkill[f] = null; // 释放后清空手动钦定，回归放计循环
                    this.skillCastCooldown = Scene13WarLayer.SKILL_CAST_GAP_SEC;
                    this.skillCastWallUntil = wallNow + Scene13WarLayer.SKILL_CAST_GAP_SEC * 1000 / this.effSpeed;
                    this.triggerScene13Skill(f, chosen);
                    break;
                }
            }
        }
    }

    /** 【胜】增己兵专用：立即从该侧 9 个出兵口一次性刷出全部 6% 增援士兵参战 */
    /** 某方正在交手的士兵重心（没人交手取全体重心）：计策落下的地方，给镜头看 */
    private sideFrontCentroid(f: 0 | 1): [number, number] {
        let cx = 0, cy = 0, n = 0;
        for (const m of this.men) if (m.f === f && m.hp > 0 && !m.siegeW && m.foe) { cx += m.x; cy += m.y; n++; }
        return n > 0 ? [cx / n, cy / n] : this.sideCentroid(f);
    }

    /** 本方在场士兵的重心（无人时取出兵口） */
    private sideCentroid(f: 0 | 1): [number, number] {
        let cx = 0, cy = 0, n = 0;
        for (const m of this.men) if (m.f === f && m.hp > 0 && !m.siegeW) { cx += m.x; cy += m.y; n++; }
        if (n > 0) return [cx / n, cy / n];
        const sp = this.spawns.find((q) => q.f === f);
        return [sp?.x ?? this.worldCX, sp?.y ?? this.worldCY];
    }

    /** 取受影响士兵最密集一团的重心（防分兵、多路列阵或守城四门分散时算术平均落到中间空地） */
    private denseClusterCenter(targets: WarMan[], fallbackX: number, fallbackY: number): [number, number] {
        const list = targets.filter((m) => !m.siegeW);
        if (list.length === 0) return [fallbackX, fallbackY];
        if (list.length === 1) return [list[0].x, list[0].y];
        const CELL = 140;
        const buckets = new Map<number, WarMan[]>();
        const keyOf = (gx: number, gy: number) => ((gx + 32768) << 16) | ((gy + 32768) & 0xffff);
        const visitedCells = new Set<number>();
        for (const m of list) {
            const gx = Math.floor(m.x / CELL);
            const gy = Math.floor(m.y / CELL);
            const k = keyOf(gx, gy);
            let arr = buckets.get(k);
            if (!arr) { arr = []; buckets.set(k, arr); }
            arr.push(m);
        }
        let bestGX = 0, bestGY = 0, bestScore = -1;
        for (const m of list) {
            const gx = Math.floor(m.x / CELL);
            const gy = Math.floor(m.y / CELL);
            const ck = keyOf(gx, gy);
            if (visitedCells.has(ck)) continue;
            visitedCells.add(ck);
            let score = 0;
            for (let dx = -1; dx <= 1; dx++) {
                for (let dy = -1; dy <= 1; dy++) {
                    const arr = buckets.get(keyOf(gx + dx, gy + dy));
                    if (!arr) continue;
                    for (const u of arr) score += u.foe ? 1.05 : 1.0;
                }
            }
            if (score > bestScore) {
                bestScore = score;
                bestGX = gx;
                bestGY = gy;
            }
        }
        let sx = 0, sy = 0, n = 0;
        for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                const arr = buckets.get(keyOf(bestGX + dx, bestGY + dy));
                if (!arr) continue;
                for (const m of arr) { sx += m.x; sy += m.y; n++; }
            }
        }
        return n > 0 ? [sx / n, sy / n] : [fallbackX, fallbackY];
    }

    /** 从某方的后备池（下一波）里扣掉 quotaPop 人口；randomNonCommander=true 时按兵种集中扣完一类再换下一类，不分散 */
    private drainSidePool(side: 0 | 1, quotaPop: number, randomNonCommander = false, preferredKey?: string): Array<{ key: string; pop: number }> {
        const taken: Array<{ key: string; pop: number }> = [];
        const sps = this.spawns.filter((sp) => sp.f === side && !sp.playerElite && (!randomNonCommander || !sp.commander) && sp.pool > 0);
        if (randomNonCommander) {
            const byKey = new Map<string, typeof sps>();
            for (const sp of sps) {
                let list = byKey.get(sp.key);
                if (!list) { list = []; byKey.set(sp.key, list); }
                list.push(sp);
            }
            const keys = [...byKey.keys()];
            for (let i = keys.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                const tmp = keys[i];
                keys[i] = keys[j];
                keys[j] = tmp;
            }
            if (preferredKey && byKey.has(preferredKey)) {
                const idx = keys.indexOf(preferredKey);
                if (idx > 0) { keys.splice(idx, 1); keys.unshift(preferredKey); }
            }
            for (const k of keys) {
                const group = byKey.get(k)!;
                for (const sp of group) {
                    while (quotaPop > 0 && sp.pool > 0) {
                        const unit = Math.max(1, sp.pop);
                        sp.pool--;
                        quotaPop -= unit;
                        taken.push({ key: sp.key, pop: unit });
                    }
                    if (quotaPop <= 0) break;
                }
                if (quotaPop <= 0) break;
            }
            return taken;
        }
        let idx = 0, guard = 0;
        while (quotaPop > 0 && sps.some((sp) => sp.pool > 0) && guard++ < 100000) {
            const sp = sps[idx % sps.length]; idx++;
            if (sp.pool <= 0) continue;
            const unit = Math.max(1, sp.pop);
            sp.pool--;
            quotaPop -= unit;
            taken.push({ key: sp.key, pop: unit });
        }
        return taken;
    }

    /**
     * 🔴 [2026-10-27 主人令「增兵没有偷袭的感觉，改成从敌方第一波的 9 个出兵口出兵」]
     * 【胜】增兵的伏兵落点：本方第 i 口的兵从敌方第 i 口（不含主将队、玩家精锐）冒出来。
     *   · 攻城战攻方放计：🔴 [2026-10-27 主人令「攻方释放的地点是守方第一波的出兵口，不是墙根」]
     *     用守方第一波在城外列阵的出兵口（defOutsideBase + outFwd/outSide，与第一波守军出生点同一处），
     *     兵在口后排开，排法同第一波守军（该阵位本就排在墙外，不会进城墙圈）；城外守军打光后阵位照样能出兵。
     *   · 野战与攻城战（攻守双方一致）：🔴 [2026-11-01 主人令「攻城战中，守军的敌战计，增兵是在城内，请修改为和攻方一致的效果，在城外」]
     *     优先从敌军斜后方（城外）伏兵杀出；无在场敌兵时回退到敌方出兵口。
     * 返回 [锚点 x, y, 前进方向, 横排方向]；前进方向朝敌军（从敌方后方往前打）。
     */
    private ambushAnchors(f: 0 | 1): Array<{ x: number; y: number; fwd: { x: number; y: number }; side: { x: number; y: number } }> {
        const ef: 0 | 1 = f === 0 ? 1 : 0;
        const enemyPorts = this.spawns.filter((sp) => sp.f === ef && !sp.playerElite && !sp.commander);
        const flank = this.ambushFlankAnchors(f, Math.max(1, this.spawns.filter((sp) => sp.f === f && !sp.playerElite && !sp.commander).length));
        if (flank.length > 0) return flank;
        if (this.battleType === 'siege' && this.deCity && ef === 1) {
            const B = this.defOutsideBase();
            const ports = enemyPorts.filter((sp) => sp.outFwd !== undefined && sp.outSide !== undefined);
            return ports.map((sp) => ({
                x: B.x + B.fwd.x * sp.outFwd! + B.side.x * sp.outSide!,
                y: B.y + B.fwd.y * sp.outFwd! + B.side.y * sp.outSide!,
                fwd: B.fwd, side: B.side,
            }));
        }
        // 敌军从敌口往本方推进，伏兵在敌口追着敌军背后打 ⇒ 前进方向与敌军同向 = advanceVec[ef]
        return enemyPorts.map((sp) => ({ x: sp.x, y: sp.y, fwd: this.advanceVec[ef], side: this.sideVec[ef] }));
    }

    /**
     * 🔴 [2026-10-30 主人「敌战计偷袭增兵，不要从敌方营寨的出兵口出，好像敌方出兵似的」]
     * 【敌】伏兵改为从敌军**斜后方**杀进来（我方左手 0°、正前 90°，即 45° 左后或 135° 右后）。
     * 🔴 [2026-10-30 修复两翼割裂与距离失真]：
     *   · 每次伏兵集中从**同一侧斜后翼**（45° 或 135° 中空地更开阔、不贴边/不落水/不进城墙的一侧，两侧都开阔则随机一侧）整军杀出，
     *     避免拆成相隔两千像素的两半导致镜头对在两翼中间的空地上；
     *   · 沿所选 45°/135° 斜线方向直接量敌阵外沿（去掉两头各 10% 散兵后的 90% 分位），再往斜后方外推 AMBUSH_CLEARANCE（800px；
     *     🔴 2026-10-30 主人定「都 800」：野战、攻城同一个值，不按地图／城型分档），
     *     既不会贴脸刷在敌兵堆里，也不会被横向宽阵型连累推到地图边缘；
     *   · 各分队沿与斜线垂直的方向紧凑排开（间距 AMBUSH_FLANK_GAP=56px），队头顺着斜线直插敌军前线重心。
     */
    private ambushFlankAnchors(f: 0 | 1, count: number): Array<{ x: number; y: number; fwd: { x: number; y: number }; side: { x: number; y: number } }> {
        const ef: 0 | 1 = f === 0 ? 1 : 0;
        const enemies = this.men.filter((m) => m.f === ef && m.hp > 0 && !m.siegeW);
        if (enemies.length === 0) return [];
        const AMBUSH_CLEARANCE = 800;   // 🔴 2026-10-30 主人定「都 800」：野战／攻城一律 800px（原 420px 太贴脸，进了敌弓 220px 射程边）
        const AMBUSH_FLANK_GAP = 56;
        const adv = this.advanceVec[f];          // 本方进攻方向：往这个方向走就是敌后
        const side = this.sideVec[f];
        const [fx, fy] = this.sideFrontCentroid(ef);
        const P0 = { x: fx, y: fy };
        const R2 = Math.SQRT1_2;

        type WingCand = {
            sign: 1 | -1;
            pts: Array<{ x: number; y: number; fwd: { x: number; y: number }; side: { x: number; y: number } }>;
            penalty: number;
        };
        const buildWing = (sign: 1 | -1): WingCand => {
            // 斜线方向（我方 45° / 135° = 敌方斜后方）；队头朝向敌阵 = -diag；分队横排方向与斜线垂直
            const diag = { x: (adv.x + side.x * sign) * R2, y: (adv.y + side.y * sign) * R2 };
            const inward = { x: -diag.x, y: -diag.y };
            const colSide = { x: (adv.x - side.x * sign) * R2, y: (adv.y - side.y * sign) * R2 };
            // 敌军在当前斜线方向上的投影（去掉外端 10% 散兵），从敌阵斜后外沿再往外留出 AMBUSH_CLEARANCE
            const projs = enemies.map((m) => (m.x - P0.x) * diag.x + (m.y - P0.y) * diag.y).sort((a, b) => a - b);
            const idx90 = Math.min(projs.length - 1, Math.max(0, Math.floor(projs.length * 0.9)));
            const outerDiag = Math.max(80, projs[idx90] ?? 80);
            const dist = outerDiag + AMBUSH_CLEARANCE;

            const pts: Array<{ x: number; y: number; fwd: { x: number; y: number }; side: { x: number; y: number } }> = [];
            let penalty = 0;
            for (let i = 0; i < count; i++) {
                const along = (i - (count - 1) / 2) * AMBUSH_FLANK_GAP;
                const rawX = P0.x + diag.x * dist + colSide.x * along;
                const rawY = P0.y + diag.y * dist + colSide.y * along;
                let [x, y] = this.fieldBound(rawX, rawY);
                penalty += Math.hypot(x - rawX, y - rawY);
                // 攻城：不许进城墙圈，沿外侧方向再推
                for (let k = 0; k < 12 && this.battleType === 'siege' && this.insideRing(x, y); k++) {
                    [x, y] = this.fieldBound(x - inward.x * 60, y - inward.y * 60);
                    penalty += 80;
                }
                if (this.battleType === 'siege' && this.insideRing(x, y)) {
                    penalty += 5000;
                    continue;
                }
                // 水面：往敌阵方向挪到陆地
                for (let k = 0; k < 8 && this.isWaterAt(x, y); k++) {
                    [x, y] = this.fieldBound(x + inward.x * 40, y + inward.y * 40);
                    penalty += 50;
                }
                pts.push({ x, y, fwd: inward, side: colSide });
            }
            return { sign, pts, penalty };
        };

        const wLeft = buildWing(-1);
        const wRight = buildWing(1);
        const pick =
            wLeft.pts.length !== wRight.pts.length
                ? (wLeft.pts.length > wRight.pts.length ? wLeft : wRight)
                : Math.abs(wLeft.penalty - wRight.penalty) > 60
                    ? (wLeft.penalty < wRight.penalty ? wLeft : wRight)
                    : (Math.random() < 0.5 ? wLeft : wRight);
        return pick.pts;
    }

    private spawnImmediateSkillReinforcements(
        f: 0 | 1,
        addTotalPop: number,
        keys?: string[],
        vfxTargets?: WarMan[],
        ambush = false,
        customAnchors?: Array<{ x: number; y: number; fwd: { x: number; y: number }; side: { x: number; y: number } }>,
    ): void {
        const mySpawns = this.spawns.filter((sp) => sp.f === f && !sp.playerElite);
        if (mySpawns.length === 0) return;
        const anchors = ambush ? (customAnchors && customAnchors.length > 0 ? customAnchors : this.ambushAnchors(f)) : [];
        const ambushOn = anchors.length > 0;
        // 伏兵只从本方 9 口出（主将队不出），一口对一敌口
        const srcSpawns = ambushOn ? mySpawns.filter((sp) => !sp.commander) : mySpawns;
        if (srcSpawns.length === 0) return;

        let remainingPop = addTotalPop;
        const uFwd = this.advanceVec[f];
        const uSide = this.sideVec[f];
        const [efx, efy] = ambushOn ? this.sideFrontCentroid(f === 0 ? 1 : 0) : [0, 0];

        for (const s of srcSpawns) s.slotN = 0;
        const ensuredKeys = new Set<string>();
        let idx = 0;
        while (remainingPop > 0) {
            const si = idx % srcSpawns.length;
            const s = srcSpawns[si];
            idx++;
            const manKey = keys && keys.length ? keys[(idx - 1) % keys.length] : s.key;
            // 换了兵种（【敌】伏兵统一用最快兵种 / 【并】保留敌方兵种）时，每人代表的兵数按那个兵种的出兵口算
            const manPop = manKey === s.key ? s.pop : (this.spawns.find((o) => o.key === manKey && o.f === f)?.pop ?? s.pop);
            const unitPop = Math.max(1, manPop);
            remainingPop -= unitPop;
            s.spawned++;
            // 🔴 [2026-11-01 主人令「敌战计的增兵，请每两人就给一面旗帜，不然看不出是谁」]
            const bearer = ambush ? ((idx - 1) % 2 === 0) : (s.spawned % FLAG_EVERY === 0);
            const slotIdx = s.slotN++;
            const files = this.filesOfSide(s.key, f);
            const sp = marchSpacingOf(s.key);
            const spDep = marchDepthSpacingOf(s.key);
            const dep = ((slotIdx / files) | 0) * spDep;
            const slotY = ((slotIdx % files) - (files - 1) / 2) * sp;
            let spawnX: number, spawnY: number;
            if (ambushOn) {
                const a = anchors[si % anchors.length];
                // 锚点＝敌阵两翼外侧的包抄点（见 ambushFlankAnchors；算不出时退回敌方出兵口），兵在锚点后（-fwd）排开
                [spawnX, spawnY] = this.fieldBound(
                    a.x - a.fwd.x * dep + a.side.x * slotY,
                    a.y - a.fwd.y * dep + a.side.y * slotY,
                );
            } else {
                [spawnX, spawnY] = this.fieldBound(
                    s.x - uFwd.x * dep + uSide.x * slotY,
                    s.y - uFwd.y * dep + uSide.y * slotY,
                );
                if (s.f === 1 && this.battleType === 'siege' && this.deCity) [spawnX, spawnY] = this.settleCitySpawn(spawnX, spawnY, manKey);
            }
            const tgt = ambushOn
                ? { x: efx, y: efy }
                : this.nearestEnemySpawn(s) ?? this.enemyCen[1 - s.f] ?? { x: this.worldCX, y: this.worldCY };
            const jx = (Math.random() - 0.5) * 2 * AIM_JITTER;
            const jy = (Math.random() - 0.5) * 2 * AIM_JITTER;
            // 🔴 [2026-10-24] 【并】夺兵从敌方后备池策反的兵**保留敌方兵种**（见 triggerScene13Skill），
            //    本方的这套兵模从没加载过 ⇒ 渲染取不到图，整队隐形。入列前现补我方阵营素材。
            if (!ensuredKeys.has(manKey)) {
                ensuredKeys.add(manKey);
                this.ensureType(manKey, f);
            }
            const man: WarMan = shapeMan({
                f: s.f, key: manKey, jx, jy,
                zid: this.manSeq++,
                x: spawnX, y: spawnY, tx: spawnX, ty: spawnY,
                hp: this.statsFor(manKey, s.f).hp,
                dir: ambushOn ? this.dir8(tgt.x - spawnX, tgt.y - spawnY) : this.dir8(tgt.x - s.x, tgt.y - s.y),
                ph: Math.random() * 8, st: 0, foe: null, next: Math.random() * 0.15,
                fightT: 0, aimT: 0, lock: 0, atkSt: 0, atkFlip: false,
                prevX: spawnX, prevY: spawnY, anchorX: spawnX, anchorY: spawnY, netT: 0,
                stuckT: 0, sepX: 0, sepY: 0, y0: ambushOn ? spawnY : s.y,
                flag: bearer, fo: Math.random() * 600,
                march: false, port: null, dep, slotY, pop: manPop,
                // 🔴 [2026-10-27 主人报「释放敌战计增兵后，士兵的寻敌会前后左右摇摆不定」] 伏兵出生在敌方出兵口，
                //    离本队（s.lane）远隔整个战场：仍挂本队时，本队统一目标（laneTargets）每 0.2 秒把他从身边的敌人拽去
                //    远处的目标敌队（wrongLaneFoe / rangedMapFoe），脱战又被本队领队槽位拉回 ⇒ 来回摆。
                //    伏兵不入任何分队（lane=-1，同攻城武器），只按自己视野就近索敌，aimAt 落到 ①/④ 兜底。
                lane: ambushOn ? -1 : s.lane,
                // 守方伏兵出在攻方营地，按野战兵走，不站岗
                guardPost: (!ambushOn && s.f === 1 && this.battleType === 'siege' && !!this.deCity && !this.isDefenderGateDestroyed()) ? { x: spawnX, y: spawnY } : undefined,
                claims: 0, claimsNext: 0, atkers: 0, atkNext: 0, fadeT: FADE_IN, fadeMax: FADE_IN,
            });
            this.men.push(man);
            vfxTargets?.push(man);
        }
    }

    /** 满槽释放指定六计：执行 6 大正交战场效果 + 通知 CombatUI 触发立绘脉冲与大字 Cut-in */
    private triggerScene13Skill(f: 0 | 1, six: TacticalSixSet): void {
        const __castT0 = performance.now();
        const ef: 0 | 1 = f === 0 ? 1 : 0;
        const gid = this.sideGeneralId[f];

        // 挑选贴合该武将身份、攻守角色且与战术六计真实效果一致的四字技能名
        // （TacticalSkillCatalog.EFFECT_TO_SIX_SET 锁死给战略旧表，此处按 Scene13 实际技效匹配，防「回血固防喊迎头痛击、减敌兵喊退避疲敌」）
        const matchesScene13Effect = (name: string, baseEffect: string, targetSix: TacticalSixSet): boolean => {
            // 🔴 [2026-11-04 主人报「播报中听到走为上计，但是放的是胜战计」「三十六计的所有技能，必须和六个战计对应好，因为这是历史」]
            //    三十六计的计名**只认原书分套**（THIRTY_SIX_STRATAGEM_SET）：走为上计只出在败战计、声东击西只出在胜战计……
            //    原来下面几张名单把三十六计按「像不像固守 / 伏兵 / 策反 / 乱阵」重新分了一遍（走为上计进了固守名单 ⇒ 被胜战计选中），已全部撤出名单。
            const histSix = thirtySixStratagemSetOf(name);
            if (histSix) return histSix === targetSix;
            // 以下名单只管**非三十六计**的技能名
            const holdOrRetreatNames = new Set([
                '步步为营', '固若金汤', '壁垒森严', '金城汤池', '据险持重',
                '先据山险', '持重待疲', '休养生息', '据垒固守', '缓攻懈敌', '三舍避锋',
            ]);
            const ambushNames = new Set<string>();
            const defectNames = new Set<string>();
            const panicNames = new Set<string>();
            const strikeNames = new Set([
                '迎头痛击', '肉薄骨并',
            ]);
            switch (targetSix) {
                case 'gongzhan': // 【攻】振己威：全军狂暴加攻
                    if (holdOrRetreatNames.has(name) || ambushNames.has(name) || defectNames.has(name)) return false;
                    return baseEffect === '破军' || baseEffect === '死战' || baseEffect === '压制' || baseEffect === '穿透';
                case 'shengzhan': // 【胜】固己防：全军回满血＋无敌护盾固防
                    if (strikeNames.has(name) || ambushNames.has(name) || defectNames.has(name)) return false;
                    return holdOrRetreatNames.has(name) || baseEffect === '镇定' || baseEffect === '壁垒' || baseEffect === '减损';
                case 'dizhan': // 【敌】伏兵袭：奇兵斜后方突袭增援
                    return ambushNames.has(name) || baseEffect === '奇袭';
                case 'hunzhan': // 【混】乱敌阵：敌军恐慌乱走
                    if (holdOrRetreatNames.has(name)) return false;
                    return panicNames.has(name) || baseEffect === '混乱' || baseEffect === '挫锐';
                case 'bingzhan': // 【并】夺敌兵：策反敌军阵前倒戈
                    if (holdOrRetreatNames.has(name)) return false;
                    return defectNames.has(name) || baseEffect === '可夺';
                case 'baizhan': // 【败】减敌兵：雷霆重创直接歼敌减兵
                    if (holdOrRetreatNames.has(name) || name === '隔岸观火') return false;
                    return strikeNames.has(name) || baseEffect === '歼敌';
            }
        };

        let pickedEntry = gid ? (() => {
            const p = getGeneralProfile(gid);
            const sigIds = f === 0
                ? [p?.atkAdvantageSkillId, p?.atkBalanceSkillId, p?.atkDisadvantageSkillId, p?.advantageSkillId, p?.balanceSkillId, p?.disadvantageSkillId, p?.tacticalSkillId]
                : [p?.defAdvantageSkillId, p?.defBalanceSkillId, p?.defDisadvantageSkillId, p?.advantageSkillId, p?.balanceSkillId, p?.disadvantageSkillId, p?.tacticalSkillId];
            for (const sid of sigIds) {
                if (!sid) continue;
                const e = getTacticalSkillEntry(sid);
                if (e && matchesScene13Effect(e.displayName, e.baseEffect, six)) return e;
            }
            return undefined;
        })() : undefined;

        // 🔴 [2026-11-04 主人令「既然固定好了三十六计策，可以用它做保底，正好6*6，六个保底」]
        //    武将自己没有对得上这一套的技能 ⇒ 从这一套战计的原书六计里抽一个（THIRTY_SIX_BY_SET）。
        //    原保底是「全表无主技能按技效随机抽」再退到每套一个写死的名字（破釜沉舟 / 步步为营……），已由这六计取代。
        //    同一方连着两次放同一套时，尽量不重复上一次的计名。
        let skillName: string;
        if (pickedEntry) {
            skillName = pickedEntry.displayName;
        } else {
            const six6 = THIRTY_SIX_BY_SET[six];
            const fresh = six6.filter((n) => n !== this.lastCastSkillName[f]);
            const pool = fresh.length > 0 ? fresh : six6;
            skillName = pool[Math.floor(Math.random() * pool.length)];
            pickedEntry = TACTICAL_SKILL_ENTRIES_V1.find((e) => e.displayName === skillName && !e.ownerGeneralId);
        }
        // 观众放的计：名字单独一行交给 CombatUI（原先拼成「某某 · 计名」一行，长名字会被屏幕边切掉）
        const viewer = this.viewerCaster;
        const skillId = pickedEntry?.id ?? `tac13_${six}`;

        this.lastCastSkill[f] = six;
        this.recentCastSkills[f] = [...this.recentCastSkills[f], six].slice(-SIX_RECENT_NO_REPEAT);
        this.lastCastSkillName[f] = skillName;
        // 计落在哪一方：攻/胜（固己防）作用在本方，乱阵/死战/倒戈作用在敌方（在执行效果前取，倒戈后敌兵就换边了）
        // 【敌】伏兵出在敌方出兵口 ⇒ 镜头 / 特效落在伏兵出没处
        const ambushPts = six === 'dizhan' ? this.ambushAnchors(f) : [];
        const [camX, camY] = ambushPts.length > 0
            ? [ambushPts.reduce((a, p) => a + p.x, 0) / ambushPts.length, ambushPts.reduce((a, p) => a + p.y, 0) / ambushPts.length]
            : this.sideFrontCentroid(six === 'hunzhan' || six === 'baizhan' || six === 'bingzhan' ? ef : f);
        // 放计计数：我放了一计（对方据此回应）；我这一计同时算回应了对方此前所有的计
        this.skillCastSeq[f]++;
        this.skillAnsweredSeq[f] = this.skillCastSeq[ef];

        // ── 执行六计正交战场效果 ──
        // 🔴 [2026-10-27 主人令「武将释放技能依然是全军有效，玩家释放技能，要因官职而定」]
        // 🔴 [2026-10-30 主人令「当玩家探马的时候，混和敌的效果和将军一致。因为不是作用在自己身上。同理，先锋后，并，败的效果也和将军一致」]
        //   · 【攻·胜】作用在己方身上，按官职范围与倍率缩放（斥候本人×3 / 探马本队×2 / 先锋本排×1.5 / 将军全军×1）；
        //   · 【敌·混】（探马解锁）与【并·败】（先锋解锁）不作用在自己身上，解锁后效果直接与将军一致（100% 全军有效）。
        // 🔴 [2026-11-07 主人定·名将VS普将六计效果差]
        //   · 同级对战（名将VS名将、普将VS普将）：基准 ×1.0（即时三计 10%、持续三计 10秒）；
        //   · 名将VS普将：名将释放效果 +50%（×1.5：即时三计 15%、持续三计 15秒），普将释放效果 -50%（×0.5：即时三计 5%、持续三计 5秒）；
        //   · 单维缩放：持续类计策（胜、混、攻）仅缩放持续时间（胜战回血总量、混战掉血总量随时间等比缩放，每秒速率不变），杜绝时间×强度二次叠乘。
        const myFamous = this.sideIsFamous[f];
        const oppFamous = this.sideIsFamous[ef];
        // 历史模式下电脑（viewer === null）按史实胜负定倍率：赢家 ×1.8、输家 ×0.2、平局/未定 ×1.0（不论名将普将）；观众与乱斗走原口径
        //   （原挂在剧本期 isScriptPeriod() 上，剧本模式删除后恒 false、一直没生效；2026-11-16 改挂 historyTilt）
        const famousDiffMult = viewer !== null
            ? 1.0
            : (this.historyTilt && this.historicalWinnerSide !== null
                ? (this.historicalWinnerSide === f ? HIST_SIX_WIN : HIST_SIX_LOSE)
                : (myFamous !== oppFamous ? (myFamous ? 1.5 : 0.5) : 1.0));
        // 🔴 [2026-11-07 主人定·乱入者VS维序者] 观众积分释放六计两边完全对等（全军有效）
        const scopedControl: Scene13PlayerSetup['control'] | null = null;
        const scopeRatio = scopedControl === 'none' ? (1 / 18) : scopedControl === 'one' ? (1 / 9) : scopedControl === 'front' ? (1 / 3) : 1;
        // 🔴 [2026-10-29 主人令「玩家释放的技能和武将的一样，只不过效果加倍，作用看官职」]
        //   范围越小加得越多：斥候 ×3、探马 ×2、先锋 ×1.5；将军全军与武将同档 ×1。
        //   对整场的影响（范围×倍数）≈ 0.17 / 0.22 / 0.5 / 1，升官越来越强又不至于一放就赢。
        const boost = scopedControl === 'none' ? 3 : scopedControl === 'one' ? 2 : scopedControl === 'front' ? 1.5 : 1;
        const scopeAmount = scopeRatio * boost;
        if (scopedControl !== null && (six === 'gongzhan' || six === 'shengzhan')) this.playerSixBoost = boost;
        let refX = camX, refY = camY;
        if (scopedControl !== null) {
            let sx = 0, sy = 0, sn = 0;
            for (const m of this.men) {
                if (m.hp > 0 && this.playerLiveAffects(m)) { sx += m.x; sy += m.y; sn++; }
            }
            if (sn > 0) { refX = sx / sn; refY = sy / sn; }
            else if (this.heroMan) { refX = this.heroMan.x; refY = this.heroMan.y; }
        }
        const vfxTargets: WarMan[] = [];
        const vfxPoints: Scene13SkillVfxPoint[] = [];
        // 🔴 [2026-10-27 主人令「按三十六计史实」] 胜战计＝加防（以逸待劳）、敌战计＝偷袭（暗度陈仓），两计效果对调
        if (six === 'dizhan') {
            const fullAddPop = Math.max(Math.round(12 * famousDiffMult), Math.round(this.initPool[f] * 0.10 * famousDiffMult));
            const minPop = scopedControl === 'none' ? 2 : scopedControl === 'one' ? 4 : scopedControl === 'front' ? 8 : Math.round(12 * famousDiffMult);
            const addTotalPop = scopedControl === null ? fullAddPop : Math.max(minPop, Math.round(fullAddPop * scopeAmount));
            const allAnchors = ambushPts.length > 0 ? ambushPts : this.ambushAnchors(f);
            const anchorLimit = scopedControl === null ? allAnchors.length : (scopedControl === 'front' ? 3 : 1);
            const anchors = scopedControl === null
                ? allAnchors
                : [...allAnchors]
                    .sort((a, b) => ((a.x - refX) ** 2 + (a.y - refY) ** 2) - ((b.x - refX) ** 2 + (b.y - refY) ** 2))
                    .slice(0, Math.max(1, anchorLimit));
            if (anchors.length > 0) for (const a of anchors) vfxPoints.push({ x: a.x, y: a.y });
            else for (const sp of this.spawns) if (sp.f === f && !sp.playerElite) vfxPoints.push({ x: sp.x, y: sp.y });
            // 🔴 [2026-11-03 主人令「敌战计请改为增兵是速度快的优先吧，把近战优先取消。」]
            const fastKey = this.fastestSixRowKey(f);
            const customKeys = fastKey ? [fastKey] : undefined;
            this.spawnImmediateSkillReinforcements(f, addTotalPop, customKeys, vfxTargets, true, anchors);
        } else if (six === 'baizhan') {
            const fullQuota = Math.max(1, Math.round(this.initPool[ef] * 0.10 * famousDiffMult));
            const minQuota = scopedControl === 'none' ? 1 : scopedControl === 'one' ? 2 : scopedControl === 'front' ? 6 : 1;
            let quotaPop = scopedControl === null ? fullQuota : Math.max(minQuota, Math.round(fullQuota * scopeAmount));
            const enemyLiving = this.men.filter((m) => m.f === ef && m.hp > 0 && !m.hero && !m.siegeW && (m.defectInvulnTimer ?? 0) <= 0);
            // 🔴 [2026-10-30 主人令「败战计，减兵，随机一个三排兵种，伤害集中，不够再用第二兵种凑数」]
            //    取代 10-27 的「远程→步兵→骑兵」顺序；主将队仍排在最后（见 orderSixVictimsByRowType）。
            const ordered = this.orderSixVictimsByRowType(enemyLiving, ef, scopedControl !== null ? { x: refX, y: refY } : null);
            let lastPickedKey: string | undefined;
            for (const victim of ordered) {
                if (quotaPop <= 0) break;
                if (victim.hp <= 0) continue;
                quotaPop -= Math.max(1, victim.pop || 1);
                lastPickedKey = victim.key;
                vfxTargets.push(victim);
                vfxPoints.push({ x: victim.x, y: victim.y });
                // 🔴 [2026-10-27 主人令「可以让士兵分批阵亡」] 不同帧一起倒（几百人同帧倒下 + 3 秒后同帧烙地面 ⇒ 卡一下），
                //    排进队列，SKILL_KILL_SPREAD_SEC 内陆续倒下（见 stepSkillKills）
                this.skillKillQueue.push({ m: victim, f: ef, t: Math.random() * SKILL_KILL_SPREAD_SEC });
            }
            if (scopedControl === null && quotaPop > 0) this.drainSidePool(ef, quotaPop, true, lastPickedKey);
        } else if (six === 'gongzhan') {
            const frenzySec = SKILL_FRENZY_SEC * famousDiffMult;
            if (scopedControl === null) {
                for (const m of this.men) if (m.f === f && m.hp > 0) vfxTargets.push(m);
                this.skillFrenzyTimer[f] = frenzySec;
            } else {
                for (const m of this.men) if (m.hp > 0 && this.playerLiveAffects(m)) vfxTargets.push(m);
                this.playerSixFrenzyTimer = SKILL_FRENZY_SEC;
            }
        } else if (six === 'shengzhan') {
            const shieldSec = SKILL_SHIELD_SEC * famousDiffMult;
            const allyLiving = this.men.filter((m) => m.f === f && m.hp > 0 && !m.siegeW);
            const livingPop = Math.max(1, allyLiving.reduce((sum, m) => sum + Math.max(1, m.pop || 1), 0));
            const baseHealFrac = Math.min(1.0, Math.max(0.15, (this.initPool[f] * 0.10) / livingPop));
            if (scopedControl === null) {
                const totalHealFrac = Math.min(1.5, baseHealFrac * famousDiffMult);
                this.skillPanicTimer[f] = 0;
                for (const m of this.men) {
                    if (m.f === f && m.hp > 0) {
                        m.playerPanicTimer = 0;
                        if (!m.siegeW) {
                            const baseMaxHp = m.hero ? this.heroMaxHp(m.key, f) : this.statsFor(m.key, f).hp;
                            const targetHp = Math.max(baseMaxHp, m.hp + baseMaxHp * totalHealFrac);
                            m.skillMaxHp = targetHp;
                            m.skillHealPerSec = Math.max(0, (targetHp - m.hp) / shieldSec);
                        }
                        vfxTargets.push(m);
                    }
                }
                this.skillShieldTimer[f] = shieldSec;
            } else {
                for (const m of this.men) {
                    if (m.hp > 0 && this.playerLiveAffects(m)) {
                        m.playerPanicTimer = 0;
                        if (!m.siegeW) {
                            const baseMaxHp = m.hero ? this.heroMaxHp(m.key, f) : this.statsFor(m.key, f).hp;
                            const targetHp = Math.max(baseMaxHp, m.hp + baseMaxHp * baseHealFrac * boost);
                            m.skillMaxHp = targetHp;
                            m.skillHealPerSec = Math.max(0, (targetHp - m.hp) / SKILL_SHIELD_SEC);
                        }
                        vfxTargets.push(m);
                    }
                }
                this.playerSixShieldTimer = SKILL_SHIELD_SEC;
            }
        } else if (six === 'hunzhan') {
            this.skillFrenzyTimer[ef] = 0;
            this.skillShieldTimer[ef] = 0;
            if ( this.playerSetup && this.playerSetup.side === ef) {
                this.playerSixFrenzyTimer = 0;
                this.playerSixShieldTimer = 0;
            }
            const enemyLiving = this.men.filter((m) => m.f === ef && m.hp > 0 && !m.hero && !m.siegeW);
            const livingPop = Math.max(1, enemyLiving.reduce((sum, m) => sum + Math.max(1, m.pop || 1), 0));
            const baseBleedFrac = Math.min(1.0, Math.max(0.10, (this.initPool[ef] * 0.10) / livingPop));
            // 每秒掉血率恒定（基准 10秒掉10% = 1%/秒），名将控 15秒掉 15%、普将控 5秒掉 5%，不二次叠乘
            this.skillPanicBleedRate[ef] = baseBleedFrac / SKILL_PANIC_SEC;
            if (scopedControl === null) {
                for (const m of enemyLiving) { m.march = false; vfxTargets.push(m); }
                this.skillPanicTimer[ef] = SKILL_PANIC_SEC * famousDiffMult;
            } else {
                enemyLiving.sort((m1, m2) => ((m1.x - refX) ** 2 + (m1.y - refY) ** 2) - ((m2.x - refX) ** 2 + (m2.y - refY) ** 2));
                const minCount = scopedControl === 'none' ? 3 : scopedControl === 'one' ? 8 : 20;
                const limit = Math.max(minCount, Math.round(enemyLiving.length * scopeRatio));
                // 混乱的人数仍按范围，倍数加在持续时间上（10 秒 × 倍数）
                const panicSec = SKILL_PANIC_SEC * boost;
                for (let i = 0; i < Math.min(limit, enemyLiving.length); i++) {
                    const m = enemyLiving[i];
                    m.march = false;
                    m.playerPanicTimer = panicSec;
                    vfxTargets.push(m);
                }
                if (vfxTargets.length > 0) this.playerSixPanicMaxTimer = panicSec;
            }
            if (vfxTargets.length > 0) {
                const laneSum = new Map<number, { sx: number; sy: number; n: number }>();
                let gsx = 0, gsy = 0;
                for (const m of vfxTargets) {
                    gsx += m.x; gsy += m.y;
                    const entry = laneSum.get(m.lane);
                    if (entry) { entry.sx += m.x; entry.sy += m.y; entry.n++; }
                    else laneSum.set(m.lane, { sx: m.x, sy: m.y, n: 1 });
                }
                const gcx = gsx / vfxTargets.length, gcy = gsy / vfxTargets.length;
                for (const m of vfxTargets) {
                    const le = laneSum.get(m.lane);
                    const cx = le && le.n > 1 ? le.sx / le.n : gcx;
                    const cy = le && le.n > 1 ? le.sy / le.n : gcy;
                    let vx = m.x - cx, vy = m.y - cy;
                    const vl = Math.hypot(vx, vy) || 1;
                    vx /= vl; vy /= vl;
                    // 有墙时远离贴近的城墙/城门散开，不朝墙里乱窜
                    for (const wb of this.wallGates) {
                        if (!this.wallStanding(wb)) continue;
                        const wdx = m.x - wb.x, wdy = m.y - wb.y;
                        const wd2 = wdx * wdx + wdy * wdy;
                        if (wd2 > 1e-3 && wd2 < 180 * 180) {
                            const wd = Math.sqrt(wd2);
                            const wWeight = (180 - wd) / 45;
                            vx += (wdx / wd) * wWeight;
                            vy += (wdy / wd) * wWeight;
                        }
                    }
                    const outAng = Math.atan2(vy, vx);
                    m.panicAng = outAng + (Math.random() - 0.5) * 1.8;
                    m.panicTurnT = 0.75 + Math.random() * 0.75;
                    m.stuckT = 0;
                }
            }
        } else if (six === 'bingzhan') {
            const fullQuota = Math.max(1, Math.round(this.initPool[ef] * 0.10 * famousDiffMult));
            const minQuota = scopedControl === 'none' ? 1 : scopedControl === 'one' ? 2 : scopedControl === 'front' ? 4 : 1;
            let quotaPop = scopedControl === null ? fullQuota : Math.max(minQuota, Math.round(fullQuota * scopeAmount));
            const enemyLiving = this.men.filter((m) => m.f === ef && m.hp > 0 && !m.hero && !m.siegeW && !this.spawns[m.lane]?.commander);
            // 🔴 [2026-10-29 主人令「每次释放技能，随机只选一个兵种，兵数不够再下一个兵种。不要分散」]
            // 🔴 [2026-10-30 主人令「并战计，夺兵，随机一个三排兵种，伤害集中，不够再用第二兵种凑数」]
            const orderedCandidates = this.orderSixVictimsByRowType(enemyLiving, ef, scopedControl !== null ? { x: refX, y: refY } : null);
            const myLanes = this.spawns.filter((sp) => sp.f === f && !sp.playerElite);
            const converted: WarMan[] = [];
            const needSprite = new Set<string>();
            const sharedLaneByKey = new Map<string, number>();
            let lastPickedKey: string | undefined;
            for (const m of orderedCandidates) {
                if (quotaPop <= 0) break;
                quotaPop -= Math.max(1, m.pop || 1);
                lastPickedKey = m.key;
                if (m.key && !needSprite.has(m.key)) { needSprite.add(m.key); this.ensureType(m.key, f); }
                m.f = f; this.rosterVer++; this.sideVer++;
                m.flag = true;
                m.playerPanicTimer = 0;
                m.defectInvulnTimer = SKILL_DEFECT_INVULN_SEC;
                let assignedLane = sharedLaneByKey.get(m.key);
                if (assignedLane === undefined) {
                    const nl = myLanes.reduce<typeof myLanes[number] | null>((best, sp) =>
                        (!best || (sp.x - m.x) ** 2 + (sp.y - m.y) ** 2 < (best.x - m.x) ** 2 + (best.y - m.y) ** 2) ? sp : best, null);
                    if (nl) {
                        assignedLane = nl.lane;
                        sharedLaneByKey.set(m.key, assignedLane);
                    }
                }
                if (assignedLane !== undefined) { m.lane = assignedLane; this.rosterVer++; }
                if (f === 0 && this.battleType === 'siege' && (m.guardPost || !m.outside1 || this.insideRing(m.x, m.y))) {
                    this.defenderGarrisonDefected = true;
                }
                m.foe = null; m.fightT = 0; m.lock = 0; m.st = 0; m.march = false; m.port = null; m.guardPost = undefined;
                m.tx = m.x; m.ty = m.y; m.claims = 0; m.claimsNext = 0; m.atkers = 0; m.atkNext = 0;
                m.fadeT = FADE_IN; m.fadeMax = FADE_IN;
                converted.push(m);
                vfxTargets.push(m);
            }
            if (this.defenderGarrisonDefected) {
                this.holdLanes.clear();
                for (const u of this.men) {
                    if (u.f === 1 && u.guardPost) {
                        u.guardPost = undefined;
                        u.stuckT = 0;
                        u.aimT = 0;
                    }
                }
            }
            if (converted.length > 0) {
                const set = new Set(converted);
                for (const o of this.men) if (o.foe && set.has(o.foe as WarMan)) o.foe = null;
                this.skillKillQueue = this.skillKillQueue.filter((item) => !set.has(item.m));
            }
            if (scopedControl === null && quotaPop > 0) {
                const taken = this.drainSidePool(ef, quotaPop, true, lastPickedKey);
                if (taken.length > 0) {
                    this.spawnImmediateSkillReinforcements(f, taken.reduce((a, t) => a + t.pop, 0), taken.map((t) => t.key), vfxTargets);
                    for (const u of vfxTargets) {
                        u.flag = true;
                        u.defectInvulnTimer = SKILL_DEFECT_INVULN_SEC;
                    }
                }
            }
        }
        let vfxX = scopedControl !== null ? refX : camX;
        let vfxY = scopedControl !== null ? refY : camY;
        if (six === 'dizhan') {
            if (vfxPoints.length > 0) {
                vfxX = vfxPoints.reduce((a, p) => a + p.x, 0) / vfxPoints.length;
                vfxY = vfxPoints.reduce((a, p) => a + p.y, 0) / vfxPoints.length;
            } else if (vfxTargets.length > 0) {
                vfxX = vfxTargets.reduce((a, u) => a + u.x, 0) / vfxTargets.length;
                vfxY = vfxTargets.reduce((a, u) => a + u.y, 0) / vfxTargets.length;
            }
        } else if (vfxTargets.length > 0) {
            [vfxX, vfxY] = this.denseClusterCenter(vfxTargets, vfxX, vfxY);
        }
        if (this.useGroundGL && this.userInteractingTimer <= 0) {
            const hm = this.heroMan;
            const nearHero = scopedControl !== null && hm && hm.hp > 0 && Math.hypot(vfxX - hm.x, vfxY - hm.y) < 150;
            if (!nearHero) {
                this.skillCamTimer = SKILL_CAM_HOLD_SEC;
                this.skillCamReturn = 0;
                this.skillCamX = vfxX;
                this.skillCamY = vfxY;
                this.skillCamFollowUnits = [];
            }
        }
        const __castT1 = performance.now();
        this.spawnSkillVfx(f, six, vfxX, vfxY, viewer !== null, vfxTargets, vfxPoints);
        const __castT2 = performance.now();

        // 玩家献计与武将自动放计分开演出；技能结算仍共用上面的同一套逻辑。
        const sideKey: 'attacker' | 'defender' = f === 0 ? 'attacker' : 'defender';
        (window as any).game?.combatUI?.onScene13SkillCast?.(sideKey, six, skillName, gid ?? undefined, skillId, viewer ?? undefined);
        // [性能探针 2026-11-23] 主人报「释放六计的时候会卡」：记下放计这一下三部分各花多久，并开一个 3 秒观察窗
        if (import.meta.env.DEV) {
            const t3 = performance.now();
            this.castWatch = {
                six, until: t3 + 3000, maxGap: 0, maxStep: 0, maxRender: 0, slow50: 0, frames: 0,
                logicMs: +(__castT1 - __castT0).toFixed(1), vfxMs: +(__castT2 - __castT1).toFixed(1), uiMs: +(t3 - __castT2).toFixed(1),
                men: this.men.length, vfxTargets: vfxTargets.length,
            };
            this.castWatchBase = { ph: { ...this.perfPhase } };
            // 放计后有约一成出现「推演和绘制都不慢、却停了几百毫秒」的单次停顿 ⇒ 让浏览器自己记这 3 秒里的长帧是谁造成的
            this.castLoaf = [];
            try {
                this.castLoafObs?.disconnect();
                const po = new PerformanceObserver((list) => { for (const e of list.getEntries()) this.castLoaf.push(e); });
                po.observe({ type: 'long-animation-frame', buffered: false } as PerformanceObserverInit);
                this.castLoafObs = po;
            } catch { this.castLoafObs = null; /* 浏览器不支持长帧归因 */ }
        }
    }
    private castLoaf: unknown[] = [];
    private castLoafObs: PerformanceObserver | null = null;
    /** 观察窗内最长的两帧：总时长、其中渲染/排版各多少、耗时最多的几段脚本（函数名 · 文件 · 触发者） */
    private castLoafSummary(): unknown[] {
        const recs = [...this.castLoaf, ...(this.castLoafObs?.takeRecords() ?? [])] as Array<Record<string, any>>;
        this.castLoafObs?.disconnect();
        this.castLoafObs = null;
        this.castLoaf = [];
        const base = (u: unknown) => String(u ?? '').split('?')[0].split('/').slice(-1)[0];
        return recs.sort((a, b) => b.duration - a.duration).slice(0, 2).map((e) => {
            const end = e.startTime + e.duration;
            return {
                dur: Math.round(e.duration),
                render: e.renderStart > 0 ? Math.round(end - e.renderStart) : 0,
                layout: e.styleAndLayoutStart > 0 ? Math.round(end - e.styleAndLayoutStart) : 0,
                scripts: ((e.scripts ?? []) as Array<Record<string, any>>).sort((a, b) => b.duration - a.duration).slice(0, 4).map((s) => ({
                    ms: Math.round(s.duration), fn: s.sourceFunctionName || '', src: base(s.sourceURL),
                    by: String(s.invoker ?? '').slice(0, 60), forced: Math.round(s.forcedStyleAndLayoutDuration ?? 0),
                })),
            };
        });
    }
    /** [性能探针 2026-11-23] 放计后 3 秒观察窗：最长帧间隔 / 最大推演 / 最大绘制 / >50ms 帧数 */
    private castWatch: { six: string; until: number; maxGap: number; maxStep: number; maxRender: number; slow50: number; frames: number;
        logicMs: number; vfxMs: number; uiMs: number; men: number; vfxTargets: number } | null = null;
    private lastTickWall = 0;
    /** 开窗那一刻各阶段/函数的累计值，关窗时相减 = 窗口内花在哪 */
    private castWatchBase: { ph: Record<string, number> } | null = null;

    // ── [2026-09-05 玩家] 战术模式玩家布置（玩家本体 + 受控编队 + 指令） ──
    /** 本场玩家布置（start 时从 window.game.playerHero 取；玩家不在军中 = null） */
    playerSetup: Scene13PlayerSetup | null = null;
    /** 玩家可指挥的出兵口（lane）集合，按官阶定：探马 1 队 / 先锋整前排 / 将军三排 */
    playerCtlLanes = new Set<number>();
    /** 受控编队当前指令：attack 自动索敌（默认）/ hold 待命（不动，够得着照打） */
    playerCmd: 'attack' | 'hold' = 'attack';
    /** 玩家键盘移动输入（屏幕方向单位向量；null = 没按） */
    private heroInput: { dx: number; dy: number } | null = null;
    /**
     * 🔴 [2026-10-03] 玩家本人「点地面」下的那道令（点那一下设上，走到就清）。
     * 为什么必须单独记一笔：归队分支与 aimAt **都会改写玩家的目标点**，而光看 `m.tx/m.ty`
     * 分不出这个点是玩家点的还是归队自己设的（拿「离目标还远」近似 → 英雄会一跳一跳跟队）。
     */
    private heroClickOrder: { x: number; y: number } | null = null;
    heroMan: WarMan | null = null;
    /** 🔴 [2026-11-07 主人定·战术模式「乱入者 VS 维序者」] 敌方对峙代表士兵（维序者），属性同兵模、阵亡10秒重整 */
    keeperMan: WarMan | null = null;
    /** 开局首波待并入方阵生成的乱入者 / 维序者所属分队 lane（-1 = 无或已生成） */
    private pendingHeroLane = -1;
    private pendingKeeperLane = -1;
    /** 🔴 [2026-11-07] 玩家「还在不在本军阵里」的检查倒计时（见 keepHeroWithTroops） */
    private heroRejoinT = 0;
    /** 🔴 [2026-11-07] 玩家本轮检查确实被甩在阵外（本军活兵都不在 300px 内）：归队允许往回走，见 laneSlotTarget */
    private heroStranded = false;
    private keeperStranded = false;
    /** 🔴 [2026-09-09 主人定] 玩家阵亡复活倒计时（秒；0=活着/未在倒计时） */
    private heroRespawnTimer = 0;
    private keeperRespawnTimer = 0;
    /** 本场玩家（本人 + 受控编队）击杀精灵数 */
    private playerKills = 0;

    public hasPlayerHero(): boolean { return this.active && !!(this.heroMan || this.pendingHeroLane >= 0); }
    public getPlayerSide(): 0 | 1 | null {
        return (this.active && this.playerSetup && (this.heroMan || this.pendingHeroLane >= 0)) ? this.playerSetup.side : null;
    }
    public getKeeperSide(): 0 | 1 | null {
        const ps = this.getPlayerSide();
        return ps !== null ? ((1 - ps) as 0 | 1) : null;
    }
    /** 开局 9 秒选阵/押注倒计时剩余秒数 */
    public getDeployRemainingSec(): number {
        return this.active && !this.over ? Math.max(0, this.deployT) : 0;
    }

    /** 玩家在战术模式内临阵晋升（如斥候→探马）时，当场刷新指挥编队与直播技能范围 */
    public syncPlayerRankFromHero(control: Scene13PlayerSetup['control'], unitKey: string | null): void {
        if (!this.active || !this.playerSetup) return;
        this.playerSetup.control = control;
        if (unitKey) this.playerSetup.unitKey = unitKey;
        this.rebuildPlayerCtlLanes(this.playerSetup);
    }

    private rebuildPlayerCtlLanes(setup: Scene13PlayerSetup): void {
        this.playerCtlLanes.clear();
        const f = setup.side;
        const row0 = this.spawns.filter((s) => s.f === f && s.row === 0);
        const normUnitKey = (k: string) => k.replace(/^elite_/, '').replace(/_elite$/, '');
        const matchKey = (a: string, b: string | null | undefined) =>
            !!b && (a === b || normUnitKey(a) === normUnitKey(b));
        const sameKey = (s: { f: number; key: string }) =>
            setup.unitKey !== null && s.f === f && matchKey(s.key, setup.unitKey);
        // 先锋：主角兵种所在的那一排；这支军团里没有主角的兵种（学自别家、或换了编制）就给前排，
        // 原先这种情况一个队都不给，先锋的玩家技只剩本人
        const vanguardPort = setup.control === 'front'
            ? this.spawns.find((s) => sameKey(s) && !s.commander)
            : undefined;
        const vanguardRow = vanguardPort?.row ?? 0;
        for (const s of this.spawns) {
            if (s.f !== f) continue;
            if (setup.control === 'all') this.playerCtlLanes.add(s.lane);
            else if (setup.control === 'front') {
                if (!s.commander && s.row === vanguardRow) this.playerCtlLanes.add(s.lane);
            }
        }
        if (setup.control === 'one') {
            const activeHeroLane = this.heroMan ? this.heroMan.lane : this.pendingHeroLane;
            const heroPort = activeHeroLane >= 0
                ? this.spawns.find((s) => s.f === f && s.lane === activeHeroLane && !s.commander)
                : undefined;
            const pick = heroPort
                ?? this.spawns.find((s) => sameKey(s) && !s.commander)
                ?? this.spawns.find((s) => sameKey(s))
                ?? this.spawns.find((s) => s.f === f && s.row === -1 && !s.commander)
                ?? row0.find((s) => !s.commander)
                ?? row0[0];
            if (pick) this.playerCtlLanes.add(pick.lane);
        }
    }

    /** 键盘移动：屏幕方向 → 逻辑方向（左右对调时 x 取反） */
    public setHeroInput(v: { dx: number; dy: number } | null): void {
        this.heroInput = v;
        // 松手 = 玩家交还控制权：作废还没走完的点地面那道令，让他回本队队形
        if (!v) this.heroClickOrder = null;
        if (!v && this.heroMan && this.heroMan.hp > 0) { this.heroMan.tx = this.heroMan.x; this.heroMan.ty = this.heroMan.y; }
    }

    /** 点战场地面 → 玩家前往（屏幕坐标 → 逻辑坐标，含左右对调换算） */
    public setHeroMoveToScreen(x: number, y: number): void {
        const m = this.heroMan;
        if (!m || !this.active || m.hp <= 0) return;
        const W = this.canvas?.width ?? window.innerWidth;
        const H = this.canvas?.height ?? window.innerHeight;
        // 渲染是「缩放」，反算即去缩放
        const ux = this.worldCX + (x - W / 2 - this.tacticalPanX) / this.tacticalZoom;
        const uy = this.worldCY + (y - H / 2 - this.tacticalPanY) / this.tacticalZoom;
        [m.tx, m.ty] = this.fieldBound(ux, uy);
        this.heroInput = null;
        this.heroClickOrder = { x: m.tx, y: m.ty };   // 这道令归队与 aimAt 都不许改写，走到才清
        this.heroClickBest = Infinity;
        this.heroClickStallT = 0;
    }

    /** 点地面令的最近距离记录与「没进展」秒数：走不到（被墙 / 地物挡住、点在不可达处）的令超时作废，见 step 里的 HERO_CLICK_STALL_SEC */
    private heroClickBest = Infinity;
    private heroClickStallT = 0;

    /**
     * 🔴 [2026-09-18 主人报障「待命再自动改后，军队没有移动动作，是平移的」]
     * 待命→自动这一下必须清受控编队的 stuckT，否则人在走、脚不迈（滑步）。
     *
     * 成因：待命期间 step 把目标点钉死（`m.tx = m.x; m.ty = m.y`），兵原地不动 →
     *   净位移判据 netStuck 为真 → `stuckT` 被钉在 STUCK_IDLE_SEC + NET_STUCK_WINDOW = 0.55；
     *   而渲染层那条 `!m.march && m.stuckT > STUCK_IDLE_SEC → set='idle'` **排在 `m.st===0 → 'move'` 前面**，
     *   于是切回自动后位置已经在变、动画却还在播待命帧 = 平移。
     *   stuckT 只能每帧减 dt，从 0.55 降到 0.3 要 0.25s，加上 0.25s 的窗口判定延迟，约半秒滑步。
     *
     * ⚠️ 这是同一个 bug 的**第二次发作**：2026-08-30「部署期结束滑步」已经在 step 里用
     *   `for (const m of this.men) m.stuckT = 0;` 修过一模一样的一次，但只修了部署那条路径。
     *   凡是「让兵成批静止一段时间、再放开」的开关，都要在放开那一帧清 stuckT。
     */
    public setPlayerCommand(cmd: 'attack' | 'hold'): void {
        const prev = this.playerCmd;
        this.playerCmd = cmd;
        if (prev === 'hold' && cmd === 'attack') {
            for (const m of this.men) {
                if (m.hero || this.playerCtlLanes.has(m.lane)) { m.stuckT = 0; m.netT = 0; m.anchorX = m.x; m.anchorY = m.y; }
            }
        }
    }
    public getPlayerCommand(): 'attack' | 'hold' { return this.playerCmd; }

    public getPlayerBattleState(): {
        heroAlive: boolean; heroHp: number; heroMaxHp: number; heroRespawnSec: number;
        controlledLanes: number; controlledMen: number; command: 'attack' | 'hold'; kills: number;
    } | null {
        if (!this.playerSetup || !this.heroMan) return null;
        let controlledMen = 0;
        for (const m of this.men) if (m.hp > 0 && this.playerCtlLanes.has(m.lane)) controlledMen++;
        const f = this.playerSetup.side;
        return {
            heroAlive: this.heroMan.hp > 0 && this.men.includes(this.heroMan),
            heroHp: Math.max(0, this.heroMan.hp),
            heroMaxHp: this.heroMaxHp(this.heroMan.key, f),
            heroRespawnSec: this.heroRespawnTimer,
            controlledLanes: this.playerCtlLanes.size,
            controlledMen,
            command: this.playerCmd,
            kills: this.playerKills,
        };
    }

    /** 战术模式 300 秒倒计时剩余秒数（供玩家面板实时展示） */
    public getRemainingSec(): number {
        return Math.max(0, Math.ceil(BATTLE_LIMIT_SEC - this.battleSec));
    }

    /** 玩家落点（屏幕坐标，含对调）；HUD/镜头用 */
    public getHeroScreenPos(): { x: number; y: number } | null {
        const m = this.heroMan;
        if (!m || m.hp <= 0) return null;
        const W = this.canvas?.width ?? window.innerWidth;
        const H = this.canvas?.height ?? window.innerHeight;
        return { x: W / 2 + this.tacticalPanX + (m.x - this.worldCX) * this.tacticalZoom, y: H / 2 + this.tacticalPanY + (m.y - this.worldCY) * this.tacticalZoom };
    }

    /**
     * start 里布置玩家：自带精锐编队（探马及以上且选了精锐）放在前排之前，玩家再往前一点。
     * 受控编队按官阶：one = 自带精锐（没有就前排第一口）/ front = 整个前排 + 自带精锐 / all = 本方全部口。
     */
    private setupPlayerUnits(init: Scene13WarInit): void {
        this.playerSetup = null;
        this.playerCtlLanes.clear();
        this.playerCmd = 'attack';
        this.heroInput = null;
        this.heroClickOrder = null;
        this.heroMan = null;
        this.keeperMan = null;
        this.pendingHeroLane = -1;
        this.pendingKeeperLane = -1;
        this.heroRespawnTimer = 0;
        this.keeperRespawnTimer = 0;
        this.heroStranded = false;
        this.keeperStranded = false;
        this.playerSixFrenzyTimer = 0;
        this.playerSixShieldTimer = 0;
        this.playerSixPanicMaxTimer = 0;
        this.playerKills = 0;
        this.heroRejoinT = 0;   // 🔴 [2026-11-07] 一开场就先查一次「玩家在不在本军阵里」
        const game = (window as any).game;
        // 小队模式：玩家不在军中也能上场（故事块小仗多半发生在平民阶段）
        const skirmishSide = this.skirmish?.playerSide;
        let setup: Scene13PlayerSetup | null = skirmishSide !== undefined
            ? game?.playerHero?.buildScene13SkirmishSetup?.(skirmishSide) ?? null
            : game?.playerHero?.buildScene13Setup?.(init.followedOnDefenderSide === true) ?? null;
        // 🔴 [2026-11-07 主人定·战术模式「乱入者 VS 维序者」]
        //    即便公共玩家在战略层尚未入伍或处于快速对决，进入战术模式也由双方各出一名普通士兵代表「乱入者」与「维序者」对峙。
        if (!setup && !this.skirmish) {
            const defSide: 0 | 1 = init.followedOnDefenderSide === true ? 1 : 0;
            const sideSpawns = this.spawns.filter((s) => s.f === defSide && !s.commander);
            const fallbackKey = sideSpawns[0]?.key ?? this.spawns.find((s) => s.f === defSide)?.key ?? 'light_infantry';
            const fallbackStats = WAR_TYPES[fallbackKey] ?? WAR_TYPES.light_infantry;
            setup = {
                side: defSide,
                heroKey: fallbackKey,
                heroName: game?.playerHero?.name || '乱入者',
                heroStats: {
                    hp: fallbackStats.hp,
                    atk: fallbackStats.atk,
                    meleeArmor: fallbackStats.meleeArmor,
                    pierceArmor: fallbackStats.pierceArmor,
                    reload: fallbackStats.reload,
                    rng: fallbackStats.rng,
                    spd: fallbackStats.spd,
                    bonus: { ...(fallbackStats.bonus ?? {}) },
                },
                unitKey: null,
                control: 'none',
                onKill: () => {},
                onHeroDown: () => {},
            };
        }
        if (!setup) return;
        const f = setup.side;
        const row0 = this.spawns.filter((s) => s.f === f && s.row === 0);
        // 小队模式允许玩家这一方只有他本人（「一个人先追」），没有出兵口也照样上场
        if (!row0.length && !this.skirmish) return;
        const base = this.spawnBases[f] ?? { x: row0[0].x, y: row0[0].y };

        this.playerSetup = setup;

        /* 🔴 [2026-09-18 主人定]「玩家自带精锐顶替编制里的一口，胡说八道，**玩家永远不能改变军团的兵种**。
         *    我什么时候说过替换兵种啦？」—— 整段「玩家精锐顶替编制一口」已删除。
         *
         * 这段是 AI 自己推论出来的，不是主人定的。查 docs/AGENTS/player-rules-verbatim.md 三·二节：
         *   主人原话只有 12a~12e 五条 —— 12a 斥候控制自己 / 12b 探马控制一支军队 /
         *   12c 先锋控制一排军队 / 12d 将军控制全部军队 / 12e 任何时候双方都必须是 9 支军队。
         *   **五条全是「控制权」，没有一个字提到玩家带兵入场或替换兵种。**
         *   12e 说的是「必须 9 支」，AI 却由它推出「那就让玩家精锐顶替一口」，
         *   顺手给了玩家改写军团编制的权力 —— 主人从没这么说过。
         *   （原话表里那段「玩家带精锐入场时精锐顶替编制里的一口」是**表格外的 AI 注解**，已一并改正。）
         *
         * 现在：军团编制在 13 里**原样呈现**，9 口是军团自己的 9 口，玩家一个兵种都不改。
         * 玩家本人照旧以 hero 身份在场（🔴 [2026-10-03] 已按主人令绑到本队 lane，见 setupPlayerUnits：
         * 不再是 lane=-1），按官阶控制军团**现有**的部队。
         * ⚠️ 别再把这段加回来。要动编制必须有主人原话，不能从「必须 9 支」反推出「可以替换」。 */
        // 🔴 [2026-09-07 主人定]「探马控同兵种的一队、先锋控同兵种的一排」。
        //    setup.unitKey = 玩家面板选中的本势力兵种；本方阵中 key 相同的口才归他指挥。
        //    还没学到兵种（unitKey 为 null）→ 退回旧口径：one=自带精锐/前排第一口，front=整个前排。
        const normUnitKey = (k: string) => k.replace(/^elite_/, '').replace(/_elite$/, '');
        const matchKey = (a: string, b: string | null | undefined) =>
            !!b && (a === b || normUnitKey(a) === normUnitKey(b));
        this.rebuildPlayerCtlLanes(setup);

        this.ensureType(setup.heroKey, f);
        if (this.statsFor(setup.heroKey, f, true).rng > 65) this.ensureProj(PROJ_TYPE[setup.heroKey] ?? 'PROJ_ARROW');
        if (FIRE_LANCER_TYPES.has(setup.heroKey)) this.ensureProj('PROJ_SHOT');
        // 🔴 [2026-10-03 主人令]「把玩家也绑上锚点，不然要他乱跑。玩家的兵模是什么就和那一队锚定。」
        // 🔴 [2026-10-15 主人令「乱入者的出兵口，请和他的本队兵一致」]
        // 🔴 [2026-11-11 统一生成逻辑] 优先锚定有兵源的非主将常规分队（!s.commander && s.pool > 0），绝不混入阵前主将队；
        //    正规战术战统一交给 spawnTick 首波排阵时把该队对应槽位的那 1 名士兵直接设为乱入者/维序者，消除双轨坐标与多出 1 人问题。
        const mySpawns = this.spawns.filter((s) => s.f === f);
        const squadSpawns = mySpawns.filter((s) => !s.commander && s.pool > 0);
        const ctlPort = this.playerCtlLanes.size === 1
            ? squadSpawns.find((s) => this.playerCtlLanes.has(s.lane))
            : undefined;
        const heroCls = WAR_TYPES[setup.heroKey]?.cls ?? (setup.unitKey ? WAR_TYPES[setup.unitKey]?.cls : undefined);
        const sameCls = (s: { f: number; key: string }) => !!heroCls && s.f === f && WAR_TYPES[s.key]?.cls === heroCls;
        let anchorPort = squadSpawns.find((s) => s.key === setup.heroKey)
            ?? (setup.unitKey ? squadSpawns.find((s) => s.key === setup.unitKey) : undefined)
            ?? squadSpawns.find((s) => matchKey(s.key, setup.heroKey))
            ?? (setup.unitKey ? squadSpawns.find((s) => matchKey(s.key, setup.unitKey)) : undefined)
            ?? squadSpawns.find(sameCls)
            ?? ctlPort;
        if (!anchorPort && squadSpawns.length) {
            // 🔴 [2026-10-28 主人令「请挨着本军，或者放到军中」] 未匹配到同兵种时取常规分队中军（row 1 优先，次取 row 0）
            const sRow1 = squadSpawns.filter((s) => s.row === 1);
            const sRow0 = squadSpawns.filter((s) => s.row === 0);
            const centerPool = sRow1.length ? sRow1 : (sRow0.length ? sRow0 : squadSpawns);
            anchorPort = centerPool.reduce(
                (best, s) => (Math.hypot(s.x - base.x, s.y - base.y) < Math.hypot(best.x - base.x, best.y - base.y) ? s : best),
                centerPool[0],
            );
        }
        if (!anchorPort) {
            anchorPort = mySpawns.find((s) => s.pool > 0) ?? row0[0] ?? mySpawns[0];
        }

        if (this.skirmish) {
            const heroPort = anchorPort ?? {
                f, key: setup.heroKey, x: base.x, y: base.y,
                pool: 0, pop: 1, spawned: 0, slotN: 0, lane: -1, row: 0, commander: false,
            };
            const inMarch = this.deployT > 0;
            const heroUnitKey = setup.heroKey;
            const files = this.filesOfSide(heroUnitKey, f);
            const sp = marchSpacingOf(heroUnitKey);
            const heroDep = heroPort.lane >= 0 ? marchDepthSpacingOf(heroUnitKey) : 0;
            const heroSlotY = heroPort.lane >= 0 ? (Math.floor(files / 2) - (files - 1) / 2) * sp : 0;
            const uFwd = this.advanceVec[f];
            const uSide = this.sideVec[f];
            const hx = heroPort.x - uFwd.x * heroDep + uSide.x * heroSlotY;
            const hy = heroPort.y - uFwd.y * heroDep + uSide.y * heroSlotY;
            const jx = (Math.random() - 0.5) * 2 * AIM_JITTER;
            const jy = (Math.random() - 0.5) * 2 * AIM_JITTER;
            const fadeDur = DEPLOY_FADE;
            const hero: WarMan = shapeMan({
                f, key: setup.heroKey, jx, jy, lane: heroPort.lane, hero: true,
                zid: this.manSeq++,
                x: hx, y: hy, tx: hx, ty: hy,
                hp: this.heroMaxHp(setup.heroKey, f),
                dir: this.dir8(uFwd.x, uFwd.y),
                ph: Math.random() * 8, st: 0, foe: null, next: Math.random() * 0.2,
                fightT: 0, aimT: 0.033, lock: 0, atkSt: 0, atkFlip: false,
                prevX: hx, prevY: hy, anchorX: hx, anchorY: hy, netT: 0, stuckT: 0, sepX: 0, sepY: 0, y0: hy,
                flag: false, fo: Math.random() * 600,
                march: inMarch && heroPort.lane >= 0, port: inMarch && heroPort.lane >= 0 ? heroPort : null,
                dep: heroDep, slotY: heroSlotY, pop: 0,
                claims: 0, claimsNext: 0, atkers: 0, atkNext: 0, fadeT: fadeDur, fadeMax: fadeDur,
            });
            this.heroMan = hero;
            this.men.push(hero);
            this.rebuildPlayerCtlLanes(setup);
            this.camTier = -1;
            this.camWatchMan = null;
            this.userInteractingTimer = 0;
            this.tacticalPanX = (this.worldCX - hx) * this.tacticalZoom;
            this.tacticalPanY = (this.worldCY - hy) * this.tacticalZoom;
            this.clampTacticalPan();
            this.diagPush('playerSetup', { side: f, control: setup.control, lanes: this.playerCtlLanes.size, unitKey: setup.unitKey });
            return;
        }

        if (anchorPort) {
            this.pendingHeroLane = anchorPort.lane;
            this.rebuildPlayerCtlLanes(setup);
        }

        // 🔴 [2026-11-07 主人定·战术模式「乱入者 VS 维序者」]
        //    对立一方（1 - f）同样由所在分队方阵内的 1 名士兵担任「维序者」，统一由 spawnTick 首波生成。
        const ef = (1 - f) as 0 | 1;
        const enemySpawns = this.spawns.filter((s) => s.f === ef && s.pool > 0);
        const enemySquads = enemySpawns.filter((s) => !s.commander);
        const eRow1 = enemySquads.filter((s) => s.row === 1);
        const eRow0 = enemySquads.filter((s) => s.row === 0);
        const ePool = eRow1.length ? eRow1 : (eRow0.length ? eRow0 : (enemySquads.length ? enemySquads : enemySpawns));
        const eBase = this.spawnBases[ef] ?? (ePool[0] ? { x: ePool[0].x, y: ePool[0].y } : { x: this.worldCX, y: this.worldCY });
        const keeperPort = ePool.length
            ? ePool.reduce((best, s) => (Math.hypot(s.x - eBase.x, s.y - eBase.y) < Math.hypot(best.x - eBase.x, best.y - eBase.y) ? s : best), ePool[0])
            : null;
        if (keeperPort) {
            this.ensureType(keeperPort.key, ef);
            this.pendingKeeperLane = keeperPort.lane;
        }

        this.diagPush('playerSetup', { side: f, control: setup.control, lanes: this.playerCtlLanes.size, unitKey: setup.unitKey });
    }

    /** 玩家键盘移动（有输入时接管这一帧：不索敌不出手，只走）。返回 true = 本帧已处理 */
    private stepHeroInput(m: WarMan, dt: number): boolean {
        const inp = this.heroInput;
        if (!inp) return false;
        const spdK = this.terrainSpeedAt(m.x, m.y) * (this.unitHasFrenzy(m) ? SKILL_FRENZY_MOVE : 1.0) * (m.hero ? HERO_SPEED_MULT : 1);
        const spd = this.statsFor(m.key, m.f, m.hero === true).spd * spdK;
        const dx = inp.dx;
        const dy = inp.dy;
        const upK = this.uphillSpeedK(m.x, m.y, dx, dy);
        const [bx, by] = this.fieldBound(m.x + dx * spd * upK * dt, m.y + dy * spd * upK * dt);
        m.x = bx; m.y = by; m.tx = bx; m.ty = by;
        m.dir = this.dir8Hyst(m.dir, dx, dy);
        m.st = 0;
        m.foe = null;
        m.fightT = 0;
        m.lock = Math.max(0, (m.lock ?? 0) - dt);
        m.stuckT = 0;
        if (m.fadeT > 0) m.fadeT -= dt;
        m.ph += dt * 8;
        return true;
    }

    /**
     * 有人被打到 0 血的唯一出口：玩家落马 → 回本方边缘重整（不留尸、不算兵力）；
     * 其余照常留尸/溃逃，并给玩家（本人或受控编队）记功。
     * `killer === null` = 计策折损（【败】等，不是任何单位砍死的）——不留计功，也绝不能记到受害者一方头上。
     */
    private onManKilled(victim: WarMan, killer: WarMan | null): void {
        if (victim.hero) {
            this.heroDown(victim);
            return;
        }
        this.pushCorpse(victim);
        if (killer && this.playerSetup && killer.f === this.playerSetup.side
            && (killer.hero || this.playerCtlLanes.has(killer.lane))) {
            this.playerKills++;
            this.playerSetup.onKill(!!killer.hero);
            // 只显示两段：百人斩（100）／千人斩（1000），其余击杀数不触发
            if (this.playerKills === 100 || this.playerKills === 1000) {
                const anchor = (this.heroMan && this.heroMan.hp > 0) ? this.heroMan : killer;
                this.skillVfx.push({
                    six: 'baizhan',
                    kind: 'hundredKill',
                    side: killer.f as 0 | 1,
                    x: anchor.x,
                    y: anchor.y,
                    angle: 0,
                    startMs: performance.now(),
                    dur: 2.3,
                    playerCast: true,
                    anchor,
                    kills: this.playerKills,
                    targets: [],
                    points: [],
                });
            }
        }
    }

    /** 玩家本人的最大血量：历史峰值 + 当场科技/军团血量修正。出生、重整与 HUD 只走这里。 */
    public heroMaxHp(key: string, f: number): number {
        return Math.max(1, Math.round(this.statsFor(key, f, true).hp * HERO_HP_MULT));
    }

    /** 玩家技范围只跟官职与既有编队关系走，不读武将技、六计或主将光环。 */
    private playerLiveAffects(m: WarMan): boolean {
        const setup = this.playerSetup;
        return !!setup && playerLiveSkillAffects(
            setup.control, setup.side, m.f, m === this.heroMan, this.playerCtlLanes.has(m.lane),
        );
    }
    private unitHasFrenzy(m: WarMan): boolean {
        return (this.skillFrenzyTimer?.[m.f] ?? 0) > 0 || (this.playerSixFrenzyTimer > 0 && this.playerLiveAffects(m));
    }
    private unitHasShield(m: WarMan): boolean {
        return (this.skillShieldTimer?.[m.f] ?? 0) > 0 || (this.playerSixShieldTimer > 0 && this.playerLiveAffects(m));
    }
    /** 玩家献计在官职范围内的加成倍数（武将放的计 = 1）；同时吃到两种取强的 */
    private frenzyK(m: WarMan): number {
        const player = this.playerSixFrenzyTimer > 0 && this.playerLiveAffects(m) ? this.playerSixBoost : 0;
        const general = (this.skillFrenzyTimer?.[m.f] ?? 0) > 0 ? 1 : 0;
        return Math.max(player, general);
    }
    private frenzyDmgMul(m: WarMan): number { return 1 + (SKILL_FRENZY_DMG - 1) * this.frenzyK(m); }
    private frenzyAtkSpdMul(m: WarMan): number { return 1 + (SKILL_FRENZY_ATKSPD - 1) * this.frenzyK(m); }
    /** 【胜】受伤倍率：玩家献计按倍数叠乘（×3 ⇒ 0.4³ ≈ 0.06）；【并】倒戈后 3 秒内无敌（0） */
    private shieldTakenMul(m: WarMan): number {
        if ((m.defectInvulnTimer ?? 0) > 0) return 0;
        const player = this.playerSixShieldTimer > 0 && this.playerLiveAffects(m) ? this.playerSixBoost : 0;
        const general = (this.skillShieldTimer?.[m.f] ?? 0) > 0 ? 1 : 0;
        const k = Math.max(player, general);
        return k > 0 ? SKILL_SHIELD_TAKEN ** k : 1.0;
    }
    private unitHasPanic(m: WarMan): boolean {
        return ((this.skillPanicTimer?.[m.f] ?? 0) > 0 || (m.playerPanicTimer ?? 0) > 0) && !m.hero && !m.siegeW;
    }
    /** 是否为英雄级法术单位（兼并战计招降：士兵混乱无血后不死，改阵营并满血） */
    private isHeroCaster(m: WarMan): boolean {
        return CASTER_TYPES.has(m.key) && (!!m.hero || !BASIC_CASTER_TYPES.has(m.key));
    }
    /** 英雄法师招降：士兵无血时不死，改变阵营并回满血 */
    private convertSoldierByCaster(m: WarMan, newF: 0 | 1): void {
        if (m.key) this.ensureType(m.key, newF);
        m.f = newF; this.rosterVer++; this.sideVer++;
        m.hp = this.statsFor(m.key, newF, false).hp;
        m.flag = true;
        m.playerPanicTimer = 0;
        m.casterPanic = undefined;
        m.casterConvertF = undefined;
        m.defectInvulnTimer = SKILL_DEFECT_INVULN_SEC;
        const myLanes = this.spawns.filter((sp) => sp.f === newF && !sp.playerElite);
        if (myLanes.length > 0) {
            const nl = myLanes.reduce<typeof myLanes[number] | null>((best, sp) =>
                (!best || (sp.x - m.x) ** 2 + (sp.y - m.y) ** 2 < (best.x - m.x) ** 2 + (best.y - m.y) ** 2) ? sp : best, null);
            if (nl) { m.lane = nl.lane; this.rosterVer++; }
        }
        if (newF === 0 && this.battleType === 'siege' && (m.guardPost || !m.outside1 || this.insideRing(m.x, m.y))) {
            this.defenderGarrisonDefected = true;
            this.holdLanes.clear();
            for (const u of this.men) {
                if (u.f === 1 && u.guardPost) {
                    u.guardPost = undefined;
                    u.stuckT = 0;
                    u.aimT = 0;
                }
            }
        }
        m.foe = null; m.fightT = 0; m.lock = 0; m.st = 0; m.march = false; m.port = null; m.guardPost = undefined;
        m.tx = m.x; m.ty = m.y; m.claims = 0; m.claimsNext = 0; m.atkers = 0; m.atkNext = 0;
        m.fadeT = FADE_IN; m.fadeMax = FADE_IN;
    }

    private heroDown(m: WarMan): void {
        if (m === this.keeperMan) {
            if (this.keeperRespawnTimer > 0) return;
            m.hp = 0;
            m.pop = 0;
            this.pushCorpse(m);
            this.keeperRespawnTimer = 10;
            return;
        }
        if (this.heroRespawnTimer > 0) return; // 正在倒计时复活中，防重复触发
        m.hp = 0;
        m.pop = 0;
        this.pushCorpse(m);
        this.heroRespawnTimer = 10;
        this.heroInput = null;
        this.playerSetup?.onHeroDown();
        this.diagPush('heroDown', { sec: +this.battleSec.toFixed(1) });
    }

    /** 🔴 [2026-09-09 主人定] 阵亡 10 秒后复活：在本方后方重生并重置满血 */
    /**
     * 🔴 [2026-10-30 主人令「把玩家的行为方式和普通士兵用一个逻辑，视为普通兵的行为」]
     * 普通士兵与本队同生共死，而乱入者/维序者不死/会复活：当原属分队在场普通兵全灭（或第二波在后方大本营刷新导致相隔千里）时，
     * 自动将其并入离自己最近、仍有在场普通兵存活的本方分队（同步 lane 与排阵槽位 dep/slotY），始终作为普通队员随队行动。
     */
    private syncHeroToLiveSquad(): void {
        this.syncRepToLiveSquad(this.heroMan, true);
        this.syncRepToLiveSquad(this.keeperMan, false);
    }

    private syncRepToLiveSquad(m: WarMan | null, isPlayer: boolean): void {
        if (!m || m.hp <= 0 || this.marching || m.march || this.skirmish) return;
        const laneStats = new Map<number, { x: number; y: number; n: number }>();
        for (const u of this.men) {
            if (u.hp <= 0 || u.f !== m.f || u.hero || u.siegeW || u.lane < 0 || u.guardPost) continue;
            const cur = laneStats.get(u.lane);
            if (cur) { cur.x += u.x; cur.y += u.y; cur.n++; }
            else laneStats.set(u.lane, { x: u.x, y: u.y, n: 1 });
        }
        if (laneStats.size === 0) {
            for (const u of this.men) {
                if (u.hp <= 0 || u.f !== m.f || u.hero || u.siegeW || u.lane < 0) continue;
                const cur = laneStats.get(u.lane);
                if (cur) { cur.x += u.x; cur.y += u.y; cur.n++; }
                else laneStats.set(u.lane, { x: u.x, y: u.y, n: 1 });
            }
        }
        if (laneStats.size === 0) return;
        for (const st of laneStats.values()) { st.x /= st.n; st.y /= st.n; }
        const curSt = laneStats.get(m.lane);
        const curDist = curSt ? Math.hypot(curSt.x - m.x, curSt.y - m.y) : Infinity;
        if (curSt && curDist <= 550 && !this.remnantLanes.has(m.lane)) return;
        let bestLane = m.lane;
        let bestDist = curDist;
        for (const [lane, st] of laneStats) {
            if (this.remnantLanes.has(lane) && curSt && !this.remnantLanes.has(m.lane)) continue;
            const d = Math.hypot(st.x - m.x, st.y - m.y);
            if (!curSt || d + 180 < bestDist) {
                bestDist = d;
                bestLane = lane;
            }
        }
        if (bestLane !== m.lane && bestLane >= 0) {
            m.lane = bestLane; this.rosterVer++;
            const port = this.spawns[bestLane];
            if (port) {
                const files = this.filesOfSide(port.key, m.f as 0 | 1);
                const sp = marchSpacingOf(port.key);
                const spDep = marchDepthSpacingOf(port.key);
                m.dep = spDep;
                m.slotY = (Math.floor(files / 2) - (files - 1) / 2) * sp;
            }
            if (isPlayer && this.playerSetup && this.playerSetup.control === 'one') {
                this.rebuildPlayerCtlLanes(this.playerSetup);
            }
        }
    }

    private respawnHero(): void {
        const m = this.heroMan;
        if (!m || !this.playerSetup) return;
        this.respawnRepUnit(m, true);
        this.diagPush('heroRespawn', { sec: +this.battleSec.toFixed(1) });
    }

    private respawnKeeper(): void {
        const m = this.keeperMan;
        if (!m) return;
        this.respawnRepUnit(m, false);
    }

    private respawnRepUnit(m: WarMan, isPlayer: boolean): void {
        // 优先在仍有在场本队士兵或仍有后备兵源的本方出兵口复活并归队
        this.syncRepToLiveSquad(m, isPlayer);
        const _port = (m.lane >= 0 ? this.spawns[m.lane] : undefined) ?? this.spawnBases[m.f] ?? { x: this.worldCX, y: this.worldCY };
        const [x, y] = (m.f === 1 && this.battleType === 'siege' && this.deCity)
            ? this.settleCitySpawn(_port.x, _port.y, m.key)   // 城内复活不压墙、不进建筑
            : [_port.x, _port.y];
        m.hp = this.heroMaxHp(m.key, m.f);
        m.x = x; m.y = y; m.tx = x; m.ty = y; m.prevX = x; m.prevY = y; m.anchorX = x; m.anchorY = y;
        m.dir = this.dir8(this.advanceVec[m.f].x, this.advanceVec[m.f].y);
        m.foe = null; m.aimFoe = null; m.reservedFoe = null; m.lock = 0; m.st = 0; m.fightT = 0; m.stuckT = 0; m.kiting = false;
        m.noFoeSec = LANE_REGROUP_SEC;
        m.outside1 = undefined;
        m.guardPost = (m.f === 1 && this.battleType === 'siege' && !!this.deCity && !this.isDefenderGateDestroyed())
            ? { x, y }
            : undefined;
        m.fadeT = 2; m.fadeMax = 2;
        if (isPlayer) {
            this.heroInput = null;
            this.heroClickOrder = null;
        }
        if (!this.men.includes(m)) {
            this.men.push(m);
        }
        this.syncRepToLiveSquad(m, isPlayer);
    }

    private keepHeroWithTroops(): void {
        this.heroStranded = this.keepRepWithTroops(this.heroMan, true);
        this.keeperStranded = this.keepRepWithTroops(this.keeperMan, false);
    }

    private keepRepWithTroops(m: WarMan | null, isPlayer: boolean): boolean {
        if (!this.active || this.over || !m || m.hp <= 0 || this.skirmish || !this.men.includes(m)) {
            return false;
        }
        if (this.deployT > 0 && m.lane >= 0) return false;
        const f = m.f;
        let nearest = Infinity;
        for (const u of this.men) {
            if (u === m || u.hp <= 0 || u.hero || u.f !== f || u.siegeW) continue;
            const d = Math.hypot(u.x - m.x, u.y - m.y);
            if (d < nearest) nearest = d;
        }
        const manualBusy = isPlayer && (!!this.heroInput || !!this.heroClickOrder);
        const stranded = nearest > HERO_STRAY_DIST && !manualBusy && !m.foe;
        if (!stranded) return false;
        const stats = new Map<number, { x: number; y: number; n: number; dep: number }>();
        for (const u of this.men) {
            if (u.hp <= 0 || u.hero || u.f !== f || u.lane < 0 || u.siegeW) continue;
            const cur = stats.get(u.lane) ?? { x: 0, y: 0, n: 0, dep: 0 };
            cur.x += u.x; cur.y += u.y; cur.dep += u.dep; cur.n++;
            stats.set(u.lane, cur);
        }
        if (!stats.size) return true;
        let bestLane = -1, bestD = Infinity;
        for (const [lane, st] of stats) {
            const d = Math.hypot(st.x / st.n - m.x, st.y / st.n - m.y);
            if (d < bestD) { bestD = d; bestLane = lane; }
        }
        const st = stats.get(bestLane);
        if (!st) return true;
        m.lane = bestLane; this.rosterVer++;
        m.dep = Math.round(st.dep / st.n);
        m.slotY = 0;
        m.port = m.march ? (this.spawns[bestLane] ?? null) : null;
        m.stuckT = 0;
        m.netT = 0;
        if (this.deployT > 0) {
            let px = st.x / st.n, py = st.y / st.n;
            [px, py] = this.fieldBound(px, py);
            m.x = px; m.y = py; m.tx = px; m.ty = py;
            m.prevX = px; m.prevY = py;
            m.anchorX = px; m.anchorY = py;
            m.y0 = py;
        }
        if (isPlayer && this.playerSetup && this.playerSetup.control === 'one') this.rebuildPlayerCtlLanes(this.playerSetup);
        return true;
    }

    /**
     * 🔴 [2026-11-07 主人令·只保留正在交战的 4 个顺位]
     * 镜头目标挑选先后顺序（只认 `m.foe !== null` 正在交战的士兵）：
     *   0：正在交战的【乱入者】（heroMan）
     *   1：正在交战的【维序者】（keeperMan）
     *   2：正在交战的【主将队士兵】（离当前画面中心最近的一名）
     *   3：正在交战的【普通士兵】（离当前画面中心最近的一名）
     *   4：未交战（不进入锁定；全场无人交战的开局行军期默认跟【乱入者】走，一旦有人接战立即按 0～3 锁定交战士兵直至其阵亡）
     */
    private pickCamTarget(hero: WarMan): WarMan | null {
        const watched = this.camWatchMan;
        if (this.camTier >= 0 && watched && watched.hp > 0 && this.men.includes(watched)) {
            return watched;
        }

        const keeper = this.keeperMan;
        const tierOf = (m: WarMan): number => {
            if (!m.foe) return 4;
            if (m === hero) return 0;
            if (keeper && m === keeper) return 1;
            return this.spawns[m.lane]?.commander ? 2 : 3;
        };
        const eligible = (m: WarMan): boolean => m.hp > 0 && !m.siegeW && this.men.includes(m);

        let bestTier = 4;
        for (const m of this.men) {
            if (!eligible(m)) continue;
            const t = tierOf(m);
            if (t < bestTier) bestTier = t;
        }
        if (bestTier === 4) {
            this.resetCamFollow();
            if (eligible(hero)) return hero;
            if (keeper && eligible(keeper)) return keeper;
            return null;
        }

        const switched = this.deployT <= 0 && this.battleSec > 0.5;
        this.camTier = bestTier;
        if (switched) this.camSwitchLockTimer = CAM_HOLD_SEC;

        const cx = this.worldCX - this.tacticalPanX / this.tacticalZoom;
        const cy = this.worldCY - this.tacticalPanY / this.tacticalZoom;
        let best: WarMan | null = null, bestD = Infinity;
        for (const m of this.men) {
            if (!eligible(m) || tierOf(m) !== bestTier) continue;
            const d = Math.hypot(m.x - cx, m.y - cy);
            if (d < bestD) { best = m; bestD = d; }
        }
        this.camWatchMan = best;
        return best;
    }

    private resetCamFollow(): void {
        this.camWatchMan = null;
        this.camTier = -1;
        this.camHoldT = 0;
    }

    /** 唯一的镜头目标仲裁入口：一旦锁定某名士兵（camWatchMan），固定以他为中心点直至他阵亡，绝不中途跳机位。 */
    private resolveHeroCamTarget(hero: WarMan, dt: number): WarMan | null {
        const watched = this.camWatchMan;
        const targetLost = this.camTier >= 0 && (!watched || watched.hp <= 0 || !this.men.includes(watched));
        if (targetLost) {
            // 当前锁定的士兵阵亡：在倒下位置平稳停留 CAM_HOLD_SEC（4.5 秒）后再按先后顺序锁定下一名士兵
            this.camHoldT = CAM_HOLD_SEC;
            this.camWatchMan = null;
            this.camTier = -1;
            if (this.deployT <= 0) this.camSwitchLockTimer = CAM_HOLD_SEC;
        }
        if (this.camHoldT > 0) {
            this.camHoldT -= dt;
            if (this.camHoldT > 0) return null;
        }
        return this.pickCamTarget(hero);
    }

    /**
     * 🔴 [2026-10-26 主人令「缩放时保持画面中心」] 改缩放倍率并等比改平移：平移是屏幕像素，
     *    画面中心世界点 = worldC − pan/zoom，只改 zoom 不改 pan 画面中心就会漂走。滚轮与面板滑条都走这里。
     *    🔴 [2026-10-27] 缩放不再暂停自动跟随（原来这里置 userInteractingTimer = 9）：中心已保持，没必要停跟；
     *    停了的话放大后乱入者走出画面也没人追。只有拖拽才暂停跟随。
     */
    public setTacticalZoomKeepCenter(nextZoom: number): void {
        const old = this.tacticalZoom;
        this.tacticalZoom = nextZoom;
        if (old > 0) {
            this.tacticalPanX *= nextZoom / old;
            this.tacticalPanY *= nextZoom / old;
        }
        this.clampTacticalPan();
    }

    /** [2026-08-19 主人需求] 13 战斗退出按钮（点击后按当前兵力比自动结算战果，走 onDecision 通道） */
    private exitBtn: HTMLButtonElement | null = null;

    /** 🔴 [2026-10-08 主人「请给战术模式添加用鼠标滚轴可以使战场画面缩放功能」] 战术模式战场画面缩放比例（1~2.5；1 = 基础画面，只许放大不许拉远，2026-10-08 主人定） */
    tacticalZoom = 1.0;
    /** 🔴 [2026-10-08 主人「战术模式放大后，可以拖拽镜头视角」] 放大后的镜头平移（屏幕像素，相对屏幕中心；缩放为 1 时恒为 0） */
    tacticalPanX = 0;
    tacticalPanY = 0;
    /** 绘制分项计时（tDrawUnits / tDrawDecor）要逐个物体计时，开销不小；调试时在控制台设为 true 再看 perfStats */
    public perfStatsDetail = false;
    /** 调试用：true = 关闭屏幕外士兵剔除（用来逐像素核对剔除前后画面一致） */
    public perfNoCull = false;
    public perfStats = {
        decorTotal: 0,
        decorDrawn: 0,
        decorCulled: 0,
        unitsCulled: 0,
        tGL: 0,
        tCull: 0,
        tSort: 0,
        tDrawDecor: 0,
        tDrawUnits: 0,
        tTotal: 0,
    };
    /** 把平移卡在「放大后的画面不露边」的范围内 */
    private clampTacticalPan(): void {
        const cv = this.canvas;
        if (!cv) { this.tacticalPanX = 0; this.tacticalPanY = 0; return; }
        const nGrid = this.groundLayerGL?.data?.width ?? 120;
        const mapW = Math.max(TAC_MAP_HALF_W * 2, nGrid * 96), mapH = Math.max(TAC_MAP_HALF_H * 2, nGrid * 48);
        const limX = Math.max(0, (mapW * this.tacticalZoom - cv.width) / 2);
        const limY = Math.max(0, (mapH * this.tacticalZoom - cv.height) / 2);
        this.tacticalPanX = Math.max(-limX, Math.min(limX, this.tacticalPanX));
        this.tacticalPanY = Math.max(-limY, Math.min(limY, this.tacticalPanY));
    }

    /** 挂到 body（全屏透明 canvas，叠在地图 DOM 之上；透明像素不遮挡地图，只画精灵） */
    public attach(): void {
        if (this.canvas) return;
        const cv = document.createElement('canvas');
        cv.style.cssText = 'position:fixed;inset:0;z-index:400;pointer-events:none;display:none;';
        cv.width = window.innerWidth;
        cv.height = window.innerHeight;
        document.body.appendChild(cv);
        this.canvas = cv;
        this.ctx = cv.getContext('2d', { alpha: true });

        // M3 WebGL 地面层底层画布（挂在士兵画布下面，z-index: 390）
        const glCv = document.createElement('canvas');
        glCv.style.cssText = 'position:fixed;inset:0;z-index:390;pointer-events:none;display:none;';
        glCv.width = window.innerWidth;
        glCv.height = window.innerHeight;
        document.body.appendChild(glCv);
        this.glCanvas = glCv;

        this.ground = document.createElement('canvas');
        this.ground.width = TAC_MAP_HALF_W * 2;
        this.ground.height = TAC_MAP_HALF_H * 2;
        this.groundCtx = this.ground.getContext('2d', { alpha: true });
        // [2026-09-10 主人需求] 战术模式右上角退出战斗按钮已删除/移入战术模式玩家面板（PlayerScene13Control）
        const onResize = () => {
            if (!this.canvas) return;
            this.restoreStrategyMap();
            this.canvas.width = window.innerWidth;
            this.canvas.height = window.innerHeight;
            if (this.glCanvas) {
                this.glCanvas.width = this.canvas.width;
                this.glCanvas.height = this.canvas.height;
                this.groundLayerGL?.resize(this.canvas.width, this.canvas.height);
            }
        };
        window.addEventListener('resize', onResize);

        // 🔴 [2026-10-08 主人「请给战术模式添加用鼠标滚轴可以使战场画面缩放功能」]
        const onWheel = (e: WheelEvent) => {
            if (!this.active && !this.lingering) return;
            if ((window as any).game?.combatUI?.isCorrectorOpen?.()) return;
            // 只认战场地面（13 画布 pointer-events:none，滚轮落在底下的地图容器上）；面板/列表照常滚动
            const t = e.target as HTMLElement | null;
            // 🔴 战术期间 #map 被盖成 visibility:hidden，不参与命中测试，滚轮的 target 实测是 BODY/HTML —— 也要放行
            if (!t || !(t === document.body || t === document.documentElement || t.id === 'map' || t.closest('#map') || t.tagName === 'CANVAS')) return;
            e.preventDefault();
            e.stopPropagation();   // 捕获阶段拦下，底下的 Leaflet 战略地图不许跟着缩放
            const zoomDelta = -e.deltaY * 0.0015;
            const nextZoom = this.tacticalZoom * Math.exp(zoomDelta);
            const minZoom = this.deCampaignMapId ? 0.15 : (this.useGroundGL ? 0.45 : 1.0);
            this.setTacticalZoomKeepCenter(Math.max(minZoom, Math.min(2.5, nextZoom)));
        };
        window.addEventListener('wheel', onWheel, { passive: false, capture: true });

        // 🔴 [2026-10-08 主人「战术模式放大后，可以拖拽镜头视角」] 放大后按住左键拖动平移；目标判定同滚轮（战术期间 #map 隐藏，命中 BODY）
        let dragging = false;
        let lastX = 0, lastY = 0, downX = 0, downY = 0;
        const onDown = (e: MouseEvent) => {
            const canDrag = this.useGroundGL || this.tacticalZoom > 1.001;
            // 🔴 [2026-11-04 主人报「程序地图不能拖拽查看」] 原只认 active：攻城预览页（scratch/_siege_preview.html）与战后停留画面
            //    处在 lingering（active=false）⇒ 滚轮能缩放、左键却拖不动。与滚轮同一判据：active 或 lingering 都可拖。
            if (e.button !== 0 || (!this.active && !this.lingering) || !canDrag) return;
            const t = e.target as HTMLElement | null;
            if (!t || !(t === document.body || t === document.documentElement || t.id === 'map' || t.closest('#map') || t.tagName === 'CANVAS')) return;
            dragging = true; lastX = downX = e.clientX; lastY = downY = e.clientY;
            document.body.style.cursor = 'grabbing';
            e.preventDefault();
        };
        const onMove = (e: MouseEvent) => {
            if (!dragging) return;
            // 🔴 [2026-10-26 主人令「单击不算手动操作，拖动才算」] 按下后挪出 4 像素才算拖动，才暂停自动跟随 9 秒
            if (this.userInteractingTimer > 0 || Math.hypot(e.clientX - downX, e.clientY - downY) > 4) {
                this.userInteractingTimer = 9.0;
                this.skillCamTimer = 0;
                this.skillCamReturn = 0;
            }
            this.tacticalPanX += e.clientX - lastX;
            this.tacticalPanY += e.clientY - lastY;
            lastX = e.clientX; lastY = e.clientY;
            this.clampTacticalPan();
        };
        const onUp = () => {
            if (!dragging) return;
            dragging = false;
            document.body.style.cursor = '';
        };
        window.addEventListener('mousedown', onDown, { capture: true });
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        window.addEventListener('blur', onUp);
    }

    public isActive(): boolean {
        return this.active;
    }

    /** 战术播报是否仍在念／排队（退场前须等它完；见 BattleSceneLayer） */
    public isBattleBriefingSpeaking(): boolean {
        return this.battleBriefingSpeaking;
    }

    /**
     * 演出的实时兵力（人，不是精灵）：场上活着的 + 出兵口没出的，1 精灵 = 本场 troopsPerSprite 兵。
     * 供战斗面板显示用 —— 13 期间引擎被冻结，`unit.troops` 是不动的，
     * 面板不接这里就会出现「屏幕上人一直在死、血槽数字纹丝不动」（主人 2026-08-11 提）。
     */
    public getLiveTroops(): { attacker: number; defender: number } | null {
        // 🔴 残局待命（active=false、lingering=true）也必须继续供数，否则战斗一结束
        //    面板会瞬间掉回引擎那套冻结数值 —— 观感就是「数字突然换了个来源」（主人 2026-08-12 实锤）。
        if (!this.active && !this.lingering) return null;
        // 🔴 按人口加权：象/车 1 精灵 = 2 个兵额、炮 = 3。不加权的话象类文化的兵力会凭空缩水。
        const n = [0, 0];
        for (const sp of this.spawns) n[sp.f] += Math.max(0, sp.pool) * sp.pop;
        // 小队模式：玩家本人算一个兵（与判胜负同口径）
        for (const m of this.men) if (m.hp > 0) n[m.f] += (m.hero && this.skirmish) ? 1 : m.pop;
        return { attacker: Math.round(n[0] * this.troopsPerSprite), defender: Math.round(n[1] * this.troopsPerSprite) };
    }

    /**
     * 开局总兵力（人），供战斗面板算演出进度用（已消耗占比 → 三幕节奏）。
     * 🔴 引擎在 13 期间是冻结的，`elapsed` 恒为 0，面板不能再用它算进度 —— 见 CombatUI 的说明。
     */
    public getInitialTroops(): { attacker: number; defender: number; total: number } | null {
        if (!this.active && !this.lingering) return null;
        const a = Math.round(this.initPool[0] * this.troopsPerSprite);
        const d = Math.round(this.initPool[1] * this.troopsPerSprite);
        return { attacker: a, defender: d, total: a + d };
    }

    /**
     * [2026-10-20 主人定·66 建筑文化科技] 解析攻守双方的 66 建筑文化：
     *   1) 攻城战守方（side === 1 && battleType === 'siege'）：取守城据点的 `buildingStyle`（66 文化）；
     *   2) 带将领的一方：取 `GENERAL_CULTURE[generalId]`（每个武将的独立 66 文化属性）；
     *   3) 按势力查据点或主将：取该势力据点的 `buildingStyle` 或势力主将的 `GENERAL_CULTURE`；
     *   4) 兜底归一化 `this.sideCulture[side]`。
     */
    private sideTechCulture(side: 0 | 1): TechCulture {
        if (side === 1 && this.battleType === 'siege') {
            const cityStyle = this.defenderCityRecord()?.buildingStyle;
            if (cityStyle) return normalizeTechCulture66(String(cityStyle));
        }
        const gid = this.sideGeneralId[side];
        const gidStyle = getGeneralCulture(gid);
        if (gidStyle) {
            return normalizeTechCulture66(String(gidStyle));
        }
        const fid = this.sideFaction[side];
        if (fid) {
            const facGen = getFactionGeneral(fid)?.generalId;
            const facStyle = getGeneralCulture(facGen);
            if (facStyle) {
                return normalizeTechCulture66(String(facStyle));
            }
            const city = (CITIES_V2 as any[]).find((c) => c.factionId === fid);
            if (city?.buildingStyle) {
                return normalizeTechCulture66(String(city.buildingStyle));
            }
        }
        return normalizeTechCulture66(this.sideCulture[side]);
    }

    private sideTechSeed(side: 0 | 1): string {
        return this.sideFaction[side]
            || this.sideGeneralId[side]
            || (side === 1 ? (this.defenderCityId || 'defender') : 'attacker');
    }

    /**
     * [军事科技] 取某兵种完整数据：基础档 + 该方（f = 0 攻 / 1 守）已解锁科技。
     * 🔴 每方按自己 66 建筑文化 + 当前年份算（同一兵种攻守双方数值可能不同）。
     * 🔴 返回新对象、绝不原地改 WAR_TYPES（就地改会逐场累积爆表）。分表缓存，一年才失效一次。
     */
    statsFor(key: string, f: number, playerHero = false): WarType & { sight?: number } {
        // 城墙/城门建筑：直接返回 DE 属性（不走科技/文化，建筑不吃兵种科技加成）
        const wall = WALL_GATE_STATS[key];
        if (wall) return wall;
        const y = this.techYearGetter?.() ?? this.techYear;
        if (y !== this.techYear) this.onTechYearChanged(y);
        // 玩家与普通同兵模士兵分缓存：玩家用历史峰值，当前兵模只保留外观和攻击/受击类别。
        const cacheKey = playerHero ? `player:${key}` : key;
        let v = this.techStats[f].get(cacheKey);
        if (!v) {
            const current = WAR_TYPES[key] ?? WAR_TYPES.light_infantry;
            // 🔴 [2026-11-07 主人定「探马者和捣乱者（乱入者与维序者）都是其中一名士兵，属性同兵模属性，并无特殊能力」]
            // 100% 沿用当前兵模与本方军团科技的普通士兵属性，不再叠加历史峰值超模数值。
            const base: WarType = current;
            const side: 0 | 1 = f === 0 ? 0 : 1;
            const techs = selectLegionTechs(y, this.sideTechCulture(side), this.sideTechSeed(side));
            v = applyTechsToStats(base, key, techs, SIGHT_MAP[key] ?? 160);
            // 表与科技按旧尺（1 格 = 40px）算完，再统一换到地图尺（1 格 = DE_TILE_PX），见 DE_RULER_K 头注
            v = {
                ...v,
                spd: v.spd * DE_RULER_K,
                rng: v.rng * DE_RULER_K,
                ...(v.kite !== undefined ? { kite: v.kite * DE_RULER_K } : {}),
                ...(v.sight !== undefined ? { sight: v.sight * DE_RULER_K } : {}),
            };
            if (this.sideHpMult[f] !== 1) v = { ...v, hp: Math.max(1, Math.round(v.hp * this.sideHpMult[f])) };
            this.techStats[f].set(cacheKey, v);
        }
        return v;
    }

    /** [军事科技] 跨年：重建双方分表。🔴 播报不在这里——已挪 TimeSystem 年变回调（挂 13 循环会漏掉绝大多数解锁年份） */
    private onTechYearChanged(year: number): void {
        this.techYear = year;
        this.techStats = [new Map(), new Map()];
        this.techListYear = Number.NaN;
        this.techListCache = null;
    }

    /**
     * [军事科技] 双方各自已解锁的科技名（13 战斗面板「科技行」用；表顺序）。
     * 每方按自己 66 建筑文化 + 当前年份算——优先出现本文化特殊科技，攻守双方均固定 10 个科技。
     */
    public getSideTechs(): { attacker: MilitaryTech[]; defender: MilitaryTech[] } | null {
        if (!this.active && !this.lingering) return null;
        const year = this.techYearGetter?.() ?? this.techYear;
        if (this.techListYear !== year || !this.techListCache) {
            this.techListYear = year;
            this.techListCache = {
                attacker: selectLegionTechs(year, this.sideTechCulture(0), this.sideTechSeed(0)),
                defender: selectLegionTechs(year, this.sideTechCulture(1), this.sideTechSeed(1)),
            };
        }
        return this.techListCache;
    }

    /** 战斗开始 → 初始化出兵口（编制槽位派生）+ 开始加载素材 */
    public start(init: Scene13WarInit): void {
        this.diagT0 = performance.now();
        this.perfStep = [];
        this.perfRender = [];
        this.perfFrames = 0;
        this.perfPhase = {};
        this.aimCap = null;
        this.castWatch = null;
        this.castLoafObs?.disconnect(); this.castLoafObs = null; this.castLoaf = [];
        this.lastTickWall = 0;
        this.diagEvents = [];
        this.diagSent = false;
        this.laneReassignStat = { total: 0, behind: 0, behindNoGate: 0, flipped: 0 };
        this.backStat = { regroup: 0, aim: 0, home: 0, remnant: 0, guard: 0, march: 0, backMax: 0, standbyLaneSec: 0, samples: 0 };
        this.backStatAt = 0;
        this.diagPush('start', {
            att: init.attackerTroops, def: init.defenderTroops,
            attR: init.attackerRegion, defR: init.defenderRegion,
            attB: init.attackerBonus, defB: init.defenderBonus,
            type: init.battleType ?? 'field',
            // [2026-11-09 主人问「悬念要分清是经典战还是跟随武将的仗」] story＝经典战（名将军团参战）；普通攻城也有「X 攻防战」标题，不能拿标题判
            story: !!init.classicBattle, title: init.title ?? null,
        });
        this.attach();
        // 战术模式严格按参战方所属 67 文化曲池播放背景音乐（若已在播该文化曲池内的曲子则不打断，否则切入该文化 DE 主题曲）
        const tacGid = init.followedOnDefenderSide
            ? (init.defenderGeneralId || (init.defenderFactionId ? getFactionGeneral(init.defenderFactionId)?.generalId : undefined))
            : (init.attackerGeneralId || (init.attackerFactionId ? getFactionGeneral(init.attackerFactionId)?.generalId : undefined));
        const tacCulture = (tacGid ? getGeneralCulture(tacGid) : undefined)
            || (init.followedOnDefenderSide ? (init.defenderRegion ?? init.attackerRegion) : (init.attackerRegion ?? init.defenderRegion));
        audioManager.enterScene13Bgm(tacCulture);
        this.active = true;
        this.lingering = false;
        this.over = false;
        this.centerKilledAt = -1;
        this.spawns = [];
        this.men = [];
        this.corpses = [];
        this.fleers = [];
        this.arrows = [];
        this.slashes = [];
        this.sparks = [];
        this.fxs = [];
        this.skillVfx = [];
        this.fallenFlags = [];
        this.clouds = [];
        this.clearGround();
        this.restoreStrategyMap();
        this.cancelCanvasFade();    // 上一场的淡出还没走完就开新一场：画布回到满不透明、正常大小
        this.flushPanelRestore();   // 上一场延后的面板还原先做掉，再让下面的 onEnter 记「进场前状态」
        // [2026-08-16 修·进 13 闪旧尸体] 主画布同步清空：stop 只隐藏 canvas 不清内容，
        // start 后素材加载期 pending>0 → tick 不 render，会把上一场最后一帧（含尸体）亮出来。
        if (this.ctx && this.canvas) this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.tacticalZoom = 1.0;
        this.tacticalPanX = 0; this.tacticalPanY = 0; this.skillCamTimer = 0; this.skillCamFollowUnits = []; this.skillCamFollowUnits = []; this.camSwitchLockTimer = 0; this.hasLastCamFocus = false; this.skillCamReturn = 0;
        this.resetCamFollow();
        this.useGroundGL = false;
        if (this.glCanvas) this.glCanvas.style.display = 'none';
        this.clearDeCity();
        this.preserveCompletedBank();
        const nextFaction: [string, string] = [init.attackerFactionId ?? '', init.defenderFactionId ?? ''];
        // 🔴 [2026-10-26] 染色缓存按**显示势力**分（panshu 占位侧按主将势力染色，见 displayFaction）：
        //    两场不同的「同势力内战」引擎势力都是 panshu，只按引擎势力做 key 会复用上一场的错色素材。
        const bankCacheKey = [
            this.resolveDisplayFaction(nextFaction[0], init.attackerGeneralId),
            this.resolveDisplayFaction(nextFaction[1], init.defenderGeneralId),
        ].join('|');
        const cachedBank = this.completedBankCache?.key === bankCacheKey ? this.completedBankCache : null;
        this.bank = cachedBank?.bank ?? {};
        this.bankSides = cachedBank?.sides ?? new Map<string, Set<0 | 1>>();
        if (cachedBank) this.completedBankCache = null;   // 取出后由本场接管；完整收场时才重新入缓存
        this.diagPush('bankCache', { hit: !!cachedBank });
        this.sideFaction = nextFaction;
        this.deferredAssetLoads = [];
        this.pending = 0;
        this.assetGen++;             // 上一场在途素材的回调从此不再加减本场 pending（见 assetGen）
        this.pendingStartedAt = 0;   // 防死锁计时重置（新战斗重新计 30s）
        this.battleSec = 0;          // 本场计时归零（HARD_STOP_SEC / NO_KILL_SEC 都按它算）
        this.battleSpeed = 1;
        this.effSpeed = 1;
        this.lastKillSec = 0;
        this.stallReported = false;
        this.assetsReadyOnce = false;
        this.diagAssetsReady = false;   // 每一场都重新记录 assetsReady，不能只保留页面首场的时间
        this.enemyCen = [null, null];
        this.gm = new Map();
        this.gr = new Map();
        this.gs = new Map();
        this.grNot = [new Map(), new Map()];
        this.grSideVer = -1;
        this.laneTargets.clear();

        const cv = this.canvas;
        if (cv) {
            cv.style.display = 'block';
            // 🔴 [2026-10-03 主人「添加一个丝滑进场」] 原来是画布一显示、第一帧画出整张战场底图，在战略地图上「啪」地盖上去。
            //    现在先置为全透明 + 略缩（scale 0.96），等 render() 第一次真正画出来才淡入并归位（见 beginEntryFade）。
            this.prepareEntryFade(cv);
        }
        // [2026-08-19 主人需求] 战斗开始 → 显示退出按钮（13 演出期间可见）
        if (this.exitBtn) this.exitBtn.style.display = 'block';

        // [2026-08-16 主人需求] 进入 13 战斗模式后，军团面板和军情面板自动收起（记录状态供退出时还原）
        const game = (window as any).game;
        game?.cameraFollowUI?.onEnterBattleScene13?.();
        game?.brawlFeedPanel?.onEnterBattleScene13?.();
        this.initScene13SkillSystem(init);
        // 🔴 [2026-08-26 主人定] 战术模式专用 UI 布局：立绘分置左下/右下，血槽在上，科技在下
        // 🔴 [2026-10-27 主人令「攻方立绘固定在左，攻方从右边杀来很别扭」] 这个同步挪到下面算出两军出兵基座之后：
        //    立绘按两军在画面上的左右站位摆（见 syncScene13WarStart 的 attackerOnLeft）

        // [2026-08-11 势力本色] 攻守双方交给主游戏的 SpriteTinter 按 factionId 染色，
        // 与地图上的军团、旗帜、领土同一套色，不另起炉灶；可复用表已在 start 开头按攻守势力严格匹配。
        /**
         * 🔴 [2026-08-31 主人定] 八环质量优势**拆两半**：一半走伤害、一半走血量。
         *
         * 背景：`getScene13PowerBonus()` 给的 k 原来**全部**乘在伤害上
         *      （`o.hp -= dps * sideBonus[...]`），双方血池完全一样 ——
         *      于是名将侧只是「杀得更快」，并不「更耐打」，观感上就是不显灵。
         *      而主人实测定论是**血才是主导变量**。
         *
         * 拆法：伤害 ×k^(1−share)、血量 ×k^share，两者相乘仍是 **k**。
         *      也就是说**总战力一分没多、没少**，只是把同一份优势换了一半的兑现方式，
         *      所以八环依然「诚实」（这点很重要：注释里记着 2026-08-13 试过 ^0.75 超发被主人否，
         *      理由正是「八环不诚实、悬念变少」——本次拆分不碰总量，不属于超发）。
         * share = 0.5 即对半分。要全走伤害（回到旧行为）把它设 0。
         */
        const SCENE13_HP_SHARE = 0.5;
        const kAtt = Math.max(0.01, init.attackerBonus ?? 1);
        const kDef = Math.max(0.01, init.defenderBonus ?? 1);
        this.sideBonus = [
            Math.pow(kAtt, 1 - SCENE13_HP_SHARE),
            Math.pow(kDef, 1 - SCENE13_HP_SHARE),
        ];
        this.sideHpMult = [
            Math.pow(kAtt, SCENE13_HP_SHARE),
            Math.pow(kDef, SCENE13_HP_SHARE),
        ];
        this.battleType = init.battleType ?? 'field';
        this.deCampaignMapId = init.deCampaignMapId ?? null;
        this.defenderCityType = init.defenderCityType ?? null;
        this.defenderCityId = init.defenderCityId ?? null;
        this.defenderPassShape = init.defenderPassShape ?? null;
        this.defenderPassTerrain = init.defenderPassTerrain ?? null;
        this.defenderPassRoadDir = init.defenderPassRoadDir ?? null;
        if (init.passMountainConfig) {
            this.passMountainConfig = { ...this.passMountainConfig, ...init.passMountainConfig };
        }
        // 🔴 [2026-09-11 主人「和游戏同步」] 守方据点建筑风格：与战略地图同一解析源（只算一次，存起来）
        this.defenderMapStyle = (() => {
            const c: any = this.defenderCityRecord();
            if (!c) return null;
            return resolveCityDeBuildingStyle(c.id, c.type, c.region, c.lat, c.lng, c.buildingStyle);
        })();
        // [2026-08-31 主人定] 跟随军团在守方侧（回援守城）→ 攻守两侧左右对调，跟随军团固定左边。
        // 攻城战守方破墙前待命（近战不动、远程原地射击）；破墙联动倒塌 → 守方开始反击（2026-08-22 主人定）
        // 🔴 [2026-09-03 主人定] 城寨(stockade)与野战一致：守方不待命，直接开战。
        // 🔴 [2026-09-19 主人定] 漠北蒙古风格(MOBEI_MONGOL)和城寨野战一样：直接开战，守方不待命。
        this.siegeWithWalls = !this.deCampaignMapId && this.battleType === 'siege' && this.defenderCityType !== 'stockade' && !this.isMobeiMongolDefender();
        this.wallBreachRatios = new WeakMap();   // 🔴 [2026-10-20 主人令] 城墙破损档每场重新随机
        this.wallOrigAsset = new WeakMap();
        this.pendingWallFalls = [];
        // [2026-08-31] 本地名将加成已删（名将/精锐都走八环唯一通道，见 dmgVs 上方说明）。
        // [军事科技] 双方文化区 + 年份来源 + 分表重置（新一场战斗按当前年份重算，不沿用旧缓存）
        // 🔴 [2026-08-19] 双方兜底同为 CENTRAL：上游 GameAppCombatHooks 已按战场坐标兜过一次，
        //    这层只防 init 缺字段。绝不能像原来那样守方兜 'STEPPE' —— 攻守用两套不同的兜底，
        //    会让「同一文化区互攻」在面板上显示成两份完全不同的科技表（主人 2026-08-19 报障）。
        this.sideCulture = [init.attackerRegion || 'CENTRAL', init.defenderRegion || 'CENTRAL'];
        // 🔴 [2026-11-19 主人令「和历史模式同步」] 科技年份按**本场战斗年**（历史模式＝编年史当年；即时战斗经典战＝史实战役年）：
        //    即时战斗的日历一直停在开局年（QuickBattle 只暂停时间系统、不拨年份），原来会拿 -550 年的古典科技算公元后的仗。
        //    没给战斗年（随机/自由战斗、无史实的对局）才退回时间系统年份。
        this.techYearGetter = (typeof init.battleYear === 'number' && Number.isFinite(init.battleYear))
            ? () => init.battleYear as number
            : (init.getYear ?? null);
        this.techYear = this.techYearGetter?.() ?? GameConfig.TIME.TIMELINE_START_YEAR;
        this.techStats = [new Map(), new Map()];
        this.techListYear = Number.NaN;
        this.techListCache = null;
        this.batchCd = 0;
        this.deployT = DEPLOY_SECS;
        this.marching = true;    // 待命结束后进入列阵推进（见 MARCH_REL）
        this.meleeContactCount = 0;      // 每场重置：下一场重新等近战接上才起循环音景
        this.engagedQuietSec = MELEE_QUIET_SEC;   // 每场重置：接战前不放武将技
        this.meleeQuietSec = 0;
        this.contactSfxOn = false;
        this.adv = [0, 0];
        this.centerLat = init.centerLat;
        this.centerLng = init.centerLng;
        this.attackerGeneralId = init.attackerGeneralId ?? null;
        this.skirmish = init.skirmish ?? null;
        // 🔴 [2026-11-19 主人定] 军团战：1 模=10 兵，单方同屏 1000；小队仍 1:1
        if (this.skirmish) {
            this.troopsPerSprite = 1;
            this.sideCap = SIDE_CAP;
            this.trigger = TRIGGER;
        } else if (init.oneWave) {
            // 一波上场：兵多方正好 SIDE_CAP 模（坎尼 8.6 万 → 1 模＝86 兵，罗马 1000 对迦太基约 581）
            this.troopsPerSprite = Math.max(1, Math.ceil(Math.max(init.attackerTroops, init.defenderTroops) / SIDE_CAP));
            this.sideCap = SIDE_CAP;
            this.trigger = TRIGGER;
        } else {
            this.troopsPerSprite = SPRITE_TROOPS;
            this.sideCap = SIDE_CAP;
            this.trigger = TRIGGER;
        }
        // 🔴 [2026-10-22 主人「玩家剧情小战役，可以放大些到120%」] 小队模式人少，开场镜头放大到 120%（滚轮照样能缩放）
        if (this.skirmish) this.tacticalZoom = 1.2;

        try {
            // 攻守各一侧：row 0 最靠中线（攻方在左、守方在右）
            const sides: { region: string; troops: number; f: 0 | 1; factionId?: string | null; generalId?: string | null; hasElite: boolean }[] = [
                { region: init.attackerRegion, troops: init.attackerTroops, f: 0, factionId: init.attackerFactionId, generalId: init.attackerGeneralId, hasElite: !!init.attackerEliteName },
                { region: init.defenderRegion, troops: init.defenderTroops, f: 1, factionId: init.defenderFactionId, generalId: init.defenderGeneralId, hasElite: !!init.defenderEliteName },
            ];
            const VW = cv?.width ?? 1920;
            const VH = cv?.height ?? 1080;
            this.worldCX = VW / 2;
            this.worldCY = VH / 2;
            // 🔴 [2026-10-11 主人「攻击方的10个出兵点，都拥挤在一起」]
            //    纵深与横向间隔彻底拉开，相邻方阵预留通行间隔，杜绝拥挤踩踏
            // 🔴 [2026-10-11 主人令「我要方阵，不要一条线」] 三排排距收紧（原 200~240 让全军摊得太开，像一条线）
            // 🔴 [2026-11-19] 满编每队 100：攻方 5×20 纵深大，排距 = max(ROW_PITCH, 方阵纵深+净空)，三排不咬合
            // 仅保证方阵外缘不咬合，净空宜小；过大三排会像三条孤立长带
            const ROW_CLEAR = 80;
            const rowPitchOf = (f: 0 | 1): number => {
                const files = f === 0
                    ? Math.max(1, Math.round(MARCH_FILES_DEFAULT / 2))
                    : MARCH_FILES_DEFAULT;
                const ranks = Math.max(1, Math.ceil((this.sideCap / SIDE_LANES) / files));
                const formDepth = Math.max(0, ranks - 1) * MARCH_SP;
                return Math.max(ROW_DEPTH, ROW_PITCH, formDepth + ROW_CLEAR);
            };
            // `depth` 只给「攻城距／攻城器械前移」这类整体估算用（取攻方更大的排距）
            const depth = rowPitchOf(0);
            this.rowDepth = depth;

            // 🔴 [CC 裁定] 野战八方向出兵
            // 🔴 [2026-10-11 主人「攻击方出现在地图的攻击方向，防守方在地图的中间」「城池在中心，样式和战略地图一致」]
            //    攻城战同走八方向：城池＝战略地图同款建筑栈，摆在地图正中；攻方从真实来向出现。
            if (this.battleType === 'siege') {
                const rec: any = this.defenderCityRecord();
                // 🔴 [2026-10-20 主人令「战略地图不要镜像随机，我说的是战术模式」] 险要形制 + 镜像：
                //   · 据点默认形制走 `src/data/passShapes.ts`（按据点填，缺的按文化默认）；
                //   · **镜像只在战术模式随机**：每场攻城战掷一次 50%（战略地图仍用数据 mirror，不随机）；
                //     预览页（init 带形制）保持确定性，按数据 mirror，方便逐形制截图；
                //   · 视觉形制 = 默认形制按镜像翻一次；建筑布局形制 = 视觉形制再反一次
                //     （`strategicCityHtmlWith` 最后会套 scaleX(-1) 外壳，两层必须抵消）；
                //   · 预览页手选形制时 `init.defenderPassShape` 就是**视觉**形制，同样反推布局形制。
                const passMirror = this.defenderCityType === 'pass'
                    ? (init.defenderPassShape ? !!rec?.mirror : Math.random() < 0.5)
                    : !!rec?.mirror;
                const passBase: 'square' | 'rect' = this.defenderCityType === 'pass' && rec
                    ? passShapeForCity(rec.id, rec.buildingStyle)
                    : 'square';
                const passVisual = init.defenderPassShape ?? (passMirror ? mirrorPassShape(passBase) : passBase);
                this.defenderPassShape = passVisual;
                this.defenderPassLayoutShape = passMirror ? mirrorPassShape(passVisual) : passVisual;
                this.defenderPassTerrain = init.defenderPassTerrain ?? 'mound';
                if (this.defenderCityType === 'pass' && !this.defenderPassRoadDir) {
                    this.defenderPassRoadDir = PASS_VALLEY_DIRS_8[Math.floor(Math.random() * PASS_VALLEY_DIRS_8.length)];
                }
                const city: any = rec
                    ? { ...rec, mirror: passMirror, latitude: rec.latitude ?? rec.lat, longitude: rec.longitude ?? rec.lng, type: this.defenderCityType ?? rec.type }
                    : { id: this.defenderCityId || 'siege_city', name: '城池', type: this.defenderCityType || 'medium_city', region: init.defenderRegion || 'CENTRAL', factionId: init.defenderFactionId ?? null, mirror: passMirror, latitude: init.defenderCityLat ?? init.centerLat ?? 30, longitude: init.defenderCityLng ?? init.centerLng ?? 110 };
                // 🔴 [2026-10-11 主人「城池在中心，样式和战略地图一致」]
                //    战术攻城战守方据点同步生成战略地图同款建筑栈，确保 initWar 立即就绪，彻底避免异步延迟导致 fallback 进旧 13 左右布阵与残垣旧墙
                // 🔴 [2026-10-11 主人令「你先把所有都改为1.0」] 走 **DE 原生像素**版：件表按素材原生像素
                //    逐类（建筑）/逐件（墙·门·垛·箭塔）定宽；尺寸来自构建期常量表 `DE_SPRITE_BOX_W`，**同步可取**。
                //    必须是同步的：异步会让城池件表晚于「出兵口布阵」就绪 ⇒ 八方向出兵整支落到旧 13 回退阵型
                //    （实测八个方向基座恒为 512,450）。战略地图那条路不传原生表，一个像素不动。
                this.deCity = (city && !this.deCampaignMapId)
                    ? strategicCityHtmlNative(city, {
                        passShape: this.defenderPassLayoutShape && this.defenderPassLayoutShape !== 'square'
                            ? this.defenderPassLayoutShape : undefined,
                        battleYear: init.battleYear,
                    })
                    : null;
                this.deCityCenter = { x: this.worldCX, y: this.worldCY };
            }
            {
                const centerLat = init.centerLat || 30;
                const centerLng = init.centerLng || 110;
                const attFromLat = init.attackerFromLat || centerLat;
                const attFromLng = init.attackerFromLng || (centerLng - 1);
                const defFromLat = init.defenderFromLat;
                const defFromLng = init.defenderFromLng;
                {
                    // 🔴 [2026-10-11 主人报「军团从东北杀来，为什么战术模式中，攻方出现在西方？」]
                    //    八方向派生的**原点必须是城**，不是战场中心：本层把城摆在屏幕正中
                    //    （`deCityCenter = 世界中心 worldCX/CY`），而 `init.centerLat/Lng` 是**跟拍军团的渲染中心**
                    //    （`battleSceneTarget` → `getRenderedCenter(跟随单位.id)`，攻城外推后离城十几到几十公里）。
                    //    实测一场真机攻城战：城 43.76,11.25 ｜ center 43.6798,11.4807（离城 20.6km）
                    //    ｜ 攻方 43.6793,11.4814（在城南 20.7km，与 center 同一格）。
                    //    拿 center 当原点算出来的「来向」与「城→来处」差出一大截，`planSpawns` 再按这个方向
                    //    把攻方基座摆到原点外 1500~2000px ⇒ 攻方整支落到城的**另一侧**，看着就是
                    //    「东北杀来、出现在西边」。改成用被攻据点的坐标当原点，与 `spawnPlan.mjs`
                    //    头注「方位角由战场中心（＝城）→该军来处算出」同一口径。
                    const planCenter = (this.deCity && typeof init.defenderCityLat === 'number' && typeof init.defenderCityLng === 'number')
                        ? { lat: init.defenderCityLat, lng: init.defenderCityLng }
                        : { lat: centerLat, lng: centerLng };
                    // 井陉专属地图的绵蔓水在西侧，汉军居左背水，赵军居右。
                    const isJingxing = init.battleEventId === 'chron:evt_0373';
                    const plan = planSpawns({
                        center: planCenter,
                        attackerFrom: isJingxing
                            ? { lat: planCenter.lat, lng: planCenter.lng - 0.1 }
                            : { lat: attFromLat, lng: attFromLng },
                        defenderFrom: isJingxing
                            ? { lat: planCenter.lat, lng: planCenter.lng + 0.1 }
                            : defFromLat && defFromLng ? { lat: defFromLat, lng: defFromLng } : null,
                        battleType: this.deCity ? 'siege' : 'field',
                        // 🔴 [2026-10-11 主人令] 新战术模式只做陆战，**不许设计任何不可通行区域**：
                        //    水、树林、建筑、悬崖一律可通行 ⇒ 不再传 walkableAt（默认判定只挡出图，
                        //    见 systems/battlefield/spawnPlan.mjs 的 LAND_WAR_ALL_PASSABLE）。
                    });
                    // 🔴 [2026-10-11 AA 把底图改为「16:9 满铺矩形」(每格 64×32、中心 (60,60))] 出兵基座同步换矩形映射，
                    //    否则出兵口仍按旧等距菱形落位 ⇒ 位置错、uFwd/uSide 跟着歪（主人「重新整理出兵口位置」）。
                    //    🔴 [2026-10-12] 每格 64×32 → TAC_TILE_W×TAC_TILE_H（96×48，与 spawnPlan.cellFromOffset 同步）
                    let attSX = this.worldCX + (plan.attacker.x - 60) * TAC_TILE_W;
                    let attSY = this.worldCY + (plan.attacker.y - 60) * TAC_TILE_H;
                    if (this.deCity) {
                        // 攻城战：攻方沿来向退到城外，退到「地图还装得下」为止。
                        // 🔴 [2026-10-11 主人裁定「走甲：把基座夹进地图内」＋「请用专业游戏的方式执行」
                        //    ＋ 2026-10-10「攻城战城池稳居正中心」]
                        //    三条硬约束，按优先级：
                        //      ① 九口必须全在图内（菱形世界，斜向最紧）；
                        //      ② 攻方营地不得压进城池的菱形地面（否则营帐插在城墙上）；
                        //      ③ 在满足①②的前提下，尽量保持野战同款的 700px 攻城距（城半径＋700）。
                        //    ⇒ 由于城池原生尺寸很大（小城 2408×2073），「八向等距」与①②在这张 120×120 图上
                        //      不可兼得（八向等距上限 1335px，而东西向要 1524px 才不压城）——
                        //      按 DE 场景的做法让**距离随来向变**（攻方贴着自己那侧的图边列阵），
                        //      所以这里改成**按方向取安全半径**，而不是八向取同一个最小值。
                        const ux = attSX - this.worldCX, uy = attSY - this.worldCY, ul = Math.hypot(ux, uy) || 1;
                        const nx = ux / ul, ny = uy / ul;
                        const rx = this.deCity.width / 2, ry = this.deCity.height / 2;
                        const cityR = Math.hypot(rx, ry);
                        const safe = this.spawnRingSafeRadius(nx, ny);              // ①该方向能退多远
                        const cityEdge = 1 / (Math.abs(nx) / rx + Math.abs(ny) / ry); // 城菱形在该方向的边界
                        const need = cityEdge + 320;                                // ②营地纵深+余量
                        // 🔴 [2026-10-13 主人令「攻方营地离城寨太近了。请远一点」]
                        //    城寨尺寸紧凑，原 cityR+700 导致攻方营帐离栅栏过近；城寨攻城距提升至 cityR+1300（保底 2100px），大幅拉开扎营纵深
                        let siegeBaseDist = Math.max(cityR + 1300, 2500);   // 🔴 [2026-10-28 主人令统一双方距离] 保底提升至 2500px 对齐野战（距中心 2500px）
                        // 🔴 [2026-10-14 主人令「第一波直接在城外列阵出生」] 守方第一波在城外列阵（见 defOutsideBase），攻方得再退，
                        //    让两军最前沿之间留出约 SIEGE_FIELD_GAP 的空地（实测不退时只剩 65~106px，一开场就贴脸）。
                        //    守方前沿＝城外框外缘＋墙隙＋排距＋口后纵深＋前排与主将队（2 排距）；攻方前沿在基座前 2 排距（主将队）。
                        const boxEdge = Math.max(Math.abs(nx) * rx, Math.abs(ny) * ry);
                        siegeBaseDist = Math.max(siegeBaseDist, boxEdge + DEF_WALL_GAP + depth + 180 + 2 * depth + SIEGE_FIELD_GAP + 2 * depth);
                        let dist = Math.min(siegeBaseDist, safe);                     // ③先取攻城距
                        if (dist < need) dist = Math.min(need, safe);               // ②不够就退到不压城（但仍不越图）
                        attSX = this.worldCX + nx * dist;
                        attSY = this.worldCY + ny * dist;
                    }
                    const defSX = this.worldCX + (plan.defender.x - 60) * TAC_TILE_W;
                    const defSY = this.worldCY + (plan.defender.y - 60) * TAC_TILE_H;
                    this.spawnBases = [{ x: attSX, y: attSY }, { x: defSX, y: defSY }];
                    const fwdDx = defSX - attSX, fwdDy = defSY - attSY;
                    const fwdLen = Math.hypot(fwdDx, fwdDy) || 1;
                    const uFwd0 = { x: fwdDx / fwdLen, y: fwdDy / fwdLen };
                    const uSide0 = { x: -uFwd0.y, y: uFwd0.x };
                    const uFwd1 = { x: -uFwd0.x, y: -uFwd0.y };
                    const uSide1 = { x: -uSide0.x, y: -uSide0.y };
                    this.advanceVec = [uFwd0, uFwd1];
                    this.sideVec = [uSide0, uSide1];
                    // 🔴 [2026-10-22] 小队模式：几十人的小仗不必隔着整张图对冲，双方各站中点两侧 450px；
                    //    小队攻城战（故事块「攻破哈桑卢」）守方在城心，攻方从来向离城 700px 处出发
                    if (this.skirmish && this.deCity) {
                        const SKIRMISH_SIEGE_GAP = 700;
                        this.spawnBases = [
                            { x: this.worldCX - uFwd0.x * SKIRMISH_SIEGE_GAP, y: this.worldCY - uFwd0.y * SKIRMISH_SIEGE_GAP },
                            { x: this.worldCX, y: this.worldCY },
                        ];
                    } else if (this.skirmish) {
                        const mx = (attSX + defSX) / 2, my = (attSY + defSY) / 2;
                        const SKIRMISH_HALF_GAP = 450;
                        this.spawnBases = [
                            { x: mx - uFwd0.x * SKIRMISH_HALF_GAP, y: my - uFwd0.y * SKIRMISH_HALF_GAP },
                            { x: mx + uFwd0.x * SKIRMISH_HALF_GAP, y: my + uFwd0.y * SKIRMISH_HALF_GAP },
                        ];
                    }
                    // 🔴 [2026-10-27 主人令] 立绘左右跟着两军在画面上的站位走：攻方基座在守方左边 ⇒ 攻方立绘在左，否则在右；
                    //    几乎正上下对阵（左右差 <1px）时没有左右可言，沿用旧规则（跟随军团所在方在左）。
                    const sideDx = this.spawnBases[1].x - this.spawnBases[0].x;
                    (window as any).game?.combatUI?.syncScene13WarStart?.(init, Math.abs(sideDx) < 1 ? undefined : sideDx > 0);
                    // 🔴 [2026-10-10 主人「现在是中间放城池，明白了吗」]
                    //    攻城战城池稳居正中心（世界中心 worldCX/CY），镜头默认居中对齐城池；野战才居中于两军中点
                    if (this.deCity || this.battleType === 'siege') {
                        this.tacticalPanX = 0;
                        this.tacticalPanY = 0;
                    } else {
                        const midSpawnX = (attSX + defSX) / 2;
                        const midSpawnY = (attSY + defSY) / 2;
                        this.tacticalPanX = (this.worldCX - midSpawnX) * this.tacticalZoom;
                        this.tacticalPanY = (this.worldCY - midSpawnY) * this.tacticalZoom;
                        this.clampTacticalPan();
                    }
                }
            }

            for (const side of sides) {
                if (this.skirmish) {
                    this.spawnSkirmishSide(side.f);
                    continue;
                }
                const lanes = this.slotsOf(side.region, side.factionId, side.generalId, side.hasElite, side.f);
                const n = lanes.length;
                const mode = this.formationModeOf(side.region, side.factionId, side.generalId, side.f);
                // 🔴 前中后固定（主人 2026-08-15 定）：不再随机换序，出兵口顺序 = 编制槽位展开序
                //    （鱼鳞 步骑弓 / 三角 近战+远程+近战 / 雁行 远程+近战+远程）。
                const lanes2 = lanes;
                // 兵力按总量平分到各口（1 精灵 = 本场 troopsPerSprite 兵；口少的一边每口出得快）
                const poolPer = Math.max(1, Math.round(side.troops / this.troopsPerSprite / n));
                // 一波上场：取整丢掉的余数逐口补 1，总数对上史实折算（坎尼迦太基 5 万 ÷ 86 ＝ 581）
                const extraLanes = init.oneWave ? Math.max(0, Math.round(side.troops / this.troopsPerSprite) - poolPer * n) : 0;
                // 每一排里最宽那一队的横宽（px）：列数 × 本兵种列距 + 体宽；队距按它拉开（见下 colSpacing）
                const LANE_GAP = 120;
                /** 主将队与同排邻队之间至少留出的空隙（px）：普通队之间是 LANE_GAP，主将队左右各占一半，取一半即可看起来一样空 */
                const CMD_GAP = LANE_GAP / 2;
                const cellOf = (idx: number) => idx >= 9
                    ? COMMANDER_CELL[mode]
                    : DE_FORMATION_LAYOUT
                        ? (this.deFormationCells(lanes2, mode)[idx] ?? LAYOUT[mode][idx])
                        : LAYOUT[mode][idx];
                /** 一队列阵时的横宽（px）：(列数-1) × 本兵种列距 + 两侧半径 */
                const laneWidthOf = (key: string) => (this.filesOfSide(key, side.f) - 1) * marchSpacingOf(key) + 2 * this.radiusOf(key);
                const rowWidth = new Map<number, number>();
                lanes2.forEach((lane, idx) => {
                    const w = laneWidthOf(lane.key);
                    const r = cellOf(idx).row;
                    rowWidth.set(r, Math.max(rowWidth.get(r) ?? 0, w));
                });
                // 🔴 [2026-10-27 主人报「双方各十队，主将队总是和其他队重叠，请拉开每队之间的间距」]
                //    根因：主将队（第 10 口）按 COMMANDER_CELL 插在**同一排两队正中间**（col 是半数，如三角 2+3+4 的
                //    col 0.5），而队距 colSpacing 是按「中心距」给普通队的 ⇒ 主将队到左右邻队的中心距只有**半个队距**
                //    （356÷2=178px），两边各占约 118px 横宽，必然压上去 58px。
                //    这里给主将队所在那一排单独定队距：要求 中心距(=|Δcol|×队距) ≥ 两边各半宽 + CMD_GAP，
                //    即 队距 ≥ (主将队宽 + 邻队宽)/2 ÷ |Δcol| + CMD_GAP÷|Δcol|。同排的普通队跟着一起拉开，仍以主将队居中。
                const rowSpacing = new Map<number, number>();
                for (const [row, w] of rowWidth) rowSpacing.set(row, Math.max(COL_SPACING, w + LANE_GAP));
                const cmdLane = lanes2[9];
                if (cmdLane) {
                    const cmdCell = COMMANDER_CELL[mode];
                    const cmdW = laneWidthOf(cmdLane.key);
                    lanes2.forEach((lane, idx) => {
                        if (idx >= 9) return;
                        const cell = cellOf(idx);
                        if (cell.row !== cmdCell.row) return;
                        const dCol = Math.abs(cell.col - cmdCell.col);
                        if (dCol <= 0) return;   // 同列（方阵主将队独占一排）：纵向另有排距，不用横向拉
                        const need = ((cmdW + laneWidthOf(lane.key)) / 2 + CMD_GAP) / dCol;
                        rowSpacing.set(cell.row, Math.max(rowSpacing.get(cell.row) ?? COL_SPACING, need));
                    });
                }
                // 🔴 [2026-11-06 主人令「要一样，都用一个数，用大的」] 三排等距排距（见 rowPitchOf）
                const pitch = rowPitchOf(side.f);
                const forwardOfRow = (row: number): number => (1 - row) * pitch;
                lanes2.forEach((lane, idx) => {
                    const key = lane.key;
                    this.ensureType(key, side.f);
                    if (this.statsFor(key, side.f).rng > 65) this.ensureProj(PROJ_TYPE[key] ?? 'PROJ_ARROW');
                    if (FIRE_LANCER_TYPES.has(key)) this.ensureProj('PROJ_SHOT');   // 火矛手充能喷火用
                    let x: number, y: number;
                    let outFwd: number | undefined, outSide: number | undefined;
                    // 阵位：DE 自动排布（开关见 DE_FORMATION_LAYOUT）｜关掉即回到七种经典阵型的 LAYOUT 表
                    const cell = cellOf(idx);
                    {
                        const base = this.spawnBases[side.f];
                        const uFwd = this.advanceVec[side.f];
                        const uSide = this.sideVec[side.f];
                        const forwardOffset = forwardOfRow(cell.row);
                        // 🔴 [2026-10-11 主人「攻击方的10个出兵点，都拥挤在一起」]
                        //    相邻方队横向间隔由局促的 110px 彻底拉开至 210~240px，方阵左右舒展不重叠
                        // 🔴 [2026-10-20 主人令「每队50人，正好5*10，怎么阵型不对呢？」→ 选方案一]
                        //    原固定 300px，而一队 10 列横宽约 240px（战车 9 列约 400px）⇒ 同排相邻两队只空 60px、甚至压住，
                        //    看着连成一整条长线。改为：同排最宽那队的实际横宽 + LANE_GAP 空隙（不小于原 300）。
                        // 该排队距：普通队按「最宽队横宽 + LANE_GAP」，主将队那排另按上面的主将间隙要求拉宽（见 rowSpacing）
                        const colSpacing = rowSpacing.get(cell.row)
                            ?? Math.max(COL_SPACING, (rowWidth.get(cell.row) ?? 0) + LANE_GAP);
                        let sideOffset = (cell.col - (cell.cols - 1) / 2) * colSpacing;
                        x = base.x + uFwd.x * forwardOffset + uSide.x * sideOffset;
                        y = base.y + uFwd.y * forwardOffset + uSide.y * sideOffset;
                        // 攻城战守方：九口落在战略地图同款城池的九栋建筑上（主将队在城心）
                        if (this.deCity && side.f === 1) {
                            outFwd = forwardOffset; outSide = sideOffset;
                            const slots = this.deCity.slots;
                            // 🔴 [2026-10-11 AA #3/#5 属实] 守方出兵口原为 `slots[idx % slots.length]`：
                            //    险要只有 5~6 个槽（中心城堡+四角箭塔）、矩形/梯形城寨只有 8 个 ⇒
                            //    **第 9/10 队会完全叠回第 1/2 队那栋建筑上**。这里给「重复轮次」加沿横排的错位，杜绝完全重合。
                            const _k = slots.length > 0 ? idx % slots.length : 0;
                            const _rep = slots.length > 0 ? Math.floor(idx / slots.length) : 0;
                            const _base = idx < 9 && slots.length > 0 ? slots[_k] : { x: 0, y: 0 };
                            const _n = _rep * 34;
                            const sl = { x: _base.x + _n, y: _base.y + _n * 0.5 };
                            x = this.deCityCenter.x + sl.x;
                            y = this.deCityCenter.y + sl.y;
                        }
                        // 🔴 [2026-10-11 主人令] 陆战口径：水/树林/建筑一律可通行 ⇒ 阵位不再避水（原「落水则向本阵锚点退」已删）
                    }
                    this.spawns.push({
                        f: side.f, key, x, y,
                        // 人口折算：象/车 2、炮 3 → 精灵数按比例减少，单个精灵代表的兵额同比增加，总兵力守恒
                        pool: Math.max(1, Math.round((poolPer + (idx < extraLanes ? 1 : 0)) / popCostOf(key))),
                        pop: popCostOf(key),
                        spawned: 0,
                        slotN: 0,
                        lane: this.spawns.length,
                        row: cell.row,
                        commander: idx >= 9,
                        outFwd, outSide,
                    });
                });
            }
            // [2026-09-05 玩家] 玩家在军中 → 布置玩家 + 自带精锐编队 + 受控编队（在 initPool 之前，精锐兵力计入本方总量）
            this.setupPlayerUnits(init);

            // 🔴 [2026-09-23 主人定] 双方都必须是 10 支分队（编制 9 口 + 主将队 1 口）——运行期把关。
            //    ⚠️ 攻城武器在下面才追加，它不是「军队」不计入这条（见该段注释），所以校验放在这里。
            const laneCount: [number, number] = [
                this.spawns.filter((s) => s.f === 0).length,
                this.spawns.filter((s) => s.f === 1).length,
            ];
            this.diagPush('laneCount', { attacker: laneCount[0], defender: laneCount[1] });
            // 🔴 [2026-10-20 主人令「没有武将的战术模式中，没有主将队，只保留9对编制」] 无将的一方 9 口也合法
            const laneOk = (n: number) => n === SIDE_LANES || n === SIDE_LANES - 1;
            // 小队模式不排军团编制，10 队铁律不适用
            if (!this.skirmish && (!laneOk(laneCount[0]) || !laneOk(laneCount[1]))) {
                console.warn(
                    `⚠️ [Scene13War] 编队数铁律被破坏：攻方 ${laneCount[0]} 口 / 守方 ${laneCount[1]} 口，`
                    + `应为 ${SIDE_LANES} 口（编制 9 + 主将队 1），无将的一方 ${SIDE_LANES - 1} 口。`,
                );
            }

            // 开局总兵力存档（精灵），供 getInitialTroops 回写战斗面板演出进度用
            this.deadPop = [0, 0];
            this.corpseAcc = [0, 0];
            this.riverCorpseCount = 0;
            this.initPool = [0, 1].map(f =>
                Math.max(1, this.spawns.reduce((n, s) => n + (s.f === f ? s.pool * s.pop : 0), 0)),
            ) as [number, number];
            // 一波上场：每口出兵额度放宽到装得下本口全部兵源（多人口兵种、口数不足 10 时也不留到第二批）
            if (init.oneWave && !this.skirmish) {
                const need = this.spawns.reduce((m, s) => Math.max(m, s.pool * Math.max(1, s.pop)), 0);
                this.sideCap = Math.max(SIDE_CAP, need * SIDE_LANES);
            }

            // 🔴 [2026-08-22 主人定] 攻城战：按守方城级给攻方配备攻城武器（正常参战兵种，前置到攻方前排）
            // 🔴 [2026-09-03 主人定] 城寨(stockade)攻击方不带攻城武器——和野战一样直接开战
            // 🔴 [2026-09-19 主人定] 漠北蒙古风格(MOBEI_MONGOL)攻击方不带攻城武器——和城寨野战一样
            // 🔴 [2026-10-11 主人令「**现在所有攻城战都要有攻城武器**」] 旧的「城寨不带 / 漠北蒙古不带」两条排除**已废**：
            //    只要 battleType === 'siege'（含城寨、含漠北蒙古）一律配攻城武器。
            if (this.battleType === 'siege') {
                this.spawnSiegeWeapons(depth);
            }

            // 主将队（第 10 口，前排再往前）不是建筑位，不参与城墙前沿计算

            // 场景布景：撒云（云在最上层飘动装饰，位置不必避出兵口/地形）
            this.scatterClouds();
            // 战场气候判定（种子=真实数据）：地图主题 / 地面四张贴图 / 季节 / 水域类型，与画布大小无关
            const __e0 = performance.now();
            const envInput: Scene13ClimateInput = {
                lat: init.defenderCityLat ?? init.centerLat,
                lng: init.defenderCityLng ?? init.centerLng,
                waterProbeLat: init.defenderCityLat,
                waterProbeLng: init.defenderCityLng,
                seed: init.environmentSeed,
                attackerFactionId: init.attackerFactionId,
                defenderFactionId: init.defenderFactionId,
                attackerGeneralId: init.attackerGeneralId,
                defenderGeneralId: init.defenderGeneralId,
                isSiege: init.battleType === 'siege',
                buildingStyle: this.defenderCityRecord()?.buildingStyle,
                // 🔴 [2026-08-24 主人定]「水军的攻城战，做用左边是海的图」。
                //    强制出海，不靠 probeWater 探测碰运气——水军打的城本来就在海边，
                //    探测失灵就变成内陆战场，那这仗就白是水军了。
                //    （水军**野战**不进 13，留在战略地图，见 navalBattleAllowedInScene13。）
                forceWaterKind: (init.isNaval && init.battleType === 'siege') ? 'sea' : undefined,
                calendarSeason: init.calendarSeason,
            };
            this.environmentPlan = resolveEnvironmentClimate(envInput);
            const __envMs = performance.now() - __e0;
            this.sceneSeason = this.environmentPlan.season;
            this.forcedWeatherKind = init.weatherKind ?? null;
            this.forceClearWeather = init.forceClearWeather === true && !this.forcedWeatherKind;
            syncTacticalWeatherAt(this.getTacticalWeatherContext());
            // [2026-09-03 主人定] 时段色调：按环境种子确定性抽时段，叠季节/群系/纬度偏色，每场看起来都不一样
            {
                const grade = resolveTimeOfDay({
                    seed: this.environmentPlan.seed,
                    calendarSeason: init.calendarSeason ?? (window as any).game?.timeSystem?.getSeason?.() ?? 0,
                    biome: this.environmentPlan.biome ?? null,
                    lat: init.centerLat ?? null,
                    isSiege: init.battleType === 'siege',
                    isNaval: !!init.isNaval,
                    weatherKind: this.forcedWeatherKind,
                    // 🔴 [2026-10-05 主人令「佩利昂的战术，只有在剧本中才套用夜晚滤镜，乱斗和夜晚滤镜没有关系」]
                    //    夜晚滤镜（2026-10-03「21 场中有夜战」）只属于**按史实演的那一仗**：历史模式（centenarian）
                    //    与史实战（编年史 / 经典战，init.classicBattle）才开；乱斗与随机对战一律不开（照旧 DE 原色）。
                    //    ⚠️ 原写 `isScriptPeriod() && isNightBattle(init)`：剧本模式 11-12 删除后 isScriptPeriod() 恒 false，
                    //       21 场史实夜战一场都没黑过（2026-11-19 修）。
                    //    `isNightBattle(init)` 只认守方据点 id（佩利昂=city_peiliang），它不知道现在是不是史实战，
                    //    所以这道闸必须加在这里，不能写在 Scene13TimeOfDay 里（那边没有模式概念）。
                    forceNight: (init.isNightBattle === true || isNightBattle(init)) && (init.classicBattle === true || getGameMode() === 'centenarian'),
                });
                this.timeOfDay.begin(grade, performance.now());
                this.diagPush('timeOfDay', { phase: grade.phase, multiply: grade.multiply, drift: !!grade.driftTo });
            }
            const __d0 = performance.now();
            this.initDecor();
            this.diagPush('startTimings', { env: +__envMs.toFixed(1), terrainDecor: +(performance.now() - __d0).toFixed(1) });
            // 🔴 [2026-11-11 统一生成逻辑] 在 initDecor 城墙建成后当场排好首波方阵（含乱入者/维序者并做完城外贴墙校正），
            //    确保守方城外阵基准点一致、开局第 0 帧 heroMan/keeperMan 就绪，镜头直接对准乱入者真实阵中坐标。
            this.spawnTick(0);
            if (!this.skirmish && this.heroMan) {
                this.camTier = -1;
                this.camWatchMan = null;
                this.userInteractingTimer = 0;
                this.tacticalPanX = (this.worldCX - this.heroMan.x) * this.tacticalZoom;
                this.tacticalPanY = (this.worldCY - this.heroMan.y) * this.tacticalZoom;
                this.clampTacticalPan();
            }
            requestGroundLayerGL.call(this, init.battleYear, init.battleEventId, init.calendarSeason);

            // 🔴 [2026-10-02 主人定] 战役战斗过程播报（进入战术模式后，等行军播报结束完毕才能播放；只描述战斗过程、不说结果）
            // 🔴 [2026-11-20 主人令] 仗打完了也要念完战术播报，才准退出战术模式——判负／残局不得掐断。
            if (init.battleBriefing) {
                const briefingText = init.battleBriefing;
                const introSeq = ++this.tacticalIntroSeq;
                this.battleBriefingSpeaking = true;
                const stillThisBattle = () => introSeq === this.tacticalIntroSeq;
                const triggerBattleBriefing = () => {
                    if (!stillThisBattle()) {
                        this.battleBriefingSpeaking = false;
                        return;
                    }
                    console.log('[Scene13WarLayer] ⚔️ 播放战役战斗播报:', briefingText.slice(0, 30) + '...');
                    // 🔴 [2026-11-11] 经典战战术播报可分几段（空行分段）：一段一屏，念完一段接下一段
                    const briefingParas = briefingText.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
                    let paraIdx = 0;
                    const speakNextPara = () => {
                        if (!stillThisBattle() || paraIdx >= briefingParas.length) {
                            this.battleBriefingSpeaking = false;
                            return;
                        }
                        speechAnnouncer.announceBriefing(briefingParas[paraIdx++], (skipped) => {
                            if (skipped) paraIdx = briefingParas.length;
                            speakNextPara();
                        }, undefined, undefined, 'tactical');
                    };
                    speakNextPara();
                };

                if (speechAnnouncer.isSTierBusy()) {
                    console.log('[Scene13WarLayer] 🎙️ 行军播报正在进行，等待结束后播放战役播报...');
                    if (this.battleBriefingTimer) clearInterval(this.battleBriefingTimer);
                    this.battleBriefingTimer = setInterval(() => {
                        if (!stillThisBattle()) {
                            clearInterval(this.battleBriefingTimer);
                            this.battleBriefingTimer = null;
                            this.battleBriefingSpeaking = false;
                            return;
                        }
                        if (!speechAnnouncer.isSTierBusy()) {
                            clearInterval(this.battleBriefingTimer);
                            this.battleBriefingTimer = null;
                            triggerBattleBriefing();
                        }
                    }, 100);
                } else {
                    triggerBattleBriefing();
                }
            }
        } catch (e) {
            // 🔴 初始化失败 → 立即停演并解冻（不让 active=true + spawns 残缺 → 战斗永不结束、
            //    跟随军团永远不动）。走 forceResultByRatio 判负通道：它调 onDecision →
            //    Hooks 的 forceScene13Result → 解冻 + 引擎结算，战斗正常收尾。
            console.error('[Scene13WarLayer] start 初始化失败（已停演并判负解冻）:', e);
            this.active = false;
            this.forceResultByRatio(1);
        }
    }

    /** 获取当前战术战场的地域与季节天气上下文（供战略↔战术天气同步使用） */
    public getTacticalWeatherContext(): TacticalWeatherContext {
        const rec = this.defenderCityRecord();
        const lat = rec?.lat ?? (rec as any)?.latitude ?? this.centerLat ?? 30;
        const lng = rec?.lng ?? (rec as any)?.longitude ?? this.centerLng ?? 110;
        const elevM = this.environmentPlan?.elevationM ?? null;
        const grass = this.environmentPlan?.groundTiles?.grass ?? this.environmentPlan?.baseTerrain ?? '';
        const isSnowGround =
            grass === 'sno' ||
            grass === 'sn2' ||
            grass === 'snf' ||
            grass === 'snd' ||
            grass === 'ic3' ||
            grass === 'ice';
        // 水军野战留在战略地图，进入 Scene13 的均为陆战或海岸据点攻城战，一律按陆地据点真实气候带判定天气
        return {
            lat,
            lng,
            elevM,
            isSea: false,
            isSnowGround,
            forceKind: this.forcedWeatherKind,
            forceClear: this.forceClearWeather,
        };
    }

    /**
     * 🔴 [2026-08-23 主人定] 攻城战攻方前排攻城武器：数量小城 4 个 / 中城·险要·大城 6 个，
     * 优先冲车 ×4，其余按攻方文化区对应 AoE2 文明科技树门控（SIEGE_TECH_BY_CULTURE）"有啥上啥"。
     * 全部武器"没有高级就用低级"降级：
     *   冲车 siege_ram→capped_ram→battering_ram，全无冲车线（印度斯坦系）→ 换装甲攻城战象 ×4；
     *   投石车 siege_onager→onager→mangonel（中国/女真/高丽 = 火箭车线）；
     *   弩炮 heavy_scorpion→scorpion；有战象的文化区（波斯/高棉/越南）→ 战象替代弩炮槽；
     *   全无投石车 → 2 弩炮、全无弩炮 → 2 投石车。
     * 攻城武器是**正常参战兵种**（移动/索敌/打墙），不是静态摆件。
     */
    /**
     * 建筑风格集：**势力专属 → 文化区** 两层。
     * 风格集是整套的（兵营/房屋/塔/墙/门一起换），所以势力级映射只给
     * 「本该用另一套风格集」的势力（安第斯/波斯/东欧/南亚），见 FACTION_BUILDING_STYLE。
     */
    buildingStyleFor(side: 0 | 1): string {
        const fid = this.sideFaction[side];
        const culture = this.sideCulture[side] as RegionType;
        // 🔴 [2026-09-11 主人「和游戏同步」] 守方 = 本场被攻据点：走**与战略地图同一个**解析
        //   （据点显式 buildingStyle → 区域表；草原/蒙古强制毡帐 YURT 也在其中）。
        //   修的是两件事：① 编辑器里改据点建筑风格，战场不跟着变；② 战场自己的
        //   REGION_BUILDING_STYLE 缺 BASHU/SEAS 两区，实测 77 座据点在战场被画成西欧 WEST。
        if (side === 1 && this.defenderMapStyle) return this.defenderMapStyle;
        const byFaction = fid ? FACTION_BUILDING_STYLE[fid] : undefined;
        if (byFaction) return byFaction;
        return REGION_BUILDING_STYLE[culture] ?? REGION_TO_DE_STYLE[culture] ?? 'WEST';
    }

    /**
     * 守方是否为漠北蒙古风格（MOBEI_MONGOL / YURT 毡帐营地）。
     * 🔴 [2026-09-19 主人定] 漠北蒙古风格的战术模式应该和城寨野战一样：直接开战，没有攻城武器，没有坍塌。
     */
    /**
     * 守城据点数据：优先取游戏正在用的据点（剧本期按史实换过建筑风格的城，这里是换过的风格），取不到才退回原始数据表。
     * 读守城建筑风格一律走这里，战术模式才与战略地图画的同一套（2026-10-05 主人令「请修复」）。
     */
    defenderCityRecord(): any {
        const id = this.defenderCityId;
        if (!id) return null;
        const rt: any = (window as any).game?.cityManager?.getCity?.(id);
        if (rt) return { ...rt, lat: rt.latitude, lng: rt.longitude };
        return (CITIES_V2 as any[]).find((x) => x.id === id) ?? null;
    }

    isMobeiMongolDefender(): boolean {
        if (this.battleType !== 'siege') return false;
        if (this.defenderMapStyle === 'YURT') return true;
        if (this.buildingStyleFor(1) === 'YURT') return true;
        const c: any = this.defenderCityRecord();
        return c?.buildingStyle === 'MOBEI_MONGOL' || c?.buildingStyle === 'YURT';
    }

    /**
     * 守方城堡素材：**势力专属 → 文化区 → 风格集默认** 三层。
     *
     * 🔴 [2026-08-26] 只有这样才用得上 DE 那 56 个文明专属城堡 —— 它们在
     *    public/SUCAI_BUILDING/ 里**只有 CASTLE_AGE3**，没有配套的兵营/房屋，
     *    所以不能当风格集用，只能单独查。其余建筑照旧走 style。
     */
    castleAssetFor(style: string, cityId?: string | null): string {
        // 🔴 [2026-10-03 主人令「请把所有的中城和大城的都设计为城堡居中」] 可选传守城 id：
        //    传了就与战略地图**同源**（`resolveCastleAsset` 里 59 代表名城名册优先）。
        //    既有险要调用不传 cityId，行为一字不变。
        // 🔴 [2026-10-14 主人令「和其他一切无关」] 守城城堡＝守方据点建筑风格（66 选 1）那一种的城堡
        return resolveCastleAsset(style, this.sideFaction[1], this.sideCulture[1], cityId ?? null, this.defenderCityRecord()?.buildingStyle ?? null);
    }

    /**
     * 这一侧在用的**军团名**：势力自己的军团（FACTION_COMPOSITIONS）→ 文化区默认军团（指针）。
     *
     * 🔴 [2026-09-14 主人令「一级的没有时代，就看二级和三级军团吧，二级军团和三级军团都有时代」]
     *   攻城武器按**军团自己名里的时代**发，不再只按地区指针 —— 一个 region 上挂着不同时代的
     *   军团（如 KHMER 既有封建时代高棉军团、又有城堡时代高棉军团），只按指针发就会张冠李戴。
     *   口径与 CombatUI 的战斗面板军团名完全同源（同一句 FACTION_COMPOSITIONS ?? getCultureLegionName）。
     */
    private sideLegionName(side: 0 | 1): string {
        // 🔴 [2026-10-21 主人令「军团只看武将，删除一切无关逻辑」] 攻守一律按这一方的武将取军团
        //    守城无在场武将（只剩普通守军）→ 当时年份 × 据点建筑风格（2026-10-21 主人令）
        const fid = this.sideFaction[side];
        const name = side === 1 && this.battleType === 'siege'
            ? resolveCityLegionName(fid, this.sideGeneralId[side], this.garrisonLegionCtx())
            : resolveGeneralLegionName(fid, this.sideGeneralId[side]);
        return name || getCultureLegionName(this.sideCulture[side] as RegionType) || '';
    }

    /** 守城军团的取数上下文：守方据点 + 当前战术年份 */
    private garrisonLegionCtx(): { cityId: string | null; buildingStyle: string | null; year: number | null } {
        return {
            cityId: this.defenderCityId ?? null,
            buildingStyle: this.defenderCityRecord()?.buildingStyle ?? null,
            year: this.techYearGetter?.() ?? this.techYear ?? null,
        };
    }

    /**
     * 攻城战前 30 秒的攻城武器：按【军团时代 + 文化】发，逻辑在 src/data/SiegeWeaponsByCulture.ts。
     * 🔴 [2026-09-09 主人定] 时代闸：古典军团只用古典器械，封建可用古典+封建，
     *    城堡再加城堡冷兵器与城堡时代热兵器，帝国全部冷热皆可。
     */
    /**
     * 🔴 [2026-10-22 主人令] 小队模式布阵：每支小队一个出兵口，沿本方横向一字排开、彼此拉开，
     * 都在第一排（row 0），没有主将队；1 个精灵＝1 个人，人数就是 pool。
     */
    private spawnSkirmishSide(f: 0 | 1): void {
        const groups = (f === 0 ? this.skirmish?.attacker : this.skirmish?.defender) ?? [];
        const base = this.spawnBases[f];
        const uSide = this.sideVec[f];
        const SQUAD_GAP = 220;
        groups.forEach((g, idx) => {
            const key = g.key;
            this.ensureType(key, f);
            if (this.statsFor(key, f).rng > 65) this.ensureProj(PROJ_TYPE[key] ?? 'PROJ_ARROW');
            if (FIRE_LANCER_TYPES.has(key)) this.ensureProj('PROJ_SHOT');
            const sideOffset = (idx - (groups.length - 1) / 2) * SQUAD_GAP;
            this.spawns.push({
                f, key,
                x: base.x + uSide.x * sideOffset,
                y: base.y + uSide.y * sideOffset,
                pool: Math.max(1, Math.round(g.count)),
                pop: 1,
                spawned: 0,
                slotN: 0,
                lane: this.spawns.length,
                row: 0,
                commander: false,
            });
        });
    }

    private spawnSiegeWeapons(depth: number): void {
        const culture = this.sideCulture[0] as RegionType;
        // 🔴 [2026-10-13 主人令「请按符合历史修复」] 原注释写「美洲原住民不发攻城器械」——
        //    那条**从未生效过**（`getSiegeWeaponsForCulture` 对美洲档一直返回 9 件，下面的 `!nine.length` 是死代码），
        //    而且与主人 2026-10-11 令「现在所有攻城战都要有攻城武器」冲突。**现按实情改写并落地**：
        //    ① 美洲（安第斯/中美）照发攻城武器，但**限非火药**（阿兹特克/玛雅/印加在 DE 里都无火药线）；
        //       这条已落在 `SiegeWeaponsByCulture.ts` 的两个 `_imperial` 档数据里（火炮/风琴炮/掷弹兵一律不出现）。
        //    ② 这里只兜底：万一以后有人给美洲档塞进火药件，就地滤掉；滤空则退回「城墙 30 秒随机坍塌」。
        const AMERICAS = new Set(['ANDE', 'AMERICA', 'MAYANS', 'INCA', 'MUISCA', 'MAPUCHE', 'TUPI', 'CHIMU',
            'TARASCAN', 'TAIRONA', 'TEHUELCHE', 'IROQUOIS', 'SOUTHAM_IMPERIAL', 'NORTHAM_IMPERIAL', 'MESO']);
        const GUNPOWDER_SIEGE = new Set(['bombard_cannon', 'organ_gun', 'elite_organ_gun', 'grenadier', 'houfnice']);
        const nine = AMERICAS.has(String(culture))
            ? getSiegeWeaponsForCulture(culture, this.sideLegionName(0), this.attackerGeneralId).filter((k) => !GUNPOWDER_SIEGE.has(k))
            : getSiegeWeaponsForCulture(culture, this.sideLegionName(0), this.attackerGeneralId);
        if (!nine.length) return;

        const fadeDur = this.deployT > 0 ? DEPLOY_FADE : FADE_IN;
        // 🔴 [2026-10-15 主人令「攻方的攻城武器出现的位置分别为9个出兵口，正好一个出兵口一个」]
        const atkPorts = this.spawns.filter((s) => s.f === 0 && !s.commander);
        const siegeCount = nine.length;
        for (let idx = 0; idx < siegeCount; idx++) {
            const key = nine[idx];
            this.ensureType(key, 0);
            const hp = this.statsFor(key, 0).hp;
            const port = atkPorts[idx % Math.max(1, atkPorts.length)];
            const [x, y] = port
                ? this.fieldBound(port.x, port.y)
                : this.fieldBound(this.spawnBases[0].x, this.spawnBases[0].y);
            const tgt = this.deCity ? this.deCityCenter : this.spawnBases[1];
            const tgtX = tgt.x, tgtY = tgt.y;
            this.men.push(shapeMan({
                f: 0, key, jx: 0, jy: 0,
                zid: this.manSeq++,
                x, y,
                tx: tgtX, ty: tgtY,
                hp,
                dir: this.dir8(tgtX - x, tgtY - y),
                ph: Math.random() * 8, st: 0, foe: null, next: Math.random() * 0.2,
                fightT: 0, aimT: 0, lock: 0, atkSt: 0, atkFlip: false,
                prevX: x, prevY: y, anchorX: x, anchorY: y, netT: 0, stuckT: 0, sepX: 0, sepY: 0, y0: y,
                flag: false, fo: Math.random() * 600,
                march: false, port: null, dep: 0, slotY: 0, pop: popCostOf(key),
                siegeW: true, lane: -1,
                claims: 0, claimsNext: 0, atkers: 0, atkNext: 0, fadeT: fadeDur, fadeMax: fadeDur,
            }));
        }
    }

    /**
     * [2026-08-19 主人需求] 退出按钮点击 → 按当前兵力比自动结算战果并退出。
     * 走 forceResultByRatio 同一条通道（onDecision → forceScene13Result → 解冻 + 引擎结算），
     * 与演出自然判负完全同链路，只是赢家按当前兵力比估算（与素材超时防死锁同口径）。
     */
    public requestExitWithResult(): void {
        if (!this.active || this.over) return;
        // 点击即隐藏（防重复点击；forceResultByRatio 里 over=true 后按钮本就不该再可点）
        if (this.exitBtn) this.exitBtn.style.display = 'none';
        this.forceResultByRatio(0.85);
    }

    /**
     * [2026-08-11 防死锁] 素材卡死/演出异常时强制判负（绝不永冻引擎）。
     * 按当前兵力比判：守方（f=1）吃 homeDiscount（城防/主场）折扣。
     * 走 onDecision 正常通道（→ forceScene13Result → 解冻 + 结算），
     * 与演出自然判负完全同链路，只是赢家按兵力比估算。
     */
    private forceResultByRatio(homeDiscount: number): void {
        if (this.over || !this.onDecision) {
            // 没有回调（演出层没接）→ 至少把自己停掉，别留 canvas
            this.stop('防死锁（无回调）');
            return;
        }
        const alive = [0, 0];
        for (const s of this.spawns) alive[s.f] += Math.max(0, s.pool) * s.pop;
        // 小队模式：玩家本人也算一个兵（「一个人先追」时全靠他）
        for (const m of this.men) if (m.hp > 0 && !m.siegeW) alive[m.f] += (m.hero && this.skirmish) ? 1 : m.pop;
        const att = Math.max(1, alive[0]);
        const def = Math.max(1, alive[1] * homeDiscount);
        const attackerWins = att > def;
        this.over = true;
        // [2026-08-19 主人需求] 判负即隐藏退出按钮（防死锁/退出结算共用此通道）
        if (this.exitBtn) this.exitBtn.style.display = 'none';
        console.warn(`🏁 [Scene13War] 防死锁判负：攻 ${alive[0]} 守 ${alive[1]}（守方×${homeDiscount}）→ ${attackerWins ? '攻方胜' : '守方胜'}`);
        this.diagPush('forceByRatio', { alive, homeDiscount, winner: attackerWins ? 'attacker' : 'defender' });
        this.diagFlush('forceByRatio');
        this.onDecision(
            attackerWins ? 'attacker' : 'defender',
            { attacker: Math.round(alive[0] * this.troopsPerSprite), defender: Math.round(alive[1] * this.troopsPerSprite) },
        );
    }

    /**
     * 演出结束（战斗被外部终结）→ 清场。
     * @param keepFrame 战败停留用：true = 保留最后一帧画面（canvas 不隐藏、尸体烙图不丢），
     *   只停逻辑（men/spawns 清空）——13 画面冻结在战场残局，直到 linger 到期 exit 才真正清场。
     *   正常结束（胜方画面）默认 false 直接清空。
     */
    /**
     * 战斗结束 → 进入**残局待命**（主人 2026-08-12：「这 5 秒我的意思是全军待命动作、旗帜依然飘扬」）。
     *
     * 🔴 修前这里调的是 `stop(..., keepFrame=true)`：演出被整个停掉、数组清空，
     *    画布上只剩最后渲染的**那一张静止帧** —— 所以看着像卡死（主人实锤）。
     * 现在改成：`active=false`（战斗逻辑全停：不索敌、不掉血、不死人、不补兵，
     * 且 isActive() 返回 false，跟拍切换那套判据行为不变），但 `lingering=true`
     * 让 tick 继续跑 —— 士兵播待命帧、旗帜继续飘、云继续走、尸体继续渐隐。
     */
    public beginLinger(): void {
        if (!this.active) return;
        this.active = false;
        this.lingering = true;
        if (this.contactSfxOn) {
            this.contactSfxOn = false;
            audioManager.stopSceneLoop('land_contact');
        }
        // [2026-08-19 主人需求] 战斗已结束（残局待命）→ 退出按钮无意义，隐藏
        if (this.exitBtn) this.exitBtn.style.display = 'none';
    }

    /**
     * 攻击特效的逐帧推进（箭矢/刀光/火花/爆炸炮口焰）——**纯动画，不结算伤害**。
     *
     * 🔴 [2026-08-26 主人：「战斗结束后要 5 秒才结束，期间士兵是待命，
     *    攻击特效应该消失才对，可攻击特效都静止了」]
     *    原来只有 step() 推这四个数组，`lingerStep()`（残局待命那 5 秒）漏了 ——
     *    t 不增长 → 既播不完也被 filter 不掉 → **半空的箭和刀光原地冻住 5 秒**。
     *    抽成一个方法给两处共用：残局里它们继续飞完/淡出，1 秒内自然清空，
     *    观感就是「攻击特效随战斗结束消失」。
     *    ⚠️ 不能改成 linger 开始时直接清空数组：飞在半空的箭会凭空蒸发，比冻住还假。
     */
    private stepEffects(dt: number): void {
        for (const a of this.arrows) a.t += dt;
        // 🔴 连发延迟：t 走到 delay+dur 才移除（delay 内还没射出，不算飞行时间）。
        // 炮弹/手榴弹/投石落地瞬间 → DE 特效与音效。
        for (const a of this.arrows) {
            if (a.t >= (a.delay ?? 0) + a.dur) {
                const hx = a.x + a.dx * a.len;
                const hy = a.y + a.dy * a.len;
                if (a.proj === 'PROJ_GRENADE') {
                    this.explode('FX_PETARD', hx, hy);
                } else if (a.proj === 'PROJ_BALL' || a.proj === 'PROJ_BOMBARD_BALL') {
                    this.explode('FX_EXPLOSION', hx, hy);
                } else if (a.proj === 'PROJ_MANGONEL' || a.proj === 'PROJ_ROCK') {
                    this.siegeImpact(hx, hy);
                }
            }
        }
        this.arrows = this.arrows.filter(a => a.t < (a.delay ?? 0) + a.dur);
        for (const s of this.slashes) s.t += dt;
        this.slashes = this.slashes.filter(s => s.t < s.dur);
        for (const s of this.sparks) {
            s.t += dt;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
        }
        this.sparks = this.sparks.filter(s => s.t < s.dur);
        // DE 攻击特效（爆炸/炮口焰）：独立一次性生命周期，播完移除。
        for (const f of this.fxs) f.t += dt;
        this.fxs = this.fxs.filter(f => f.t < f.dur);
        // 六计释放爆发按真实时间收尾；残局也继续播完，不冻结在半空。
        const nowMs = performance.now();
        this.skillVfx = this.skillVfx.filter(v => nowMs - v.startMs < v.dur * 1000);
    }

    /** 残局待命的每帧推进：只推动画，不推战斗 */
    private lingerStep(dt: number): void {
        // 待命动作（8 帧循环，与战斗时同速）
        for (const m of this.men) m.ph += dt * 8 / 1.5;
        // 攻击特效继续播完（不推会原地冻住 5 秒，见 stepEffects 的说明）
        this.stepEffects(dt);
        // 尸体照常推进：死亡动画播完烙地面
        this.stepCorpses(dt);
        // 溃逃兵继续跑 + 渐隐
        for (const f of this.fleers) {
            f.t += dt;
            f.x += f.vx * dt;
            f.y += f.vy * dt;
            f.ph += dt * 8;
        }
        this.fleers = this.fleers.filter(f => f.t < FLEE_DUR);
        // 倒下的军旗继续淡出
        for (const ff of this.fallenFlags) ff.t += dt;
        this.fallenFlags = this.fallenFlags.filter(ff => ff.t < FLAG_FALL);
        // 云继续飘（旗帜的飘动用的是 performance.now()，本来就不受这里影响）
        if (this.clouds.length && this.canvas) {
            for (const c of this.clouds) {
                c.x += c.vx * dt;
                const w = (c.img?.naturalWidth ?? 600) * c.scale;
                if (c.x > this.worldCX + TAC_MAP_HALF_W + w) c.x = this.worldCX - TAC_MAP_HALF_W - w;
            }
        }
    }

    /**
     * [2026-08-17 诊断] 13 生命周期打点 → `scratch/scene13_probe_latest.json` + `scene13_probe_log.jsonl`。
     * 装它是因为主人报「刚开战卡一下、10 秒左右就退」，而我这边多次实测复现不出（素材 0.7s 就绪、
     * 演出跑满 2 分钟）。与其反复试，不如让现场数据自己落盘：一场 13 结束时自动 POST，
     * 事后读 jsonl 就能看出是「演出正常判负」「素材超时强判」还是「被外部提前停掉」。
     * 仅 DEV 生效；定位完连同 diag* 一起删。
     */
    private diagT0 = 0;
    /**
     * [性能探针 2026-08-18] 逐帧耗时采样（DEV，主人报「13 有点卡」）。
     * 只累加不排序，落盘时才算分位；开销 ≈ 两次 performance.now()/帧，可忽略。
     * 记 step（推演）与 render（绘制）分开，才能判断卡在算还是卡在画。
     */
    private perfStep: number[] = [];
    /** [2026-08-25] 水面渲染单独计时 + 水面 patch 数：验证「有水的局才卡」这条假设 */
    private perfRender: number[] = [];
    private perfFrames = 0;
    /**
     * [性能探针 2026-11-23] step 内部分阶段累计耗时（ms）。143 局实测 step 中位 11.9ms、是 render 的 1.7 倍，
     * 但只有一个总数，看不出是哪一段慢。落盘时除以帧数 = 每帧平均；开销 ≈ 十次 performance.now()/帧。
     */
    private perfPhase: Record<string, number> = {};
    private perfPhaseT = 0;
    private phaseMark(name: string): void {
        if (!import.meta.env.DEV) return;
        const now = performance.now();
        this.perfPhase[name] = (this.perfPhase[name] ?? 0) + (now - this.perfPhaseT);
        this.perfPhaseT = now;
    }
    /** [诊断 2026-08-29] 尖峰帧快照：step/render 超阈值的帧记下战场状态，定位「无水也卡」来源 */
    private spikeLog: Array<Record<string, number>> = [];
    private lastCollapseAt = 0;
    /** 🔴 [2026-10-21 主人令「城门旁整段墙逐节坍塌」] 待倒的城墙件：到 battleSec ≥ at 时静音塌 */
    private pendingWallFalls: { b: WarBuilding; at: number }[] = [];
    private lastBakeCorpseAt = 0;
    /** 出生递增序号（zid 分配源）：渲染 z-order 稳定排序用，见 WarMan.zid */
    private manSeq = 0;
    /** [PERF 2026-08-29] 渲染排序列表对象池：render 每帧原 new 700+ 个临时对象加剧 GC，改为复用。 */
    visPool: Array<{ kind: 'unit' | 'environment'; y: number; sortY?: number; x: number; f: number; key: string; dir: number; set: string; fr: number; a: number; st?: number; dizhan?: number; z: number; zid: number; sprite: DecorSprite | null }> = [];
    private diagEvents: Array<[number, string, unknown]> = [];
    private diagSent = false;
    /** [诊断 2026-10-25] 队级目标改派（updateLaneTargets 第二遍）统计：
     *  total = 改派到敌队的次数；behind = 实际选中「身后 >LANE_BEHIND_FREE」的次数；
     *  behindNoGate = 不加方向闸时会选中身后的次数；flipped = 方向闸改变了选择的次数。随 diagPost 落盘。 */
    private laneReassignStat = { total: 0, behind: 0, behindNoGate: 0, flipped: 0 };
    /** [诊断 2026-10-25] 「往后走」按来源分账（每秒采样一次，只统计不改行为，见 sampleBackwardIntent）：
     *  regroup = 跟本队锚点槽位（归队）、aim = 走队级目标/敌军重心/全图兜底、home = 攻城守方回城/回城外阵位、
     *  remnant = 残兵全图找敌、guard = 守方回原位警戒、march = 列阵推进的槽位落在身后；
     *  samples = 采样次数、backMax = 本局见过最远的「倒走」距离(px)、standbyLaneSec = 无队级目标的队·秒。 */
    private backStat = { regroup: 0, aim: 0, home: 0, remnant: 0, guard: 0, march: 0, backMax: 0, standbyLaneSec: 0, samples: 0 };
    private backStatAt = 0;
    private diagAssetsReady = false;

    private diagPush(ev: string, data?: unknown): void {
        if (!import.meta.env.DEV) return;
        this.diagEvents.push([+((performance.now() - this.diagT0) / 1000).toFixed(2), ev, data ?? null]);
    }

    private diagFlush(why: string): void {
        if (!import.meta.env.DEV || this.diagSent || this.diagEvents.length === 0) return;
        this.diagSent = true;
        this.diagPost(why);
    }

    /**
     * 单独发一条记录，**不占用**「一局只发一次」的名额（diagSent 不动）。
     * 给「卡住了但还在打」这种情况用：那一局如果最后真的挂死，永远走不到 decision/stop，
     * 就永远不会落盘 —— 事后查无对证。所以卡住的当下先补一条快照。
     */
    private diagReport(why: string): void {
        if (!import.meta.env.DEV) return;
        this.diagPost(why);
    }

    private diagPost(why: string): void {
        const field = [0, 0], pool = [0, 0];
        for (const m of this.men) if (m.hp > 0) field[m.f]++;
        for (const sp of this.spawns) pool[sp.f] += Math.max(0, sp.pool);
        const body = JSON.stringify({
            at: new Date().toISOString(),
            why,
            totalSec: +((performance.now() - this.diagT0) / 1000).toFixed(2),
            field, pool,
            // [性能探针] 逐帧耗时（ms）：step = 推演，render = 绘制。
            // 60fps 的预算是 16.7ms/帧；两项之和逼近或超过它就是「卡」。
            perf: {
                frames: this.perfFrames,
                onField: field[0] + field[1],
                step: this.perfStat(this.perfStep),
                tint: this.perfStat(this.perfTint),
                render: this.perfStat(this.perfRender),
                // [2026-11-23] step 各阶段每帧平均 ms：前置 / 行军 / 重建网格 / 队级目标 / 登记锁定 / 分队锚点 /
                // 逐兵循环 / 计数结转 / 推挤 / 收口 / 收尾。哪项大就查哪段。
                stepPhases: Object.fromEntries(Object.entries(this.perfPhase)
                    .map(([k, v]) => [k, +(v / Math.max(1, this.perfFrames)).toFixed(2)])),
            },
            // [诊断 2026-08-29] 尖峰帧快照（>20ms 帧的战场状态），定位「无水也卡」来源
            spikes: this.spikeLog,
            // [2026-08-26] 宿主帧预算快照：13 自身 step+render 中位仅 3.8ms（理论 263fps），
            // 而探针反算实测 fps 中位 47、p10 仅 17.7 —— 说明卡顿几乎全在 13 之外。
            // PerformanceMonitor 已逐帧记着主循环分项，这里一并落盘才能定位到具体子系统。
            host: (window as any).perfMonitor?.getSnapshot?.() ?? null,
            laneReassign: this.laneReassignStat,
            backStat: this.backStat,
            events: this.diagEvents,
        });
        try {
            fetch('/api/scene13-probe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })
                .catch(() => { /* 诊断失败绝不影响演出 */ });
        } catch { /* 同上 */ }
    }

    /**
     * [诊断 2026-10-25] 每秒给「正在被命令往本方后方向走」的兵记一次账，并按来源分类。
     * 只统计、不改任何行为。用途：主人 2026-10-25 报「有的兵掉头回来找其他军队、不继续进攻」，
     * 光数「改派到身后的次数」分不出是哪条规则在拖兵 —— 这里直接在**当下这一帧的移动目标**上判方向，
     * 于是归队 / 队级目标在身后 / 守方回城 / 残兵找敌 / 列阵槽位 各自成账，谁大就治谁。
     * 判据：目标点在本方推进轴的反方向超过 BACK_MIN，且离身 ≥ 30px（排除贴脸与原地站桩）。
     */
    private sampleBackwardIntent(laneLeaders: Map<number, WarMan>): void {
        const BACK_MIN = 150;
        const st = this.backStat;
        st.samples++;
        // 无队级目标 = 原地待命的队（列阵推进阶段不算，那时本来就按槽位走）
        if (!this.marching) {
            const seen = new Set<number>();
            for (const m of this.men) {
                if (m.hp <= 0 || m.lane < 0 || seen.has(m.lane)) continue;
                seen.add(m.lane);
                if (!this.laneTargets.has(m.lane)) st.standbyLaneSec++;
            }
        }
        for (const m of this.men) {
            if (m.hp <= 0 || m.siegeW || m.lane < 0) continue;
            const dx = m.tx - m.x, dy = m.ty - m.y;
            if (dx * dx + dy * dy < 30 * 30) continue;          // 原地站 / 目标贴脸：不算「在走」
            const uF = this.advanceVec[m.f];
            const back = -(dx * uF.x + dy * uF.y);               // >0 = 目标在本方后方
            if (back < BACK_MIN) continue;
            if (back > st.backMax) st.backMax = Math.round(back);
            if (m.guardPost) st.guard++;                                   // 攻城守方回原位警戒（城门未破）
            else if (this.remnantLanes.has(m.lane)) st.remnant++;          // 残兵队全图找敌
            else if (m.march) st.march++;                                  // 列阵推进的槽位落在身后
            else if (this.battleType === 'siege' && m.f === 1) st.home++;  // 守方回城 / 回城外阵位
            else if (laneLeaders.has(m.lane)) st.regroup++;                // 有锚点 ⇒ 归队槽位在身后
            else st.aim++;                                                 // 走队级目标 / 敌军重心 / 全图兜底
        }
    }

    public stop(reason = 'unknown', keepFrame = false): void {
        /* 🔴 [2026-09-17 主人报障「一直都是战略地图白屏」] 原来是 `if (!keepFrame) this.restoreStrategyMap()`。
         * 病根：keepFrame=true（保留残局最后一帧）这条路**不恢复战略地图**，而之后没有任何人收尾 ——
         *   canvas 保持 display:block 但渲染早已停住（active/lingering 都是 false，render 不再跑），
         *   于是「空白 canvas + visibility:hidden 的地图」= 纯白屏，一直持续到下一场 start() 才被动恢复。
         *
         * 实测（scratch/_probe_cover_restore.mjs，监听 #map 的 style 变化）：
         *   t=21.2s 进13→hidden ✓ ／ t=100.4s 出13→恢复 ✓ ／ t=112.1s 进13→hidden ✓ ／ t=220.5s 出13→恢复 ✓
         *   t=270s 进13→hidden，之后 13 已退出（active=false lingering=false）而 **coveredMap 仍为 true**
         *   —— 盖了之后从没 restore，白屏现场就是这一刻。
         *
         * 解法：无条件恢复。cover 的唯一目的是性能优化（见 coverStrategyMap 注释「底下的地图不再参与
         *   浏览器绘制/合成」），不是视觉必需 —— 战场底图铺满时地图恢复了也被盖住，看不见；
         *   代价只是残局那几秒多一点合成开销，而不恢复的代价是永久白屏，风险完全不对称。
         * ⚠️ 光靠这一刀不够：stop 之后仍有一帧已排队的 render 会再调 coverStrategyMap()，
         *    所以那边另加了「演出已停不许盖」的守卫，两处配合才真正修好。 */
        this.restoreStrategyMap();
        this.tacticalZoom = 1.0;
        this.tacticalPanX = 0; this.tacticalPanY = 0; this.skillCamTimer = 0; this.skillCamFollowUnits = []; this.skillCamReturn = 0;
        this.resetCamFollow();
        this.preserveCompletedBank();
        this.deferredAssetLoads = [];
        this.diagPush('stop', { reason, keepFrame, active: this.active, over: this.over });
        this.diagFlush('stop:' + reason);
        this.lingering = false;
        this.tacticalIntroSeq++;
        if (this.battleBriefingTimer) {
            clearInterval(this.battleBriefingTimer);
            this.battleBriefingTimer = null;
        }
        this.battleBriefingSpeaking = false;
        // 🔴 [2026-08-26 主人定] 战后还原战斗面板布局与大地图面板
        const game = (window as any).game;
        game?.combatUI?.applyScene13Layout?.(false);
        // 🔴 [2026-10-23 主人截图「武将立绘是错误的」] 故事块小仗不挂战略地图的战场，没人替它收战斗面板：
        //    打完回到战略地图，左边乌拉尔图随机立绘、右边「未知势力」随机立绘一直挂着。小仗收场时一并收起。
        if (this.skirmish) game?.combatUI?.hide?.();
        // 🔴 [2026-10-03 主人「战术模式结束后切战略是硬切」] 画布淡出时（!keepFrame）面板延后到淡出过半再还原，
        //    不与画布消失同一帧弹出；保留残局帧（keepFrame）的路径照旧立即还原。
        if (keepFrame) this.restorePanels(); else this.schedulePanelRestore(450);
        if (this.active) {
            // [2026-08-11 诊断] 谁把演出停掉的。over=false 还被停 = 外部提前收场
            let field = 0, pool = 0;
            for (const m of this.men) if (m.hp > 0) field++;
            for (const sp of this.spawns) pool += Math.max(0, sp.pool);
            console.warn(`⏹️ [Scene13War] 停止（${reason}）：演出已判负=${this.over} 场上${field}精灵 池${Math.round(pool)}精灵`);
        }
        this.active = false;
        // 接触交战音景随演出退场淡出（循环音，不停会一直响下去）。
        audioManager.stopSceneLoop('land_contact');
        audioManager.exitScene13Bgm();
        // 退出战术模式继续播放当前 BGM，只在进入战术模式时切歌。
        this.spawns = [];
        this.men = [];
        this.corpses = [];
        this.fleers = [];
        this.arrows = [];
        this.slashes = [];
        this.sparks = [];
        this.fxs = [];
        this.skillVfx = [];
        this.fallenFlags = [];
        this.clouds = [];
        this.decorSprites = [];
        this.tacticalAnimals = [];
        this.wallGates = [];
        this.defBuildings = [];
        this.centerBld = undefined;
        this.gateSpriteSet = null;
        this.ringBox = undefined;
        this.flowDist = null;
        this.defGateFlow = null;
        this.defFlowSig = -1;
        this.defExitFlow = null;
        this.atkFlowSig = -1;
        this.atkFlowGoal = null;
        this.atkFlowNoGate = null;
        this.atkFlowViaGate = null;
        this.laneStart = null;
        this.remnantLanes.clear();
        this.holdLanes.clear();
        this.defenderGarrisonDefected = false;
        this.defOutsideBaseCache = null;
        this.flowBuiltAt = -99;
        this.arrowTowers = [];
        this.castleTowers = [];
        this.cityBuildings = [];
        // [2026-09-05 玩家] 战术布置随场清空
        this.playerSetup = null;
        this.playerCtlLanes.clear();
        this.heroInput = null;
        this.heroMan = null;
        this.keeperMan = null;
        this.pendingHeroLane = -1;
        this.pendingKeeperLane = -1;
        this.heroRespawnTimer = 0;
        this.keeperRespawnTimer = 0;
        this.playerSixFrenzyTimer = 0;
        this.playerSixShieldTimer = 0;
        this.playerSixPanicMaxTimer = 0;
        this.resetCamFollow();
        // [2026-08-19 主人需求] 演出停止 → 隐藏退出按钮（自然结束/退出结算都会走到这里）
        if (this.exitBtn) this.exitBtn.style.display = 'none';
        this.useGroundGL = false;
        this.clearDeCity();
        if (!keepFrame && this.canvas) {
            this.fadeOutCanvas();
        } else if (this.glCanvas) {
            this.glCanvas.style.display = 'none';
            this.destroyGroundLayerGL();
        }
    }
    /** 退场后释放 WebGL 地面层（纹理/缓冲）；下一场 requestGroundLayerGL 会重建 */
    private destroyGroundLayerGL(): void {
        if (!this.groundLayerGL) return;
        try { this.groundLayerGL.destroy(); } catch { /* 上下文已丢失 */ }
        this.groundLayerGL = null;
    }

    // ── 退场过渡（2026-10-03 主人「战术模式结束后，切换到战略模式是硬切」；2026-10-15 同步 WebGL 底图画布）──
    //   2D 战术画布与 WebGL 地形画布同步 0.7 秒丝滑淡出并略微拉远（scale 1→1.05，cubic-bezier 缓动）；
    //   底下的战略地图在 stop() 开头已先恢复，淡出时露出的就是真地图；面板等淡出过半（450ms）再还原。
    private canvasFadeTimer: number | null = null;
    private panelRestoreTimer: number | null = null;
    private static readonly EXIT_FADE_MS = 720;

    // ── 进场过渡（2026-10-03 主人「添加一个丝滑进场」；2026-10-15 主人「战略地图转场到战术地图的转场效果请优化下」）──
    //   start() 把 2D 画布与 WebGL 地形画布同步置成「全透明 + scale(1.045) 俯冲拉近 + 暗角微柔焦」，
    //   等 render() 第一次真正画出来才同步淡入并归位（消除原本 WebGL 底图先硬切出现、2D 画布后淡入的割裂感）。
    entryFadePending = false;
    entryStartedAt = 0;
    /** 最多等素材这么久（真实毫秒），超时就让战场先淡入，不让玩家一直盯着静止的战略地图。
     *  实测素材就绪时间波动很大（1.3 / 4.4 / 8.5 秒），4 秒的上限会在慢的时候把「一起出现」又拆成两段，故放宽到 10 秒。 */
    static readonly ENTRY_WAIT_MAX_MS = 10000;
    /** 淡入进行中（从 beginEntryFade 到浏览器报告 opacity 渐变结束，或兜底超时）；期间不许盖地图 */
    entryFadeActive = false;
    private entryFadeCleanup: (() => void) | null = null;
    private static readonly ENTRY_FADE_MS = 680;

    applyInitialEntryStyle(el: HTMLCanvasElement): void {
        el.style.transition = 'none';
        el.style.transformOrigin = '50% 50%';
        el.style.opacity = '0';
        el.style.transform = 'scale(1.045)';
        el.style.filter = 'brightness(0.78) blur(3px)';
    }

    private prepareEntryFade(cv: HTMLCanvasElement): void {
        this.cancelCanvasFade();   // 清掉上一场未走完的退场淡出 / 进场淡入
        this.applyInitialEntryStyle(cv);
        if (this.glCanvas) this.applyInitialEntryStyle(this.glCanvas);
        this.entryFadePending = true;
        this.entryStartedAt = performance.now();
    }

    beginEntryFade(cv: HTMLCanvasElement): void {
        this.entryFadePending = false;
        const gl = this.glCanvas;
        void cv.offsetWidth;   // 强制样式落定：保证「透明 + 俯冲拉近」是过渡的起点
        if (gl) void gl.offsetWidth;
        const ms = Scene13WarLayer.ENTRY_FADE_MS;
        const ease = 'cubic-bezier(0.22, 1, 0.36, 1)';
        const trans = `opacity ${ms}ms ${ease}, transform ${ms}ms ${ease}, filter ${ms}ms ease-out`;
        this.entryFadeActive = true;
        // 🔴 淡入何时结束，以浏览器**真正的渐变结束事件**为准，不用「开始时刻 + 固定毫秒」
        const finish = (): void => {
            cv.removeEventListener('transitionend', onEnd);
            window.clearTimeout(fallback);
            this.entryFadeCleanup = null;
            this.entryFadeActive = false;
            this.resetCanvasFadeStyle(cv);
            if (this.glCanvas) this.resetCanvasFadeStyle(this.glCanvas);
        };
        const onEnd = (e: TransitionEvent): void => { if (e.propertyName === 'opacity') finish(); };
        const fallback = window.setTimeout(finish, ms + 1400);
        cv.addEventListener('transitionend', onEnd);
        this.entryFadeCleanup = finish;
        const nightFilter = this.useGroundGL ? this.timeOfDay.getNightCssFilter(performance.now()) : '';
        cv.style.transition = trans;
        cv.style.opacity = '1';
        cv.style.transform = 'scale(1)';
        // 函数顺序必须以起点「brightness blur」为前缀，CSS 才能平滑过渡；否则夜战进场模糊渐清会变成一下跳变（三者都是线性运算，换序结果相同）
        cv.style.filter = nightFilter ? nightFilter.replace(' saturate', ' blur(0px) saturate') : 'brightness(1) blur(0px)';
        if (gl) {
            gl.style.transition = trans;
            gl.style.opacity = '1';
            gl.style.transform = 'scale(1)';
            gl.style.filter = 'brightness(1) blur(0px)';
        }
    }

    private resetCanvasFadeStyle(cv: HTMLCanvasElement): void {
        cv.style.transition = '';
        cv.style.opacity = '';
        cv.style.transform = '';
        const nightFilter = (cv === this.canvas && (this.active || this.lingering) && this.useGroundGL)
            ? this.timeOfDay.getNightCssFilter(performance.now())
            : '';
        cv.style.filter = nightFilter;
        if (cv === this.canvas) this.timeOfDay.noteAppliedCssFilter(nightFilter);
    }

    /** 取消还没走完的淡出（新一场开战时调用，保证新场画布是满不透明、正常大小） */
    private cancelCanvasFade(): void {
        if (this.canvasFadeTimer !== null) {
            window.clearTimeout(this.canvasFadeTimer);
            this.canvasFadeTimer = null;
        }
        this.entryFadeCleanup?.();   // 进场淡入还没走完：摘监听、清兜底计时器、解除「不许盖地图」
        this.entryFadePending = false;
        if (this.canvas) this.resetCanvasFadeStyle(this.canvas);
        if (this.glCanvas) this.resetCanvasFadeStyle(this.glCanvas);
    }

    private fadeOutCanvas(): void {
        const cv = this.canvas;
        const gl = this.glCanvas;
        if (!cv) return;
        this.cancelCanvasFade();
        if (cv.style.display === 'none') {
            if (gl) gl.style.display = 'none';
            if (!this.active) this.destroyGroundLayerGL();
            this.timeOfDay.end();
            return;
        }
        const ms = Scene13WarLayer.EXIT_FADE_MS;
        const ease = 'cubic-bezier(0.22, 1, 0.36, 1)';
        const trans = `opacity ${ms}ms ${ease}, transform ${ms}ms ${ease}, filter ${ms}ms ease-out`;
        cv.style.transformOrigin = '50% 50%';
        cv.style.transition = trans;
        cv.style.opacity = '0';
        cv.style.transform = 'scale(1.05)';
        // 夜战压暗挂在 style.filter 上，退场要叠在它后面；直接覆盖会让士兵在淡出一开始猛地变亮
        const nightOut = this.useGroundGL ? this.timeOfDay.getNightCssFilter(performance.now()) : '';
        cv.style.filter = nightOut ? `${nightOut} brightness(0.88) blur(2px)` : 'brightness(0.88) blur(2px)';
        if (gl && gl.style.display !== 'none') {
            gl.style.transformOrigin = '50% 50%';
            gl.style.transition = trans;
            gl.style.opacity = '0';
            gl.style.transform = 'scale(1.05)';
            gl.style.filter = 'brightness(0.88) blur(2px)';
        }
        this.canvasFadeTimer = window.setTimeout(() => {
            this.canvasFadeTimer = null;
            cv.style.display = 'none';
            this.resetCanvasFadeStyle(cv);
            if (gl) {
                gl.style.display = 'none';
                this.resetCanvasFadeStyle(gl);
            }
            if (!this.active) this.destroyGroundLayerGL();
            this.timeOfDay.end();
        }, ms + 50);
    }

    private restorePanels(): void {
        const game = (window as any).game;
        game?.cameraFollowUI?.onExitBattleScene13?.();
        game?.brawlFeedPanel?.onExitBattleScene13?.();
    }

    private schedulePanelRestore(delayMs: number): void {
        if (this.panelRestoreTimer !== null) window.clearTimeout(this.panelRestoreTimer);
        this.panelRestoreTimer = window.setTimeout(() => {
            this.panelRestoreTimer = null;
            this.restorePanels();
        }, delayMs);
    }

    /**
     * 立刻把延后的面板还原做掉（新一场进场前必须先调用）：
     * 面板的「收起 / 还原」靠 `preScene13*` 标志成对记状态，若上一场的还原还挂在计时器上，
     * 下一场 onEnter 就会把「已收起」记成「进场前的状态」，战后面板再也展不开。
     */
    public flushPanelRestore(): void {
        if (this.panelRestoreTimer === null) return;
        window.clearTimeout(this.panelRestoreTimer);
        this.panelRestoreTimer = null;
        this.restorePanels();
    }

    // ── 出兵口 = 编制槽位（getCultureTier(...).slots 展开）──
    /**
     * 返回出兵口序列（主游戏编制槽位展开，不手抄）：
     *   - 三阵型（鱼鳞 3×3 / 三角 2+3+4 / 雁行 4+3+2）展开后均为 9 口，展开序 = 前/中/后三排
     * 口内 key 为兵种 id，与 UNIT_ASSETS 键一致。
     */
    /**
     * DE 自动排布：用 DE 的算法（group.cpp `FUN_1410da2d0`）算这支队的九个阵位。
     *
     * 契约与 `LAYOUT` 完全一致（`{col,row,cols}`：row 0/1/2＝前/中/后，cols＝该行人数，col＝行内序号），
     * 所以下游（forwardOffset / sideOffset / colSpacing）一行都不用改。
     *
     * 两条纪律：
     *   ① **分类顺序按编制里首次出现的顺序**（`order:'given'`）—— 保住我们自己的前/中/后语义，
     *      不会被 DE 的引擎索引顺序把骑兵排到步兵前面（主人 2026-10-12 批准的方案 A）；
     *   ② **主将队（第 10 口）不参与**队内分类，走 `COMMANDER_CELL`。
     */
    private deFormationCells(lanes: { key: string }[], mode: FormationMode): { col: number; row: number; cols: number }[] {
        const body = lanes.slice(0, 9);
        const cacheKey = mode + '|' + body.map((l) => l.key).join(',');
        const hit = this.deCellCache.get(cacheKey);
        if (hit) return hit;

        const groups: (DeCategoryGroup & { idx: number[] })[] = [];
        const byCat = new Map<number, DeCategoryGroup & { idx: number[] }>();
        body.forEach((lane, idx) => {
            const wt = WAR_TYPES[lane.key];
            const cat = categorizeUnit(lane.key, wt?.cls) as number;
            let g = byCat.get(cat);
            if (!g) {
                // 该兵种的间距 = UNIT_PX × sz（对应 DE 的「每个单位自己的间距」*(float*)(unit+6)）
                g = { category: cat as DeCategoryGroup['category'], count: 0, spacing: UNIT_PX * (wt?.sz ?? 1), idx: [] };
                byCat.set(cat, g);
                groups.push(g);
            }
            g.count += 1;
            g.idx.push(idx);
        });

        const r = computeDeFormationLayout(groups, { axis: 'line', order: 'given' });
        const out: { col: number; row: number; cols: number }[] = body.map(() => ({ col: 0, row: 0, cols: 1 }));
        let rowBase = 0;
        for (const gl of r.groups) {
            const src = byCat.get(gl.category as number);
            if (!src) continue;
            for (let i = 0; i < gl.count; i++) {
                const col = i % gl.columns;
                const rw = Math.floor(i / gl.columns);
                const inRow = Math.min(gl.columns, gl.count - rw * gl.columns);
                out[src.idx[i]] = { col, row: rowBase + rw, cols: inRow };
            }
            rowBase += gl.lines;
        }
        this.deCellCache.set(cacheKey, out);
        return out;
    }

    /**
     * 本方每队的「横向列数」（每队 50 人 = 列 × 排）。
     * 🔴 [2026-11-06 主人令「把攻击方的方阵改为，每队是 10*5 的矩形横向方阵前进」]
     * 🔴 [2026-11-07 主人标准「攻击方和防守方的阵型不要完全一样」]
     *    攻方列数减半（5 列 × 10 排 = 顺进军方向长）、守方照旧 10 列（10 列 × 5 排 = 垂直进军方向宽），
     *    参照系是**进军方向**、不是屏幕，8 个方向攻守都不同形。口径在 `Scene13UnitTables.marchFilesForSide`。
     *    **凡是用到列数的地方都走这里**（排阵 / 队列宽 / 领队打分 / 玩家入列 / 增兵归队），不然排数对不上。
     */
    private filesOfSide(key: string, f: 0 | 1): number {
        return marchFilesForSide(key, f);
    }

    /** 这一方有没有**真武将**：在场的据点武将，或只在这一仗出场的战场人物（不在生卒表里，在场闸对他们恒为 false） */
    private hasStageGeneral(generalId: string | null | undefined): boolean {
        if (!generalId) return false;
        return isBattlefieldCharacter(generalId) || isGeneralOnStage(generalId);
    }

    /** DE 自动排布的阵位缓存（键 = 阵型 + 九个兵种键） */
    private deCellCache = new Map<string, { col: number; row: number; cols: number }[]>();

    private slotsOf(region: string, factionId?: string | null, generalId?: string | null, hasElite?: boolean, sideF?: 0 | 1): { key: string }[] {
        // 🔴 [2026-10-20 主人令「没有武将的战术模式中，没有主将队，只保留9对编制」]
        //    无将、或这位武将此刻不在场（历史模式/剧本模式里只剩「XX将军」普通守军）⇒ 不追加第 10 口主将队。战场人物只在那一仗出场，照算有将。
        if (!this.hasStageGeneral(generalId)) generalId = null;
        try {
            const hero = (window as any).game?.playerHero;
            const hostArmy = hero?.getHostLegion?.();
            const customRows: [string, string, string] | null = hero?.customRowUnits ?? null;
            const isPlayerCustomSide = customRows && customRows.length === 3 && (
                factionId === 'player_own'
                || (hostArmy && hostArmy.getFactionId() === factionId && (hostArmy.generalId ?? null) === (generalId ?? null))
            );
            if (isPlayerCustomSide && customRows) {
                const [u0, u1, u2] = customRows;
                const cmdKey = hero?.heroKey && WAR_TYPES[hero.heroKey] ? hero.heroKey : u0;
                const keys = [u0, u0, u0, u1, u1, u1, u2, u2, u2, cmdKey];
                return keys.map((key) => ({ key: WAR_TYPES[key] ? key : 'light_infantry' }));
            }
            // 🔴 [2026-10-21 主人令「防守的也是武将，武将是什么军团，就出什么军团」
            //    「如果守城时武将不在场、只剩普通守军，就看当时的年份+建筑风格找军团」]
            const garrison = sideF === 1 && this.battleType === 'siege'
                ? resolveCityLegionComposition(factionId, generalId, this.garrisonLegionCtx())
                : null;
            // 🔴 势力专属方阵最优先（如伊贺 iga_d 忍者军团、织田 owari 等）
            const factionSlots = garrison?.slots ?? (factionId ? getFactionCompositionSlots(factionId, generalId) : null);
            const tier = factionSlots ? { slots: factionSlots } : getCultureTier(region as any, 50000);
            if (tier?.slots?.length) {
                // 🔴 [2026-11-04 主人令「战略地图上主将和阵型的位置请和战术一致」] 三排先后与档数按占位/档位排序
                //    （types/LegionRowOrder，战略 applyLegionCultureComposition 同读）
                const arranged = arrangeLegionRows(tier.slots, region as string);
                const types = expandCompositionSlots(arranged.formationMode ? arranged.slots : tier.slots);
                // 三阵型展开均为 9 口
                if (types.length === 9) {
                    // 🔴 防御：WAR_TYPES 没有的兵种（势力专属/新兵种）替换成轻步，防运行时 wt.cls 崩溃
                    // 🔴 [2026-09-23] 编制 9 口 + 主将队第 10 口
                    const legionCommanderUnit = garrison
                        ? garrison.commanderUnit
                        : ((factionId ? getFactionLegionComposition(factionId, generalId)?.commanderUnit : undefined)
                            ?? getRegionLegionComposition(region as any)?.commanderUnit);
                    const out = withCommander(generalId, types, { factionId, seedKey: region, hasElite, legionCommanderUnit });
                    // 🔴 [2026-11-25 主人令] 仅前 547 年提姆布拉战役（evt_0006）：战术模式阿契美尼德主将队改用巴布尔（hero_babur，骆驼骑兵兵模）
                    if (out.length === 10 && factionId === 'aqimeinide' && currentChronicleEvent()?.id === 'evt_0006') {
                        out[9] = 'hero_babur';
                    }
                    return out.map((key) => ({
                        key: WAR_TYPES[key] ? key : 'light_infantry',
                    }));
                }
            }
        } catch (e) {
            console.warn('[Scene13WarLayer] 编制槽位派生失败，回退 3×3 默认:', e);
        }
        return [
            { key: 'light_infantry' }, { key: 'light_infantry' }, { key: 'light_infantry' },
            { key: 'lancer' }, { key: 'general_cavalry' }, { key: 'lancer' },
            { key: 'archer' }, { key: 'archer' }, { key: 'archer' },
            ...(generalId ? [{ key: 'light_infantry' }] : []),   // 第 10 口：主将队（兜底同前排兵种；无将不出）
        ];
    }

    /** 从编制槽位结构推断阵型（鱼鳞/三角/雁行）；与 slotsOf 用同一 tier，保证布局一致 */
    private formationModeOf(region: string, factionId?: string | null, generalId?: string | null, sideF?: 0 | 1): FormationMode {
        try {
            // 🔴 [2026-11-04] 阵型 = 按占位/档位排序排好后的人数模式（与 slotsOf、战略地图同一口径）
            if (!this.hasStageGeneral(generalId)) generalId = null;
            const garrison = sideF === 1 && this.battleType === 'siege'
                ? resolveCityLegionComposition(factionId, generalId, this.garrisonLegionCtx())
                : null;
            const srcSlots = garrison?.slots ?? (factionId ? getFactionCompositionSlots(factionId, generalId) : null)
                ?? getCultureTier(region as any, 50000)?.slots;
            const arrangedMode = srcSlots?.length ? arrangeLegionRows(srcSlots, region as string).formationMode : null;
            if (arrangedMode) return arrangedMode;
            // 🔴 [2026-10-21 主人令] 守城：在场武将 → 武将的军团；无在场武将 → 当时年份 × 据点建筑风格（与 slotsOf 同源）
            if (garrison?.formationMode) return garrison.formationMode;
            if (factionId) {
                // 🔴 [2026-09-14] 势力表只剩指针，阵型跟着它挂的那支军团走
                const custom = getFactionLegionComposition(factionId, generalId);
                if (custom?.formationMode) return custom.formationMode;
                const factionSlots = getFactionCompositionSlots(factionId, generalId);
                if (factionSlots?.length) return inferFormationModeFromSlots(factionSlots);
            }
            const tier = getCultureTier(region as any, 50000);
            if (tier?.slots?.length) {
                return inferFormationModeFromSlots(tier.slots);
            }
        } catch (e) {
            console.warn('[Scene13WarLayer] 阵型推断失败，回退方阵:', e);
        }
        return 'square';
    }

    // ── 场景云：随机布景 + 加载（纯装饰，不参与战斗逻辑，也不进 pending）──

    /**
     * 随机布云：全屏散开，各自随机方向漂移。云没有季节，10 张随机取。
     * 🔴 云在**最上层**，所以位置不用避开出兵口 —— 它本来就该盖在什么上面都行。
     */
    private scatterClouds(): void {
        const count = CLOUD_COUNT_MIN + ((Math.random() * (CLOUD_COUNT_MAX - CLOUD_COUNT_MIN + 1)) | 0);
        for (let i = 0; i < count; i++) {
            const c: SceneCloud = {
                x: this.worldCX + (Math.random() - 0.5) * (TAC_MAP_HALF_W * 2),
                y: this.worldCY + (Math.random() - 0.5) * (TAC_MAP_HALF_H * 2),
                // 🔴 一律**从左往右**（主人 2026-08-12）：全场风向必须一致 ——
                //    旗帜固定 row 5 走 facingLeft 分支、旗面画在杆的右侧，也是向右飘。
                //    云和旗同向，风向才成立。**别改回随机方向。**
                vx: CLOUD_SPD_MIN + Math.random() * (CLOUD_SPD_MAX - CLOUD_SPD_MIN),
                alpha: CLOUD_ALPHA_MIN + Math.random() * (CLOUD_ALPHA_MAX - CLOUD_ALPHA_MIN),
                scale: CLOUD_SCALE_MIN + Math.random() * (CLOUD_SCALE_MAX - CLOUD_SCALE_MIN),
                flip: Math.random() < 0.5,
                img: null,
            };
            this.clouds.push(c);
            this.ensureCloud(c);
        }
    }

    /** 加载单朵云（纯装饰：失败就少一朵，绝不进 pending） */
    private ensureCloud(c: SceneCloud): void {
        const im = new Image();
        im.onload = () => { c.img = im; };
        im.src = CLOUD_BASE_URL + CLOUD_FILES[(Math.random() * CLOUD_FILES.length) | 0] + '.png';
    }

    // ── 装饰层（P3 植被 + L3 点缀）：画在尸体层之下，永不遮士兵 ──────────────

    /** 地面抬升（GL 地面层的高程）；GL 地面还没就绪时按平地 0 */
    elevationLiftAt(x: number, y: number): number {
        if (this.useGroundGL && this.groundLayerGL) {
            return this.groundLayerGL.elevationLiftAt(x, y, this.worldCX * 2, this.worldCY * 2);
        }
        return 0;
    }

    /** 地面高程级（1 级 = 16 像素）；GL 地面还没就绪时按 0 级 */
    private elevationLevelAt(x: number, y: number): number {
        return this.elevationLiftAt(x, y) / 16;
    }

    /** 每场重置世界物件（城池、出兵口营地等由 applySpawnBuildings 放；地面与自然物件由 GL 地面层的地图数据放） */
    private initDecor(): void {
        if (!this.canvas) return;
        this.decorSprites = [];
        this.tacticalAnimals = [];
        this.wallGates = [];
        this.defBuildings = [];
        this.centerBld = undefined;
        this.gateSpriteSet = null;
        this.ringBox = undefined;
        this.flowDist = null;
        this.defGateFlow = null;
        this.defFlowSig = -1;
        this.defExitFlow = null;
        this.atkFlowSig = -1;
        this.atkFlowGoal = null;
        this.atkFlowNoGate = null;
        this.atkFlowViaGate = null;
        this.laneStart = null;
        this.remnantLanes.clear();
        this.holdLanes.clear();
        this.defenderGarrisonDefected = false;
        this.defOutsideBaseCache = null;
        this.flowBuiltAt = -99;
        this.arrowTowers = [];
        this.castleTowers = [];
        this.cityBuildings = [];
        applySpawnBuildings.call(this);
    }

    /** [2026-08-21 主人需求] 出兵口布军事建筑：靶场/兵营/马厩 + 行军帐篷（共 9 个）。
     *  野战双方都布；攻城双方也布（守方守城）；只对普通编制 9 口生效，纯骑 6 口不布。
     *  建筑为 world 层**纯贴图**（无碰撞，不破坏阵型），单帧。
     *  🔴 [2026-08-22 主人改] 9 建筑摆放位置**全部随机**（不再按离质心距离分层），建筑朝向随机（左右镜像随机）。
     *  🔴 [2026-08-22 主人改] 攻击方（野战双方+攻城攻方）：3 营地 + 4 帐篷 + 1 强化哨站 + 1 瞭望塔。
     *  🔴 [2026-08-22 主人改] 攻城战守方按城等级分时代：大城=帝国 age4（城堡+全建筑）、中城=城堡 age3（城堡+基础+警戒塔）、险要=封建 age2+城堡（要塞，7 封建+警戒塔）、小城=封建 age2（无城堡，7 封建+瞭望塔+警戒塔）。 */
    /** 收起新战术模式攻城战的城池（地基层 DOM 摘掉、状态清零） */
    private clearDeCity(): void {
        this.deCity = null;
        this.suburbanRoadChunks = [];
        if (this.deCityGround) { this.deCityGround.remove(); this.deCityGround = null; }
    }

    /**
     * 出兵环在**指定来向**上的地图安全半径（px）：基准点沿 (ux,uy) 能退到的最远处，
     * 且保证**九口阵面全部留在图内**（九口的横向/纵向外延一并算进去）。
     * 🔴 [2026-10-11 主人裁定「走甲：把基座夹进地图内」＋「请用专业游戏的方式执行」]
     *   · 地图世界半幅取 `Scene13GroundLayerGL` 的 `TAC_MAP_HALF_W / TAC_MAP_HALF_H`
     *     （2026-10-12 起每格 96×48 ⇒ 5712 / 2856；地面已是 16:9 矩形，下面按矩形判是否出图）。
     *   · 菱形不是圆：同一个半径下东西最宽松、斜向最紧，所以**必须按方向算**（原来八向取同一个最小值
     *     会让东西向被斜向的紧约束拖近，营帐压进城里，实测压进 312px）。
     *   · 每条边留 `EDGE` 余量，免得营地贴到图边。
     */
    private spawnRingSafeRadius(ux: number, uy: number): number {
        const hw = TAC_MAP_HALF_W;                       // 东西半幅（世界 px）
        const hh = TAC_MAP_HALF_H;                       // 南北半幅（世界 px）
        const EDGE = 120;                                // 离图边余量
        // 九口阵面自身的最大外延（与 LAYOUT / colSpacing 上限 240 / depth 上限 240 一致）：
        //   横向 1.5×240 = 360、纵深 ±240。基准点往外推时，这几个角点最先出图。
        const LAT = 360, DEP = 240;
        const sx = -uy, sy = ux;                         // 侧向单位向量
        const inside = (x: number, y: number) => Math.abs(x) <= hw - EDGE && Math.abs(y) <= hh - EDGE;
        // 数值求解：该方向上「九口全部在图内」的最大基准半径（1px 步长足够）
        let d = 0;
        for (let t = 0; t <= 8000; t++) {
            let ok = true;
            for (const [l, f] of [[LAT, DEP], [-LAT, DEP], [LAT, -DEP], [-LAT, -DEP]] as Array<[number, number]>) {
                if (!inside(ux * t + sx * l + ux * f, uy * t + sy * l + uy * f)) { ok = false; break; }
            }
            if (!ok) break;
            d = t;
        }
        return d;
    }

    isWaterAt(screenX: number, screenY: number): boolean {
        if (this.groundLayerGL && this.canvas) {
            const W = this.worldCX * 2, H = this.worldCY * 2;
            return this.groundLayerGL.isWaterAt(screenX, screenY, W, H) && !this.groundLayerGL.isBridgeAt(screenX, screenY, W, H);
        }
        const viennaMapData = getCachedViennaMapData();
        if (viennaMapData) {
            const VW = this.worldCX * 2, VH = this.worldCY * 2;
            const N = viennaMapData.width || 120;
            // 🔴 [2026-10-12] 原为等距菱形逆式（dx=32, dy=16），与地面层的 16:9 矩形网格对不上；
            //    改为与 `Scene13GroundLayerGL.screenToCell` 同一式（每格 TAC_TILE_W×TAC_TILE_H）。
            const gx = (screenX - VW / 2) / TAC_TILE_W + N * 0.5;
            const gy = (screenY - VH / 2) / TAC_TILE_H + N * 0.5;
            const rx = Math.round(gx);
            const ry = Math.round(gy);
            if (rx < 0 || ry < 0 || rx >= N || ry >= N) return false;
            const t = viennaMapData.terrain[ry * N + rx];
            return t === 23 || t === 1;
        }
        return false;
    }

    /** 细分地形行军速度系数：水体减65%（×0.35）、沼泽减20%（×0.8）、树林减30%（×0.7）、平地 ×1.0 */
    private terrainSpeedAt(screenX: number, screenY: number): number {
        if (this.groundLayerGL && this.canvas) {
            return this.groundLayerGL.terrainSpeedAt(screenX, screenY, this.worldCX * 2, this.worldCY * 2);
        }
        return this.isWaterAt(screenX, screenY) ? 0.35 : 1.0;   // 2026-11-26 水体减 65%
    }

    /**
     * 野战涉水绕行（2026-11-30 主人：河与行军方向一致时士兵一直在水里慢走）。
     * 离目标远时，每 0.4 秒在目标方向及 ±30°/±60°/±90° 各往前探 WADE_PROBE px，
     * 打分＝接近目标分量 × 探点是否水面（水 0.35、陆 1）；上次选的方向 ×1.1 防岸边来回拐。
     * 水仍可通行（10-11 不设不可通行区），只是挑更快的方向：顺河走会上岸沿岸走，横河照样蹚过去。
     * 攻城战、离目标 < WADE_MIN_DIST 不用。返回单位方向。
     */
    private wadeDir(m: WarMan, ux: number, uy: number, dist: number, dt: number): [number, number] {
        if (this.deCity || dist < WADE_MIN_DIST) { m.wadeAng = undefined; return [ux, uy]; }
        m.wadeT = (m.wadeT ?? (m.zid % 8) * 0.05) - dt;   // 首次按 zid 错开重算时刻
        if (m.wadeT <= 0 || m.wadeAng === undefined) {
            m.wadeT = 0.4;
            const wet = (x: number, y: number) => (this.terrainSpeedAt(x, y) < 0.5 ? 0.35 : 1);
            let best = 0, bestScore = -1;
            for (const off of WADE_OFFSETS) {
                const c = Math.cos(off), s = Math.sin(off);
                const px = m.x + (ux * c - uy * s) * WADE_PROBE;
                const py = m.y + (ux * s + uy * c) * WADE_PROBE;
                const [bx, by] = this.fieldBound(px, py);
                if (Math.abs(bx - px) + Math.abs(by - py) > 1) continue;   // 探点出图：不选
                const score = c * wet(px, py) * (off === (m.wadeAng ?? 0) ? 1.1 : 1);
                if (score > bestScore) { bestScore = score; best = off; }
            }
            m.wadeAng = best;
        }
        const a = m.wadeAng;
        if (a === 0) return [ux, uy];
        const c = Math.cos(a), s = Math.sin(a);
        return [ux * c - uy * s, ux * s + uy * c];
    }

    // 🔴 [2026-10-29 主人令「上坡40%」；2026-11-01 主人令「下坡 +20% 加速」]：上坡减速 40%（×0.6），下坡加速 20%（×1.2），平地 ×1.0
    private static readonly UPHILL_SPEED_K = 0.6;
    private static readonly DOWNHILL_SPEED_K = 1.2;
    /** 坡度移速系数：沿本帧移动方向 (ux, uy) 前探一小段，前方地面高程高于脚下 → ×0.6（上坡）；低于脚下 → ×1.2（下坡）；平地 ×1.0 */
    private uphillSpeedK(x: number, y: number, ux: number, uy: number): number {
        const g = this.groundLayerGL;
        if (!g) return 1.0;
        const l = Math.hypot(ux, uy);
        if (l < 1e-6) return 1.0;
        const W = this.worldCX * 2, H = this.worldCY * 2;
        const ahead = 16 / l;
        const dz = g.elevationLevelAt(x + ux * ahead, y + uy * ahead, W, H) - g.elevationLevelAt(x, y, W, H);
        if (dz > 0.01) return Scene13WarLayer.UPHILL_SPEED_K;
        if (dz < -0.01) return Scene13WarLayer.DOWNHILL_SPEED_K;
        return 1.0;
    }

    /** 河流 / 湖泊模板水体从东北角迁到城边（实现见 Scene13MapWaterAdapter.ts） */
    relocateTemplateWater(mapData: any): any {
        const rec: any = this.defenderCityRecord();
        return relocateTemplateWater(
            mapData,
            this.environmentPlan?.waterKind,
            this.deCity?.width,
            String(this.defenderCityId ?? this.environmentPlan?.seed ?? '0'),
            rec?.lat ?? this.centerLat,
            rec?.lng ?? this.centerLng,
        );
    }

    /** 自适应校正战术地图水体方位，使海岸线朝向与真实地理（＝战略地图）一致（实现见 Scene13MapWaterAdapter.ts） */
    async adaptMapDataSeaOrientation(mapData: any): Promise<any> {
        const rec: any = this.defenderCityRecord();
        return adaptMapDataSeaOrientation(
            mapData,
            rec?.lat ?? this.centerLat,
            rec?.lng ?? this.centerLng,
        );
    }

    /** 开战前最多等 GL 地面多久（毫秒）；超时照常开打 */
    static readonly GL_GROUND_WAIT_MS = 5000;

    /** 懒加载自然装饰 sheet（frames.png + _meta.json），命中缓存即返回。
     *  `BUILDING:` 前缀 = 出兵口军事建筑（SUCAI_BUILDING）：改加载 `preview.png` 单帧，
     *  规避马厩 180 帧 54720px 超宽 strip（超浏览器 canvas 单边上限，整图 drawImage 会失败）。 */
    ensureNatureAsset(asset: string): void {
        if (this.natureCache[asset]) return;
        const na: NatureAsset = { img: null, meta: null };
        this.natureCache[asset] = na;
        // 🔴 [2026-08-22] BUILDINGANIM: 前缀 = 多帧动画素材（城门倒塌 50 帧 / 城墙破损档）——
        //    加载 frames.png 整条 strip 而非 preview.png 单帧，drawDecorSprite 按 frame 切片。
        if (asset.startsWith('DECAMP:')) {
            const spKey = asset.slice('DECAMP:'.length);
            const applyMeta = (m: { w: number; h: number; ax: number; ay: number } | undefined) => {
                if (!m) return;
                na.meta = { box_w: m.w, box_h: m.h, anchor_x: m.ax, anchor_y: m.ay, frames: 1 };
            };
            const syncM = getDeCampaignSpriteMetaSync(spKey);
            if (syncM) applyMeta(syncM);
            else void ensureDeCampaignSpriteMeta().then((all) => applyMeta(all[spKey]));
            loadDeCampaignSpriteQueued(spKey, (im) => {
                if (!im) return;
                if (!na.meta) na.meta = { box_w: im.naturalWidth, box_h: im.naturalHeight, anchor_x: Math.round(im.naturalWidth / 2), anchor_y: Math.round(im.naturalHeight / 2), frames: 1 };
                na.img = im;
            });
            return;
        }
        const isAnim = asset.startsWith('BUILDINGANIM:');
        const isBuilding = asset.startsWith('BUILDING:') || isAnim;
        const isBattlefield = asset.startsWith('BATTLEFIELD:');
        const isAnimal = asset.startsWith('ANIMAL:');
        const isTrade = asset.startsWith('TRADE:');
        const isResource = asset.startsWith('RESOURCE:');
        const base = isBattlefield ? BATTLEFIELD_BASE_URL : (isBuilding ? BUILDING_BASE_URL : (isAnimal ? ANIMAL_BASE_URL : (isTrade ? '/SUCAI_TRADE/' : (isResource ? '/SUCAI_RESOURCE/' : NATURE_BASE_URL))));
        const name = isBattlefield ? asset.slice('BATTLEFIELD:'.length) : (isAnim ? asset.slice('BUILDINGANIM:'.length) : (isBuilding ? asset.slice('BUILDING:'.length) : (isAnimal ? asset.slice('ANIMAL:'.length) : (isTrade ? asset.slice('TRADE:'.length) : (isResource ? asset.slice('RESOURCE:'.length) : asset)))));
        if (isAnimal || isTrade) {
            // 🔴 [2026-10-13 主人令「动物要会动」] 支持动物各种动作与朝向（ANIMAL:<species>/<action>_<dir>）
            // 🔴 [2026-11-04] 同步支持 SUCAI_TRADE 商贸船车静态陈设（TRADE:<species>/<action>_<dir>）
            const slashIdx = name.indexOf('/');
            const species = slashIdx >= 0 ? name.slice(0, slashIdx) : name;
            const actDirStr = slashIdx >= 0 ? name.slice(slashIdx + 1) : '';
            const metaKey = isTrade ? ('TRADE:' + species) : species;
            const getMeta = async () => {
                if (this.animalMetaCache[metaKey]) return this.animalMetaCache[metaKey];
                try {
                    const r = await fetch(base + species + '/_meta.json');
                    if (r.ok) {
                        const j = await r.json();
                        this.animalMetaCache[metaKey] = j;
                        return j;
                    }
                } catch {}
                return null;
            };
            void getMeta().then((m) => {
                if (!m) return;
                let actName = 'idle';
                let dirNum = 0;
                if (actDirStr) {
                    const under = actDirStr.lastIndexOf('_');
                    if (under >= 0) {
                        actName = actDirStr.slice(0, under);
                        dirNum = parseInt(actDirStr.slice(under + 1), 10) || 0;
                    } else {
                        actName = actDirStr;
                    }
                } else {
                    actName = m.idle ? 'idle' : (m.move ? 'move' : (m.hover ? 'hover' : (m.fly ? 'fly' : 'walk')));
                }
                const actMeta = m[actName] ?? m.idle ?? m.move;
                const d = actMeta?.dirs?.[String(dirNum)] ?? actMeta?.dirs?.[dirNum] ?? actMeta?.dirs?.['0'] ?? actMeta?.dirs?.[0];
                const isStaticTradeIdle = isTrade && actName === 'idle';
                const finalMeta: NatureMeta = {
                    box_w: d?.fw ?? 40,
                    box_h: d?.fh ?? 40,
                    anchor_x: d?.hx ?? 20,
                    anchor_y: d?.hy ?? 35,
                    frames: isStaticTradeIdle ? 1 : (actMeta?.frames ?? 1),
                    // 🔴 2026-10-31 主人报「尼斯湖水怪动作太快、动画没解析全」：
                    //    DE 原生 180 帧的水怪素材被降采样（src_frames=180），
                    //    仍按 15fps 播就是 DE 的倍增速；这里把原生帧数带上，播放端按比例还原速度。
                    src_frames: isStaticTradeIdle ? 1 : (actMeta?.src_frames ?? actMeta?.frames ?? 1),
                    // 多行网格（水怪 90 帧＝45 列 × 2 行，横条宽度才不超浏览器上限）
                    cols: actMeta?.cols ?? 0,
                };
                na.meta = finalMeta;
                // 🔴 2026-10-31 主人问「尼斯湖水怪的动画帧数对吗」：DE 水怪只有一套动画，walk/run 与 idle 是同一份帧。
                //    素材只留 idle_<dir>.png，三个动作共用同一张图（按 URL 复用同一 Image，三个动作只解码一份，省 3 倍内存）。
                // 🔴 2026-11-07 商贸车马（SUCAI_TRADE）驻留（idle）时复用 move_<dir>.png 首帧静态展示，逃跑（move）时播放完整 30 帧动画。
                const fileAct = isTrade
                    ? (m[actName] ? actName : (m.move ? 'move' : 'idle'))
                    : (m.sharedActions ? 'idle' : actName);
                const url = base + species + '/' + fileAct + '_' + dirNum + '.png';
                let im = this.animalImgCache.get(url);
                if (!im) {
                    im = new Image();
                    this.animalImgCache.set(url, im);
                    im.src = url;
                }
                const ready = im;
                const commitHullImg = (imgEl: HTMLImageElement) => {
                    if (typeof imgEl.decode === 'function') {
                        imgEl.decode().catch(() => {}).finally(() => { na.img = imgEl; });
                    } else {
                        na.img = imgEl;
                    }
                };
                const applyReadyHull = (hullImg: HTMLImageElement) => {
                    if (!isTrade || !needsSail(species)) {
                        commitHullImg(hullImg);
                        return;
                    }
                    const deltas = getSailDeltas(species);
                    if (!deltas || deltas.length === 0) {
                        commitHullImg(hullImg);
                        return;
                    }
                    const deStyle = this.buildingStyleFor(1);
                    const rawGroup = (deStyle && DE_STYLE_TO_SAIL_GROUP[deStyle]) || 'west';
                    const sailGroup = species === 'TRADE_COG' ? 'west' : (species === 'TRANSPORT_SHIP' && rawGroup === 'meso' ? 'medi' : rawGroup);
                    void Promise.all(deltas.map(dl => loadSailPartAsync(getSailPartDir(dl.part, sailGroup)))).then((parts) => {
                        const fw = finalMeta.box_w;
                        const fh = finalMeta.box_h;
                        const hx = finalMeta.anchor_x;
                        const hy = finalMeta.anchor_y;
                        let minX = -hx, maxX = fw - hx, minY = -hy, maxY = fh - hy;
                        const layers: { img: HTMLImageElement; ox: number; oy: number; w: number; h: number }[] = [];
                        for (let i = 0; i < deltas.length; i++) {
                            const part = parts[i];
                            if (!part) continue;
                            const sm = part.dirs[String(dirNum)];
                            const simg = part.imgs[dirNum];
                            if (!sm || !simg || !simg.complete || simg.naturalWidth === 0) continue;
                            const ox = -sm.hx;
                            const oy = -sm.hy + deltas[i].oy;
                            minX = Math.min(minX, ox);
                            maxX = Math.max(maxX, ox + sm.fw);
                            minY = Math.min(minY, oy);
                            maxY = Math.max(maxY, oy + sm.fh);
                            layers.push({ img: simg, ox, oy, w: sm.fw, h: sm.fh });
                        }
                        if (layers.length === 0) {
                            na.img = hullImg;
                            return;
                        }
                        const cw = Math.max(1, Math.round(maxX - minX));
                        const ch = Math.max(1, Math.round(maxY - minY));
                        const newHx = -minX;
                        const newHy = -minY;
                        const cv = document.createElement('canvas');
                        cv.width = cw;
                        cv.height = ch;
                        const cctx = cv.getContext('2d');
                        if (cctx) {
                            cctx.drawImage(hullImg, 0, 0, fw, fh, newHx - hx, newHy - hy, fw, fh);
                            for (const sl of layers) {
                                cctx.drawImage(sl.img, newHx + sl.ox, newHy + sl.oy, sl.w, sl.h);
                            }
                        }
                        na.meta = {
                            ...finalMeta,
                            box_w: cw,
                            box_h: ch,
                            anchor_x: newHx,
                            anchor_y: newHy,
                        };
                        const outImg = new Image();
                        outImg.onload = () => { na.img = outImg; };
                        outImg.src = cv.toDataURL();
                    });
                };
                if (ready.complete && ready.naturalWidth > 0) applyReadyHull(ready);
                else ready.addEventListener('load', () => { applyReadyHull(ready); }, { once: true });
            });
        } else {
            const im = new Image();
            im.onload = () => {
                // 🔴 [2026-11-04 主人令「道路应该在尸体下方，应该和地图融合，有渐变。」]
                //    DECAL_PATH_1~4 原始贴图为硬边深褐泥条；加载时离屏做高斯边缘羽化 + 椭圆径向渐隐遮罩，
                //    使道路两侧与两端平滑渐隐融入地表草地/沙地/雪地，不再有生硬切边。
                if (/^DECAL_PATH_\d+$/.test(name) && im.naturalWidth > 0 && im.naturalHeight > 0) {
                    const w = im.naturalWidth, h = im.naturalHeight;
                    const cv = document.createElement('canvas');
                    cv.width = w;
                    cv.height = h;
                    const ctx = cv.getContext('2d');
                    const maskCv = document.createElement('canvas');
                    maskCv.width = w;
                    maskCv.height = h;
                    const mctx = maskCv.getContext('2d');
                    if (ctx && mctx) {
                        ctx.drawImage(im, 0, 0);
                        // 1) 轮廓高斯模糊内缩羽化：消除原始贴图外沿 1px 硬切锯齿，让路沿与地表平滑过渡
                        mctx.filter = 'blur(7px)';
                        mctx.drawImage(im, 0, 0);
                        mctx.filter = 'none';
                        ctx.globalCompositeOperation = 'destination-in';
                        ctx.drawImage(maskCv, 0, 0);
                        ctx.drawImage(maskCv, 0, 0);
                        // 2) 椭圆径向渐变遮罩：中心半透明透出底层草地肌理，两端平滑渐隐至 0
                        mctx.clearRect(0, 0, w, h);
                        mctx.save();
                        mctx.translate(w * 0.5, h * 0.5);
                        mctx.scale(w * 0.5, h * 0.5);
                        const grad = mctx.createRadialGradient(0, 0, 0.08, 0, 0, 0.98);
                        grad.addColorStop(0.0, 'rgba(255,255,255,0.58)');
                        grad.addColorStop(0.48, 'rgba(255,255,255,0.44)');
                        grad.addColorStop(0.78, 'rgba(255,255,255,0.18)');
                        grad.addColorStop(1.0, 'rgba(255,255,255,0)');
                        mctx.fillStyle = grad;
                        mctx.fillRect(-1.1, -1.1, 2.2, 2.2);
                        mctx.restore();
                        ctx.drawImage(maskCv, 0, 0);
                        ctx.globalCompositeOperation = 'source-over';
                        (cv as unknown as { complete: boolean }).complete = true;
                        na.img = cv as unknown as HTMLImageElement;
                        return;
                    }
                }
                // 🔴 [2026-11-26 性能优化] 建筑/城墙/奇观/树木贴图先在浏览器后台线程预解码再挂载，避免首帧 drawImage 集中阻塞主线程
                if (typeof im.decode === 'function') {
                    im.decode().catch(() => {}).finally(() => { na.img = im; });
                } else {
                    na.img = im;
                }
            };
            // BATTLEFIELD 素材用 preview.png 单帧（DECAY_* 攻城器械残骸 frames.png 达 480~960 帧超宽 strip，整图 drawImage 会失败）；
            // FENCE_RUBBLE（DE b_scen_fence_rubble）仅 5 帧（500×60px，对应 NE/SE/CORNER/GATE/POST 五向），加载 frames.png 按朝向切片。
            const useFenceStrip = isBattlefield && (name === 'FENCE_RUBBLE' || name === 'BEACHED_WHALE');
            const file = isBattlefield ? (useFenceStrip ? 'frames.png' : 'preview.png') : (isAnim ? 'frames.png' : (isBuilding ? 'preview.png' : 'frames.png'));
            im.src = base + name + '/' + file;
            fetch(base + name + '/_meta.json')
                .then((r) => (r.ok ? r.json() : null))
                .then((m) => { if (m) { if ((isBattlefield && !useFenceStrip) || (isBuilding && !isAnim)) m.frames = 1; na.meta = m as NatureMeta; } })
                .catch(() => {});
        }
    }

    /** DE 级涉水动态交互：涉水士兵移动与落水尸体产生向外扩散淡出的等距椭圆涟漪与水花 */
    renderWadingRipples(ctx: CanvasRenderingContext2D, t: number): void {
        if (!this.useGroundGL || !this.groundLayerGL) return;
        const gl = this.groundLayerGL, W = this.worldCX * 2, H = this.worldCY * 2;
        const isWater = (x: number, y: number) => gl.isWaterAt(x, y, W, H) && !gl.isBridgeAt(x, y, W, H);

        ctx.save();

        // 1. 活人涉水过河：产生双重交错向外荡漾扩散的 2:1 等距椭圆水圈与涉水激浪微光
        for (let i = 0; i < this.men.length; i++) {
            const m = this.men[i];
            if (m.hp <= 0) continue;
            if (!isWater(m.x, m.y)) continue;

            const drawY = m.y - this.elevationLiftAt(m.x, m.y);

            // 双层同心外扩涟漪（放缓扩散周期，水纹更舒缓平滑）
            const cycle1 = (t * 0.65 + (i * 0.17)) % 1.0;
            const cycle2 = (cycle1 + 0.5) % 1.0;

            const r1 = 3 + cycle1 * 14;
            const a1 = (1 - cycle1) * 0.42;
            const r2 = 3 + cycle2 * 14;
            const a2 = (1 - cycle2) * 0.42;

            // 绘制第 1 圈外扩水波
            ctx.lineWidth = 1.6;
            ctx.strokeStyle = `rgba(220, 245, 255, ${a1.toFixed(2)})`;
            ctx.beginPath();
            ctx.ellipse(m.x, drawY + 1, r1, r1 * 0.5, 0, 0, Math.PI * 2);
            ctx.stroke();

            // 绘制第 2 圈外扩水波
            ctx.strokeStyle = `rgba(180, 230, 255, ${a2.toFixed(2)})`;
            ctx.beginPath();
            ctx.ellipse(m.x, drawY + 1, r2, r2 * 0.5, 0, 0, Math.PI * 2);
            ctx.stroke();

            // 脚下涉水微小水花泛光
            ctx.fillStyle = `rgba(255, 255, 255, ${((1 - cycle1) * 0.32).toFixed(2)})`;
            ctx.beginPath();
            ctx.ellipse(m.x, drawY + 2, 2.5, 1.2, 0, 0, Math.PI * 2);
            ctx.fill();
        }

        // 2. 阵亡落水尸体（微弱静水缓波涟漪，同样放缓）
        for (let i = 0; i < Math.min(this.corpses.length, 30); i++) {
            const c = this.corpses[i];
            if (!isWater(c.x, c.y)) continue;

            const drawY = c.y - this.elevationLiftAt(c.x, c.y);
            const cycle = (t * 0.35 + (i * 0.25)) % 1.0;
            const r = 5 + cycle * 10;
            const a = (1 - cycle) * 0.25;

            ctx.lineWidth = 1.2;
            ctx.strokeStyle = `rgba(200, 235, 255, ${a.toFixed(2)})`;
            ctx.beginPath();
            ctx.ellipse(c.x, drawY, r, r * 0.5, 0, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.restore();
    }

    /** 画单个装饰精灵（按 anchor 对齐树基/岩心，支持水平翻转） */
    /** 战略地图同款「建筑脚下地基底图」贴图：按城型取（与 TerritorySystem 逐一对应）。毡帐营地（YURT）无地基。 */
    private cityPlazaTile(): string | null {
        if (this.buildingStyleFor(1) === 'YURT') return null;
        switch (this.defenderCityType) {
            case 'stockade': return 'pm1_plaza';
            case 'small_city': return 'sr2_plaza';
            case 'medium_city': return 'rd2_plaza';
            case 'big_city': return 'rd1_plaza';
            case 'pass': return 'rck_plaza';
            default: return null;
        }
    }
    private plazaImgs: Record<string, HTMLImageElement> = {};

    /** 🔴 [2026-10-11 主人「底图让战略地图和战术地图一致」] 新战术模式（WebGL 地面）里，守方每栋建筑脚下垫战略地图同款
     *  `*_plaza.png` 地基底图：宽 = 建筑宽 × 2.3、高 = 宽 × 0.58，与建筑同中心（同 TerritorySystem 的 bGroundW / bGroundH）。 */
    drawCityPlazas(ctx: CanvasRenderingContext2D): void {
        if (this.battleType !== 'siege' || this.deCity) return;   // 战略同款城池自带地基层
        const tile = this.cityPlazaTile();
        if (!tile) return;
        let img = this.plazaImgs[tile];
        if (!img) { img = new Image(); img.src = '/SUCAI_TERRAIN/' + tile + '.png'; this.plazaImgs[tile] = img; }
        if (!img.complete || !img.naturalWidth) return;
        const spawns = this.spawns.filter((sp) => sp.f === 1 && !sp.commander);
        const used = new Set<DecorSprite>();
        for (const sp of spawns) {
            let best: DecorSprite | null = null, bestD = 60 * 60;
            for (const d of this.decorSprites) {
                if (used.has(d) || !d.asset.startsWith('BUILDING:') || /GATE|TOWER|WALL/.test(d.asset)) continue;
                const dd = (d.x - sp.x) ** 2 + (d.y - sp.y) ** 2;
                if (dd < bestD) { bestD = dd; best = d; }
            }
            if (!best) continue;
            used.add(best);
            const na = this.natureCache[best.asset];
            if (!na || !na.meta) continue;
            const k = best.scale ?? 1;
            const bW = na.meta.box_w * k;
            const cx = best.x - na.meta.anchor_x * k * (best.flip ? -1 : 1) + (best.flip ? -1 : 1) * bW / 2;
            const cy = best.y - na.meta.anchor_y * k + na.meta.box_h * k / 2 - this.elevationLiftAt(best.x, best.y);
            const gw = bW * 2.3, gh = gw * 0.58;
            ctx.drawImage(img, cx - gw / 2, cy - gh / 2, gw, gh);
        }
    }

    drawDecorSprite(g: CanvasRenderingContext2D, s: DecorSprite, drawY: number, building?: WarBuilding): void {
        const na = this.natureCache[s.asset];
        if (!na || !na.img || !(na.img.complete || na.img instanceof HTMLCanvasElement) || !na.meta) return;
        const m = na.meta;
        // 🔴 建筑/城门倒塌动画：collapse 状态存在时按 t/dur 推进帧（播完由 step 切 rubble、清状态）。
        //    AoE2 DE 素材中，民房(HOUSE)等建筑包含 3 种造型变体（每个变体 100 帧，共 300 帧）。
        //    战场建筑平时显示款式 0（变体 0）；倒塌时若拿 300 帧推进，会导致同一栋房子在 8 秒内连续「塌了又复原」3 遍，
        //    且播放速度异常加快 3 倍，末帧更会超 64K/32K 纹理采样上限。
        //    因此多变体建筑倒塌动画按单变体 100 帧播放，平滑过渡并完美衔接切入第 0 帧残骸。
        let fr: number;
        if (s.collapse) {
            const p = Math.min(1, s.collapse.t / s.collapse.dur);
            const animFrames = m.frames >= 200 ? 100 : m.frames;
            fr = Math.min(animFrames - 1, Math.floor(p * animFrames));
        } else if ((s.asset.startsWith('ANIMAL:') || s.asset.startsWith('TRADE:')) && m.frames > 1) {
            // 🔴 [2026-10-13 主人令「动物要会动」]
            //    动物（鹿/狼/野猪/猛兽/牛羊/飞鸟等）与受惊奔逃的牛车/马车/货郎按 DE 原生节奏推进动作帧，
            //    叠加 s.frame 随机相位避免群体动物机械同步；其他植物/岩石/建筑保持静态。
            // 🔴 [2026-10-15 主人令「加快移动频率」] 移动（walk/run/move）帧率提到 24fps 匹配提速后的奔跑，
            //    idle 仍按 15fps（吃草/甩尾慢节奏）。
            // 🔴 2026-10-31 主人报「尼斯湖水怪动作太快」：素材是**降采样**的（DE 原生 180 帧 → 每 2 帧抽 1 存 90 帧），
            //    直接按 15fps 播等于 2 倍速，所以按 frames/src_frames 把速度还原成 DE 原速
            //    （水怪 90/180 → 7.5fps，一个完整的浮出—巡游—下潜循环 12 秒，与 DE 一致）。
            // 🔴 2026-10-31 主人问「尼斯湖水怪的动画帧数对吗」：降采样素材**走动/游动也不许走 24fps 那条加速规则**，
            //    否则同一套帧在 walk/run 下变成 12fps（循环 7.5 秒，比 DE 快 1.6 倍）——一律 15fps × 降采样比。
            const act = s.asset.split('/')[1]?.split('_')[0];
            const srcFrames = m.src_frames ?? m.frames;
            const downsampled = srcFrames > m.frames;
            const baseFps = downsampled ? 15 : ((act === 'walk' || act === 'run' || act === 'move') ? 24 : 15);
            const speedFactor = downsampled ? m.frames / srcFrames : 1;
            const fps = baseFps * speedFactor;
            fr = Math.floor(this.battleSec * fps + s.frame) % m.frames;
        } else if (s.asset.startsWith('RESOURCE:') && /FISH|TURTLES|DOLPHIN|WHALE/.test(s.asset) && m.frames > 1) {
            // 🔴 [2026-10-30] 水生资源（近岸鱼群跃水 / 海龟游弋 / 海豚与巨鲸巡游）按 DE 15fps 循环播放，s.frame 作随机相位
            fr = Math.floor(this.battleSec * 15 + s.frame) % m.frames;
        } else if (s.asset === 'JUNGLE' && m.frames === 39) {
            // DE n_tree_jungle 条带 0..20 与 24..26 帧为林下低矮蕨丛/树桩，21..23 与 27..38 共 15 帧为高大热带乔木
            const idx = Math.abs(s.frame) % 15;
            fr = idx < 3 ? (21 + idx) : (24 + idx);
        } else if (s.asset === 'RAINFOREST' && m.frames === 69) {
            // DE n_tree_rainforest 条带 0..20 与 24..26 帧为低矮灌丛/树桩，21..23 与 27..68 共 45 帧为高大雨林乔木
            const idx = Math.abs(s.frame) % 45;
            fr = idx < 3 ? (21 + idx) : (24 + idx);
        } else {
            fr = m.frames > 0 ? (s.frame % m.frames) : 0;
        }
        const sw = m.box_w, sh = m.box_h;
        // 多行网格素材（_meta.cols，如 BOX_TURTLES 30×6）按行列取帧；其余单行横条 cols 缺省 → sy = 0，与原逻辑逐像素一致
        const gridCols = (m as { cols?: number }).cols ?? 0;
        const sx = gridCols > 0 ? (fr % gridCols) * sw : fr * sw;
        const sy = gridCols > 0 ? Math.floor(fr / gridCols) * sh : 0;
        // scale 未设置 = 原尺寸原路径（其余装饰逐像素不变）；设置时尺寸与锚点等比缩放，脚点仍落在 (s.x, drawY)
        const k = s.scale ?? 1;
        const bld = building && !s.collapse && !s.destroyed && !s.asset.includes('_RUBBLE') ? building : undefined;
        // 🔴 [2026-10-16 主人令「攻城武器，打栅栏？和打城墙说75%，50%，25%就可以通行，一致吗？有残垣断壁的感觉吗？」「请执行」]
        //    木栅栏 / 强木栅栏 / 篱笆在受损或 75%/50%/25% 破口时，垫碎木/碎石底座并按 4 竖条参差截断上部桩尖，呈现高低犬牙交错的断桩残垣。
        let woodKeepH = 1;
        let woodEffRatio = bld && bld.maxHp > 0 ? (bld.hp / bld.maxHp) : 1;
        if (bld && bld.key === 'WOOD_WALL') {
            if (s.obstructionDisabled) woodEffRatio = this.wallBreachRatio(bld);
            if (woodEffRatio <= 0.25) woodKeepH = 0.34;
            else if (woodEffRatio <= 0.50) woodKeepH = 0.54;
            else if (woodEffRatio <= 0.75) woodKeepH = 0.76;
        }
        if (woodKeepH < 1) {
            const isFence = s.asset.includes('FENCE');
            const rubKey = isFence ? 'BATTLEFIELD:FENCE_RUBBLE' : 'BUILDINGANIM:FOUNDATION_1X1_RUBBLE';
            const rubNa = this.natureCache[rubKey];
            if (rubNa?.img?.complete && rubNa.meta) {
                const rm = rubNa.meta;
                const rFr = isFence ? (s.asset.includes('CORNER') ? 2 : (s.asset.includes('POST') || s.asset.endsWith('_N')) ? 4 : s.asset.endsWith('_SE') ? 1 : 0) : 0;
                g.drawImage(rubNa.img, (rFr % Math.max(1, rm.frames)) * rm.box_w, 0, rm.box_w, rm.box_h, s.x - rm.anchor_x * k, drawY - rm.anchor_y * k, rm.box_w * k, rm.box_h * k);
            }
            const jag = [-0.09, 0.07, -0.06, 0.08] as const;
            g.save();
            g.translate(s.x, drawY);
            g.scale(s.flip ? -k : k, k);
            for (let i = 0; i < 4; i++) {
                const x0 = Math.round((sw * i) / 4);
                const x1 = Math.round((sw * (i + 1)) / 4);
                const sliceW = x1 - x0;
                if (sliceW <= 0) continue;
                const kH = Math.max(0.20, Math.min(0.92, woodKeepH + jag[i]));
                const cropY = Math.max(0, Math.min(m.anchor_y - 4, Math.round(m.anchor_y * (1 - kH))));
                g.drawImage(na.img, sx + x0, cropY, sliceW, sh - cropY, -m.anchor_x + x0, -m.anchor_y + cropY, sliceW, sh - cropY);
            }
            g.restore();
        } else if (s.flip) {
            g.save();
            g.translate(s.x, drawY);
            g.scale(-k, k);
            g.drawImage(na.img, sx, sy, sw, sh, -m.anchor_x, -m.anchor_y, sw, sh);
            g.restore();
        } else if (k !== 1) {
            g.drawImage(na.img, sx, sy, sw, sh, s.x - m.anchor_x * k, drawY - m.anchor_y * k, sw * k, sh * k);
        } else {
            g.drawImage(na.img, sx, sy, sw, sh, s.x - m.anchor_x, drawY - m.anchor_y, sw, sh);
        }
        // 🔴 [2026-10-15 严格复刻 DE empires2_x2_p1.dat damage_graphics + particles/fire_*.json]
        //    1) 尺寸：DE fire_*.json 统一规定 "Scale": 0.5（图集为 2× 分辨率），故按 fk = 0.5 * k 绘制；
        //    2) 速度：DE fire_*.json 统一规定 "ImageCount": 60, "Duration1": 2.9, "Duration2": 3.1（60 帧播 3.0 秒 ≈ 20fps）；
        //    3) 档位与坐标：按 DE empires2_x2_p1.dat 各建筑 damage_graphics (apply_mode=0) 实测 deltas 偏移 (ox, oy) 挂在建筑锚点 (s.x, drawY) 上：
        //       Damage1(掉血≥25%) 全为小火 Fire Small；Damage2(掉血≥50%) 升级为中火 Fire Medium；Damage3(掉血≥75%) 加入大火 Fire Large。
        if (bld) {
            const isFence = s.asset.includes('FENCE');
            const fireRatio = (bld.key === 'WOOD_WALL' && s.obstructionDisabled)
                ? (isFence ? 1 : (woodEffRatio >= 0.50 ? woodEffRatio : 1))
                : (bld.hp > 0 ? bld.hp / bld.maxHp : 1);
            if (fireRatio > 0 && fireRatio <= 0.75) {
                const tierIdx = fireRatio <= 0.25 ? 2 : (fireRatio <= 0.50 ? 1 : 0);
                const bName = bld.bld?.name ?? s.asset;
                let kind = (bld.key === 'STONE_GATE' && !isFence) ? 'GATE' : ((bld.key === 'WOOD_WALL' || isFence) ? 'OUTPOST' : 'HOUSE');
                if (bld.bld) {
                    for (const kName of ['CASTLE', 'WONDER', 'ARCHERY_RANGE', 'SIEGE_WORKSHOP', 'TOWN_CENTER', 'BARRACKS', 'BLACKSMITH', 'UNIVERSITY', 'MONASTERY', 'MARKET', 'STABLE', 'MILL', 'TOWER', 'OUTPOST']) {
                        if (bName.includes(kName)) { kind = kName; break; }
                    }
                }
                const deltas = (DE_FIRE_DELTAS[kind] ?? DE_FIRE_DELTAS.HOUSE)[tierIdx];
                // DE fire_*.json: Scale = 0.5；StartMode = "Fade", StartDuration = 0.75
                const fk = 0.5 * k;
                const dropY = woodKeepH < 1 ? Math.round((1 - woodKeepH) * 18) : 0;
                const seed = Math.abs(Math.round(s.x * 7 + s.y * 13));
                const fadeIn = bld.hitAt !== undefined ? Math.min(1, (this.battleSec - bld.hitAt) / 0.75) : 1;
                if (fadeIn < 0.99) { g.save(); g.globalAlpha *= Math.max(0.05, fadeIn); }
                for (let i = 0; i < deltas.length; i++) {
                    const [fxKey, ox, oy] = deltas[i];
                    const fx = this.fxBank[fxKey]?.dirs[0];
                    if (!fx?.img || !fx.fw || !fx.n) continue;
                    const fxX = s.x + (s.flip ? -ox : ox) * k;
                    const fxY = drawY + (oy + dropY) * k;
                    // DE Duration1=2.9 ~ Duration2=3.1s 播 60 帧 ⇒ 约 19.3 ~ 20.7 fps，完整一轮循环 3.0 秒
                    const rate = 19.3 + (i % 3) * 0.7;
                    const fr = Math.floor(this.battleSec * rate + i * 11 + (seed % 60)) % fx.n;
                    g.drawImage(fx.img, fr * fx.fw, 0, fx.fw, fx.fh, fxX - fx.hx * fk, fxY - fx.hy * fk, fx.fw * fk, fx.fh * fk);
                }
                if (fadeIn < 0.99) g.restore();
            }
        }
    }

    // ── 素材：按需加载 + 去绿幕 + 染色（同 __war.html / 主游戏启动管线）──
    // ── 抠绿 Worker（主线程零阻塞，见 DechromaWorker）──
    private dechromaWorker: Worker | null = null;
    private dechromaMsgId = 0;
    private dechromaCallbacks: Map<number, (dataUrl: string) => void> = new Map();

    /** 懒建抠绿 Worker。 */
    private ensureDechromaWorker(): Worker {
        if (this.dechromaWorker) return this.dechromaWorker;
        const w = new DechromaWorker();
        w.onmessage = (e: MessageEvent<{ id: number; dataUrl: string }>) => {
            const { id, dataUrl } = e.data;
            const cb = this.dechromaCallbacks.get(id);
            if (cb) {
                this.dechromaCallbacks.delete(id);
                cb(dataUrl);
            }
        };
        this.dechromaWorker = w;
        return w;
    }

    /** 抠绿 → dataUrl，全程在 Worker 里做（getImageData 回读 + 逐像素 + PNG 编码），主线程不阻塞。失败返回空串。 */
    private dechromaToDataUrl(img: HTMLImageElement): Promise<string> {
        return createImageBitmap(img)
            .then((bitmap) => {
                const worker = this.ensureDechromaWorker();
                const id = this.dechromaMsgId++;
                return new Promise<string>((resolve) => {
                    this.dechromaCallbacks.set(id, resolve);
                    worker.postMessage({ id, bitmap }, [bitmap]);
                });
            })
            .catch(() => '');
    }

    /** 读 AoE2 DE 素材的 `_meta.json`（帧数 + 每方向 box 尺寸/hotspot 偏移），映射到 slot。 */
    private async loadDynMeta(dir: string): Promise<{ dyn: NonNullable<WarBank['dyn']>; frames: Record<string, number>; dur: Record<string, number> } | null> {
        // 命中缓存直接返回拷贝（见 dynMetaCache 头注：静态数据，跨战斗有效；拷贝防被调用方写污染）
        const cached = this.dynMetaCache.get(dir);
        if (cached) return { dyn: { ...cached.dyn }, frames: { ...cached.frames }, dur: { ...cached.dur } };
        try {
            const res = await fetch(`${dir}_meta.json`);
            if (!res.ok) return null;
            const meta: any = await res.json();
            const dyn: NonNullable<WarBank['dyn']> = {};
            const frames: Record<string, number> = {};
            const dur: Record<string, number> = {};
            // _meta.json 的 action 键 → slot；melee/charge 复用 attack 的元数据。
            const map: Record<string, string[]> = {
                idle: ['idle'], move: ['move'], attack: ['atk', 'melee', 'charge'], death: ['die'],
            };
            for (const [act, slots] of Object.entries(map)) {
                if (!meta[act]) continue;
                for (const slot of slots) {
                    dyn[slot] = meta[act].dirs;
                    frames[slot] = meta[act].frames;
                    if (typeof meta[act].dur === 'number') dur[slot] = meta[act].dur;
                }
            }
            this.dynMetaCache.set(dir, { dyn, frames, dur });   // 只缓存成功结果，失败留给下次重试
            return { dyn: { ...dyn }, frames: { ...frames }, dur: { ...dur } };
        } catch { return null; }
    }

    private preserveCompletedBank(): void {
        // 仍有在途帧或延后动作时绝不入缓存：否则下一场会把“半套素材”误判为已经齐全。
        if (!this.assetsReadyOnce || this.pending !== 0 || this.deferredAssetLoads.length !== 0) return;
        if (Object.keys(this.bank).length === 0) return;
        this.completedBankCache = {
            // 与 start() 里的 bankCacheKey 同口径：按**显示势力**（panshu 占位侧按主将势力染色）
            key: [this.displayFaction(0), this.displayFaction(1)].join('|'),
            bank: this.bank,
            sides: this.bankSides,
        };
    }

    private ensureType(key: string, side: 0 | 1): void {
        // 只准备实际出场方的染色；同兵种出现在双方时分别补齐，共享原图和元数据。
        let sides = this.bankSides.get(key);
        if (sides?.has(side)) return;
        if (!sides) { sides = new Set(); this.bankSides.set(key, sides); }
        sides.add(side);
        const gen = this.assetGen;
        const faction = this.displayFaction(side);
        try {
            const assets = (SPRITE_PATHS.UNIT_ASSETS as Record<string, any>)[key];
            if (!assets) { this.bank[key] = { realMelee: false, noAttackAnim: false, fh: 84, isDE: false, frames: {}, sets: { move: [[], []], atk: [[], []], die: [[], []], melee: [[], []], charge: [[], []], idle: [[], []] } }; return; }
            const existing = this.bank[key];
            const b: WarBank = existing ?? { realMelee: false, noAttackAnim: false, fh: 84, isDE: false, frames: {}, sets: { move: [[], []], atk: [[], []], die: [[], []], melee: [[], []], charge: [[], []], idle: [[], []] } };
            // 🔴 AoE2 DE 动态帧框：读 `_meta.json`（帧数 + hotspot 偏移），渲染走 hotspot 对齐。
            const _firstUrl: string = (assets.MOVE?.[0] ?? assets.ATTACK?.[0] ?? assets.IDLE?.[0] ?? assets.DEATH?.[0] ?? '') as string;
            const isDE = _firstUrl.includes('/SUCAI/') || DE_DYN_DIRS.some(dir => _firstUrl.includes(dir));
            b.isDE = isDE;
            if (isDE && !existing) {
                const dir = _firstUrl.substring(0, _firstUrl.lastIndexOf('/') + 1);
                this.pending++;
                this.loadDynMeta(dir).then(meta => {
                    if (gen !== this.assetGen) return;
                    if (meta) { b.dyn = meta.dyn; Object.assign(b.frames, meta.frames); b.dur = meta.dur; }
                }).finally(() => { if (gen === this.assetGen) this.pending--; });
            }
            const ranged = RANGED_TYPES.has(key);
            // 远程：atk = SHOOT（射击 +40），melee = ATTACK（近战 +8）；近战/骑兵：atk = ATTACK
            // 冲锋组：**象兵 637-644 / 弓骑 688-695**（2026-08-11 主人口述）。
            // 🔴 冲锋属于「进攻的一种」，所以攻击时在**攻击帧和冲锋帧之间来回切**，
            //    不是拿它当赶路动画（我一度把突骑赶路改成冲锋，被主人纠正）。
            const atkUrls = ranged ? (assets.SHOOT ?? assets.ATTACK ?? []) : (assets.ATTACK ?? []);
            const meleeUrls = ranged ? (assets.ATTACK ?? []) : [];
            // 两套图完全一样 = 没有真正的近战动作（DE 素材普遍如此），贴脸时就别切姿态掐弹丸
            b.realMelee = meleeUrls.length > 0 && meleeUrls.join('|') !== atkUrls.join('|');
            // 没有攻击动作的兵种（攻击帧与待命帧字节相同），清单由离线扫描生成，见 NO_ATTACK_ANIM
            b.noAttackAnim = NO_ATTACK_ANIM.has(key);
            const groups: [string, string[]][] = [
                ['move', assets.MOVE ?? []],
                ['atk', atkUrls],
                ['melee', meleeUrls],
                ['die', assets.DEATH ?? []],
                ['charge', assets.CHARGE ?? []],
                // 待命帧：战斗结束后的 5 秒残局用（全军待命，见 beginLinger）
                ['idle', assets.IDLE ?? []],
            ];
            for (const [slot, urls] of groups) {
                if (!urls.length) continue;
                for (let d = 0; d < 8; d++) {
                    const url = urls[d % urls.length];
                    if (!url) continue;
                    // 🔴 [2026-10-24] 开场那轮只为 move/atk 冻画面（见下面长注释）；**开战之后**才补载的
                    //    兵种（并战·夺兵倒戈来的敌方兵种就是这种）全套都按优先加载：本场的 deferred 补载
                    //    队列可能有几百帧，排在队尾的话倒戈兵站桩用的 idle 帧十几秒都不到位 —— 人一直画不出来。
                    const blocking = slot === 'move' || slot === 'atk' || this.assetsReadyOnce;
                    const inc = blocking ? 1 : 0;
                    /**
                     * 🔴 [2026-08-26 按标准「游戏合理」修·进场冻 7 秒] 只有**开场立刻要用**的
                     *    动作组才计入 pending。`pending > 0` 期间 tick() 整个 return（不推进不渲染），
                     *    探针实测 assetsReady 中位 7.3s / p90 20s —— 那就是进战斗「卡一下」。
                     *    开场画面只需要 move（列阵行军）和 atk（接敌出手）：
                     *      · die   第一个人倒下要几秒后
                     *      · melee 远程被贴身才用、charge 冲锋接敌才用
                     *      · idle  残局待命，30 秒后才可能出现
                     *    这四组照常异步加载，只是不再冻住画面（等它们到位的时间远短于用到它们的时间）。
                     *    ⚠️ 别把 move/atk 也移出去 —— 那才会出现「兵没图不显示」。
                     */
                    const gen = this.assetGen;
                    this.pending += inc;
                    // 🔴 [2026-08-30] 取图统一走 ensureCleanImage：缓存命中 / 正在加载 / 全新加载
                    //    三条路合一，**同一个 url 全场只加载+抠绿+解码一次**（见该函数注释）。
                    // DE 素材（isDE）跳过抠绿：判据在透明 PNG 上恒不命中，纯浪费（见 ensureCleanImage 注释）
                    const load = () => { void ensureCleanImage(url, isDE ? null : (img) => this.dechromaToDataUrl(img), blocking).then((clean) => {
                        if (!clean || gen !== this.assetGen) return;
                        // DE 动态帧框：帧数/hotspot 已由 loadDynMeta 的 _meta.json 填好，这里不再从宽高推（非正方形 box 会算错）。
                        if (!isDE) {
                            b.fh = clean.naturalHeight;
                            // [2026-08-15 全帧修复] 帧数 = 宽/高（每帧正方形），各动作独立：
                            //   S10DB 横排 8 帧不变；AoE2 武士/弓手 30~60 帧也正确切。
                            b.frames[slot] = clean.naturalWidth / clean.naturalHeight;
                        }
                        // 染色走 SpriteTinter 共用算法，后台线程处理像素并返回可直接绘制的位图：
                        // 🔴 不能自己「盖一层半透明势力色」——那会把贴图洗白、和素材底色混成脏色
                        //    （主人 2026-08-11 截图实锤「色不正」，一军发紫一军发黄）。
                        // SpriteTinter 限制在途位图数量，避免大批素材同时复制占满内存。
                        return SpriteTinter.getTintedSpriteReady(clean, faction, blocking).then((tinted) => {
                            if (gen !== this.assetGen) return;
                            b.sets[slot][side][d] = tinted;
                        }).catch((e) => {
                            if (gen !== this.assetGen) return;
                            b.sets[slot][side][d] = clean;
                            console.warn('[Scene13WarLayer] 染色失败（回退原图）:', key, slot, d, e);
                        });
                    }).catch((e) => {
                        console.warn('[Scene13WarLayer] 素材准备失败（回退空帧）:', key, slot, d, e);
                    }).finally(() => {
                        // 🔴 pending 只减一次、且**任何**失败路径都要减：漏减 → tick 永久卡在
                        //    `pending > 0` → 演出冻结、战斗面板数字不动（2026-08-11 实锤过）。
                        //    但跨场的回调不许减（见 assetGen）：那一场的 pending 早已整体清零。
                        if (gen === this.assetGen) this.pending -= inc;
                    }); };
                    // 后用动作等开场素材齐全再加载，避免网络连接被死亡/残局动作占满。
                    if (blocking || this.assetsReadyOnce) load();
                    else this.deferredAssetLoads.push(load);
                }
            }
            this.bank[key] = b;
        } catch (e) {
            console.warn('[Scene13WarLayer] 素材加载失败（回退空帧）:', key, e);
            this.bank[key] = { realMelee: false, noAttackAnim: false, fh: 84, isDE: false, frames: {}, sets: { move: [[], []], atk: [[], []], die: [[], []], melee: [[], []], charge: [[], []], idle: [[], []] } };
        }
    }

    /** 读 DE 抛射物 `_meta.json`（帧数 + 帧框 + hotspot）。 */
    private async loadProjMeta(dir: string): Promise<{ frames: number; box_w: number; box_h: number; anchor_x: number; anchor_y: number } | null> {
        // 同 loadDynMeta：静态数据跨战斗缓存（投射物与特效都走这里）。返回拷贝，调用方只读数值也不留隐患。
        const cached = this.projMetaCache.get(dir);
        if (cached) return { ...cached };
        try {
            const res = await fetch(`${dir}_meta.json`);
            if (!res.ok) return null;
            const meta = await res.json();
            if (meta && typeof meta.frames === 'number') this.projMetaCache.set(dir, meta);
            return meta;
        } catch { return null; }
    }

    /** 按需加载 DE 抛射物素材（透明底 fly_0.png，不抠绿不染色——箭/标枪/飞斧 DE 里无玩家色）。 */
    ensureProj(key: string): void {
        if (key === 'PROJ_MAGIC' || this.projBank[key]) return;
        // 抛射物素材目录：投石索 PROJ_SLING 已提取真实小石弹素材（2026-08-18，此前误复用大炮弹 PROJ_BALL）
        const dir = `/SUCAI/${PROJ_ASSET_KEY[key] ?? key}/`;
        // 占位先立（img=null），防同一 key 重复加载；渲染时 img 未就绪就跳过不画。
        this.projBank[key] = { img: null, n: 8, fw: 0, fh: 0, hx: 0, hy: 0 };
        this.pending++;
        this.loadProjMeta(dir).then(meta => {
            if (meta) {
                this.projBank[key].n = meta.frames;
                this.projBank[key].fw = meta.box_w;
                this.projBank[key].fh = meta.box_h;
                this.projBank[key].hx = meta.anchor_x;
                this.projBank[key].hy = meta.anchor_y;
            }
            const im = new Image();
            im.onload = () => { this.projBank[key].img = im; this.pending--; };
            im.onerror = () => { this.pending--; };
            im.src = `${dir}fly_0.png`;
        }).catch(() => { this.pending--; });
    }

    /** 按需加载 DE 攻击特效（单组 1 向 / 炮口焰 8 向，各方向 box/anchor 独立）。 */
    ensureFx(type: string): void {
        if (this.fxBank[type]) return;
        const cfg = FX_CFG[type];
        if (!cfg) return;
        const asset: FxAsset = { dirs: [] };
        this.fxBank[type] = asset;   // 占位先立，防同一 type 重复加载
        const base = `/SUCAI_FX/${cfg.path}/`;
        for (let d = 0; d < cfg.dirs; d++) {
            const sub = cfg.dirs > 1 ? `dir${String(d).padStart(2, '0')}/` : '';
            const fd: FxDir = { img: null, n: 0, fw: 0, fh: 0, hx: 0, hy: 0 };
            asset.dirs.push(fd);
            this.pending++;
            this.loadProjMeta(`${base}${sub}`).then(meta => {
                if (meta) {
                    fd.n = meta.frames; fd.fw = meta.box_w; fd.fh = meta.box_h;
                    fd.hx = meta.anchor_x; fd.hy = meta.anchor_y;
                }
                const im = new Image();
                im.onload = () => { fd.img = im; this.pending--; };
                im.onerror = () => { this.pending--; };
                im.src = `${base}${sub}fly_0.png`;
            }).catch(() => { this.pending--; });
        }
    }

    /** 生成一次性 DE 攻击特效（爆炸/炮口焰），独立生命周期，不挂兵相位。 */
    private spawnFx(type: string, x: number, y: number, dir: number): void {
        this.ensureFx(type);
        this.fxs.push({
            type, x, y, dir,
            t: 0,
            dur: FX_DUR[type] ?? 0.3,
            scale: FX_SCALE[type] ?? 1,
        });
    }

    /** 爆炸特效：径向对称（单组 1 向），dir 取 0。 */
    private explode(type: 'FX_EXPLOSION' | 'FX_PETARD', x: number, y: number): void {
        this.spawnFx(type, x, y, 0);
        audioManager.play('explosion');
    }

    /** 投石/巨石落地冲击：DE 烟尘碎石飞溅 + 攻城撞击音效（非火药爆炸）。 */
    private siegeImpact(x: number, y: number): void {
        this.spawnFx('FX_TREBUCHET_SMOKE', x, y, 0);
        audioManager.play('siege_impact');
    }

    /** 火器炮口焰：发射瞬间喷出 DE 炮口焰特效（按兵种口径选 MUZZLE_*）+ 开火音效。 */
    private spawnFirearmMuzzle(m: WarMan, ax: number, ay: number): void {
        const type = FIREARM_MUZZLE[m.key] ?? 'FX_MUZZLE_HAND';
        const ang = Math.atan2(ay, ax);
        const ox = m.x + Math.cos(ang) * UNIT_PX * 0.6;
        const oy = m.y + Math.sin(ang) * UNIT_PX * 0.6 - UNIT_PX * 0.4;
        this.spawnFx(type, ox, oy, this.dir8(ax, ay));
        // 音效：火炮（bombard/organ）走低沉炮声，火枪（hand/conq）走清脆枪声（cooldown 节流）
        audioManager.play(type === 'FX_MUZZLE_BOMBARD' || type === 'FX_MUZZLE_ORGAN' ? 'naval_cannon_fire' : 'gun_fire');
    }

    /** 无攻击动画车辆（战车/弩炮）射击尘烟：素色火花，不是火药（射的是箭）。 */
    private muzzleFlash(m: WarMan, ax: number, ay: number, palette?: readonly string[]): void {
        const ang = Math.atan2(ay, ax);
        const ox = m.x + Math.cos(ang) * UNIT_PX * 0.6;
        const oy = m.y + Math.sin(ang) * UNIT_PX * 0.6 - UNIT_PX * 0.4;
        const colors = palette ?? ['#FFF4D0', '#FFD800', '#FF8C00', '#FFFFFF'];
        for (let i = 0; i < 6; i++) {
            const spd = 20 + Math.random() * 40;
            const spread = (Math.random() - 0.5) * 0.8;
            this.sparks.push({
                x: ox, y: oy,
                vx: Math.cos(ang + spread) * spd,
                vy: Math.sin(ang + spread) * spd - 6,
                t: 0,
                dur: 0.10 + Math.random() * 0.14,
                color: colors[(Math.random() * colors.length) | 0],
                size: 1.4 + Math.random() * 1.6,
            });
        }
    }

    /** 火矛手充能喷火（DE 进战先喷）：3 发低精度短程火枪弹 + 矛头火焰喷射。 */
    private fireLanceVolley(m: WarMan, foe: WarMan): void {
        const ax = foe.x - m.x, ay = foe.y - m.y;
        const ad = Math.hypot(ax, ay) || 1;
        const ang = Math.atan2(ay, ax);
        this.ensureProj('PROJ_FIRE_LANCER');
        for (let v = 0; v < FIRE_LANCER_VOLLEY; v++) {
            const spread = (Math.random() - 0.5) * 0.55;   // 低精度散射
            const c = Math.cos(spread), s = Math.sin(spread);
            this.arrows.push({
                x: m.x, y: m.y - UNIT_PX * 0.45,   // 从胸口高度射出
                dx: ax / ad * c - ay / ad * s,
                dy: ax / ad * s + ay / ad * c,
                len: Math.min(ad, 170),            // 短程火枪弹（DE range 4 ≈ 160px）
                t: 0, dur: Math.min(ad, 170) / PROJ_SPEED_PX.PROJ_FIRE_LANCER, f: m.f,
                proj: 'PROJ_FIRE_LANCER',
            });
        }
        // 矛头喷火：DE 火矛炮口焰特效（沿朝向）+ DE 火器与喷火音效
        const ox = m.x + Math.cos(ang) * UNIT_PX * 0.5;
        const oy = m.y + Math.sin(ang) * UNIT_PX * 0.5 - UNIT_PX * 0.45;
        this.spawnFx('FX_MUZZLE_FIRELANCE', ox, oy, this.dir8(ax, ay));
        audioManager.play('gun_fire');
        audioManager.play('flamethrower_fire');
    }

    private dir8(dx: number, dy: number): number {
        let a = Math.atan2(-dy, dx) * 180 / Math.PI;
        a = ((a % 360) + 360) % 360;
        return (9 - Math.floor(((a + 22.5) % 360) / 45)) % 8;
    }

    /**
     * 带迟滞的八向朝向：角度**贴着扇区边界**时不换向。
     *
     * 治的是主人反复报的「颤抖」里属于朝向的那一半：8 个方向每格 45°，
     * 一旦目标方位卡在两格交界（被推挤/目标自己也在动，每帧摆动一两度），
     * 贴图就会在两个朝向之间每帧来回跳。行军分支早有防抖（到达判定 + 只在真的走时才转向），
     * 但 2026-08-17 新加的追击分支没有 —— 追击时目标一直在动，正好长期贴在边界上。
     * 这里留 10° 缓冲：越过边界 10° 以上才真的换朝向。
     */
    private dir8Hyst(cur: number, dx: number, dy: number): number {
        if (dx * dx + dy * dy < 1e-6) return cur;
        const next = this.dir8(dx, dy);
        if (next === cur) return cur;
        // 真实夹角迟滞：8 向每格 45°（半宽 22.5°），需偏离当前朝向中心角超过 36°（越过扇区边界 13.5° 以上）才允许换向
        if (attackArcDeg(cur, dx, dy) < 36) return cur;
        const diff = Math.abs(next - cur);
        if (diff !== 1 && diff !== 7) return next;
        let a = Math.atan2(-dy, dx) * 180 / Math.PI;
        a = ((a % 360) + 360) % 360;
        const off = (a + 22.5) % 45;      // 在本扇区内的位置：0 或 45 都表示正贴边界
        if (off < 14 || off > 31) return cur;
        return next;
    }

    /**
     * 统一控制兵种朝向变更：
     *   1) 冷却锁（dirCd）：每次改变朝向后锁定 minHoldSec，冷却期内不再换向；
     *   2) 前置确认（pendingDir / pendingDirT）：需连续 confirmSec 请求同一新方向才真正转身；
     *   3) 贴墙/受阻微移保护：处于移动状态（st===0）但上一帧实际位移极小（stepMax < 0.45px，被墙或队友顶住）时保持原朝向。
     * 🔴 [2026-11-04 主人报「士兵改变朝向的反应有点慢」] 默认冷却与确认都改为 0（原 0.35s / 0.09s）。
     *    DE 本体 empires2_x2_p1.dat 实读：1360 个活体单位里 1292 个 max_yaw_per_second_moving/stationary = FLT_MAX
     *    （陆军全部转身不限速；只有船 3.927、渔船 7.854、投石机类 1.571 弧度/秒），也没有确认/冷却。
     *    防闪只靠 dir8Hyst 的 36° 角度迟滞（与 10-21 行走分支同口径）。
     */
    private commitManDir(m: WarMan, nextDir: number, dt: number, minHoldSec = 0, confirmSec = 0, standing = false): void {
        if (nextDir === m.dir) {
            m.pendingDir = nextDir;
            m.pendingDirT = 0;
            return;
        }
        if ((m.dirCd ?? 0) > 0) return;
        // 受阻锁向只管「想走却被顶住」的兵；已到位站定的兵（守位、入列对齐领队）本来就不动，必须放行转身
        if (!standing && m.st === 0 && !m.march && m.stepMax !== undefined && m.stepMax < 0.45) return;
        if (confirmSec <= 0) {
            m.dir = nextDir;
            m.dirCd = minHoldSec;
            m.pendingDir = nextDir;
            m.pendingDirT = 0;
            return;
        }
        if (m.pendingDir === nextDir) {
            m.pendingDirT = (m.pendingDirT ?? 0) + dt;
            if (m.pendingDirT >= confirmSec) {
                m.dir = nextDir;
                m.dirCd = minHoldSec;
                m.pendingDirT = 0;
            }
        } else {
            m.pendingDir = nextDir;
            m.pendingDirT = dt;
        }
    }

    private steerManDir(m: WarMan, dx: number, dy: number, dt: number, minHoldSec = 0, confirmSec = 0): void {
        if (dx * dx + dy * dy < 1e-6) return;
        const nextDir = this.dir8Hyst(m.dir, dx, dy);
        this.commitManDir(m, nextDir, dt, minHoldSec, confirmSec);
    }

    /** 对面最近的**还在出兵的**敌口（纵向加权 = 同一路优先）。空口不算——认死空口会让整路兵原地朝前走不转向 */
    private nearestEnemySpawn(s: WarSpawn): WarSpawn | null {
        let best: WarSpawn | null = null, bd = Infinity;
        for (const t of this.spawns) {
            if (t.f === s.f || t.pool <= 0) continue;
            const uF = this.advanceVec[s.f], uS = this.sideVec[s.f], dx = t.x - s.x, dy = t.y - s.y;
            const df = dx * uF.x + dy * uF.y, ds = (dx * uS.x + dy * uS.y) * LANE_W;
            const d = df * df + ds * ds;
            if (d < bd) { bd = d; best = t; }
        }
        return best;
    }

    private spawnTick(dt: number): void {
        const onField = [0, 0];
        // 🔴 [2026-10-20 主人选方案一「按人口分兵」] 场上按人口计（战车/战象 2、炮 3），与下面成批补兵同一口径
        for (const m of this.men) if (m.hp > 0) onField[m.f] += Math.max(1, m.pop ?? 1);

        // 成批补：开局双方各出 500（10 队 × 50 人）；之后一方场上 < 250 才再补 500。
        //   成批补（不是死一个补一个），一方打掉一半才补一波，靠成批的兵反推战线。
        this.batchCd -= dt;
        if (this.batchCd > 0) return;
        // 渐显时长：首波与第二批及后续补兵统一采用 DEPLOY_FADE（2.0s 平滑渐显，避免补兵突兀闪现）
        const fadeDur = DEPLOY_FADE;

        // 每一方独立判断：场上 < 250 才补 500（开局双方 0 → 各补 500，一帧同时出）
        for (let f = 0; f < 2; f++) {
            if (onField[f] >= this.trigger) continue;   // 场上达到本场触发线不补

            const ports = this.spawns.filter(s => s.f === f && s.pool > 0);
            if (!ports.length) continue;
            // 🔴 [2026-11-19] 满编每队 100 模（SIDE_CAP 1000 ÷ 10 队）；按人口分兵，某队兵源用完就停，不挪给别队
            const laneQuota = this.sideCap / SIDE_LANES;
            const batchPop = new Map<WarSpawn, number>();
            for (const s of ports) { s.slotN = 0; batchPop.set(s, 0); }   // 每批重置槽位计数（补兵也排方阵）
            const targetSlotOf = (p: WarSpawn): number => {
                const unitPop = Math.max(1, p.pop);
                const planned = Math.min(p.pool, Math.max(1, Math.floor(laneQuota / unitPop)));
                const pFiles = this.filesOfSide(p.key, p.f);
                const rank1Center = pFiles + Math.floor(pFiles / 2);
                if (planned > rank1Center) return rank1Center;
                return Math.max(0, Math.floor((Math.min(planned, pFiles) - 1) / 2));
            };
            const heroSpawnPort = (!this.heroMan && this.pendingHeroLane >= 0)
                ? ports.find((p) => p.lane === this.pendingHeroLane)
                : undefined;
            const heroTargetSlot = heroSpawnPort ? targetSlotOf(heroSpawnPort) : -1;
            const keeperSpawnPort = (!this.keeperMan && this.pendingKeeperLane >= 0)
                ? ports.find((p) => p.lane === this.pendingKeeperLane)
                : undefined;
            const keeperTargetSlot = keeperSpawnPort ? targetSlotOf(keeperSpawnPort) : -1;

            // 从**所有还有兵的出兵口**一起涌出，不是一个点
            let pi = 0;
            const outsideMen: WarMan[] = [];   // 本批在城外列阵出生的守军（批末按实际站位贴墙校正，见下）
            const canSpawn = (p: WarSpawn): boolean => p.pool > 0 && (batchPop.get(p) ?? 0) + Math.max(1, p.pop) <= laneQuota;
            while (ports.some(canSpawn)) {
                const s = ports[pi % ports.length];
                pi++;
                if (!canSpawn(s)) continue;
                s.pool--;
                batchPop.set(s, (batchPop.get(s) ?? 0) + Math.max(1, s.pop));
                const tgt = this.nearestEnemySpawn(s) ?? this.enemyCen[1 - s.f] ?? this.spawnBases[1 - s.f];
                if (!tgt) break;
                // 本兵终身固定的落点偏移（见 AIM_JITTER）：出生时抽一次，之后 aimAt 的共用坐标都加它
                const jx = (Math.random() - 0.5) * 2 * AIM_JITTER;
                const jy = (Math.random() - 0.5) * 2 * AIM_JITTER;
                // 列阵推进：**所有批次**都按口排方阵（rank=沿 x 纵深、file=沿 y 横列），补兵不再随机散布；
                // 但只有开局那批 march=true 整体平移迁就最慢，补兵 march=false 各自按兵种速度走。
                // 🔴 [2026-08-23 主人定] 攻城战不再列阵行军：开局双方按兵不动（见 holdSiege），
                //    40 秒城墙坍塌后直接各自索敌接战（aimAt/search）；march 列阵只保留给野战。
                // 🔴 [2026-10-11 主人令「我要方阵，不要一条线」] **攻城战也列阵推进**：原为 `&& battleType !== 'siege'`
                //    ⇒ 攻城时每个兵各自扑向城门，十队方阵立刻散成一条横线（主人多张截图实锤）。
                //    现在与野战同款：整队方块推进，到城墙下再散开接战。
                const inMarch = this.deployT > 0;
                // 🔴 [2026-11-06 主人令] 攻方每队的列数按屏幕横向取（每队 10 列 × 5 排 → 攻方 5 列 × 10 排，方阵横向）
                const files = this.filesOfSide(s.key, s.f);
                const slotIdx = s.slotN++;
                const isHeroSlot = heroSpawnPort === s && slotIdx === heroTargetSlot && !this.heroMan && !!this.playerSetup;
                const isKeeperSlot = !isHeroSlot && keeperSpawnPort === s && slotIdx === keeperTargetSlot && !this.keeperMan;
                const isRep = isHeroSlot || isKeeperSlot;
                // 旗手身份出生时定死（勿改成每帧现挑，见 FLAG_EVERY）。代表士兵不挂旗，且不消耗本口旗手计数。
                let bearer = false;
                if (!isRep) {
                    s.spawned++;
                    bearer = (s.spawned % FLAG_EVERY === 0);
                }
                // 横向按体型撑开（战车 44 / 步骑 24）；纵深另设上限 MARCH_SP_DEPTH_MAX，叠车由软推挤自然拉开。
                const sp = marchSpacingOf(s.key);
                // 🔴 [2026-10-12 主人「现在的方阵有问题，是前后长，应该是左右长」「先试A」]
                //    原「行距取列距 2 倍」（2026-10-11）实测（scratch 探针，攻城战弋阳）：方阵纵深 82 / 横向 41，
                //    前后是左右的 2 倍，且同排兵上下叠成竖线、排间露空 ⇒ 看着「一条一条」。改为行距＝列距。
                const spDep = marchDepthSpacingOf(s.key);
                // 🔴 [2026-10-11 主人令「你看看以前的13战术模式是如何排列的」]
                //    旧 13 的排法（`!useFieldPlan` 那条路）就是：**每队 = rank×spDep 行 × slotY 列，
                //    整块贴在出兵口、向后方排开**（`spawnX = s.x ± dep`、`spawnY = s.y + slotY`）。
                //    本人先前给攻城战单独改成「以出兵口为中心」，**偏离了旧 13 口径** ⇒ 已退回，
                //    三种情况（野战 / 攻城 / 退回旧 13）现在**统一用旧 13 的排法**：行号 0 起、向后排。
                const dep = ((slotIdx / files) | 0) * spDep;
                const slotY = ((slotIdx % files) - (files - 1) / 2) * sp;

                const uFwd = this.advanceVec[s.f];
                const uSide = this.sideVec[s.f];
                let spawnX = s.x - uFwd.x * dep + uSide.x * slotY;
                let spawnY = s.y - uFwd.y * dep + uSide.y * slotY;
                // 🔴 [2026-10-14 主人令「第一波直接在城外列阵出生」「最后一排背靠城墙」]
                // 🔴 [2026-10-18 主人令「城门还没破的第二波以后的守军不要动，只原地攻击，不然又出不来，为什么要动？都拥挤再城墙哪里，等城门破了，第二波往后的守军再发起反击」]
                const outsideFirst = s.f === 1 && this.battleType === 'siege' && !!this.deCity && inMarch && s.outFwd !== undefined;
                let faceFwd = uFwd;
                if (outsideFirst) {
                    const B = this.defOutsideBase(), F = B.fwd, S = B.side;   // 阵与最正对攻方的那面墙平行（见 defOutsideBase）
                    faceFwd = F;
                    spawnX = B.x + F.x * s.outFwd! + S.x * s.outSide! - F.x * dep + S.x * slotY;
                    spawnY = B.y + F.y * s.outFwd! + S.y * s.outSide! - F.y * dep + S.y * slotY;
                    this.holdLanes.add(s.lane);
                } else if (s.f === 1 && this.battleType === 'siege' && this.deCity) {
                    [spawnX, spawnY] = this.settleCitySpawn(spawnX, spawnY, isHeroSlot ? this.playerSetup!.heroKey : s.key);   // 城内出生不压墙、不进建筑
                }
                // 🔴 [2026-10-11 主人令] 陆战口径：水/树林/建筑一律可通行 ⇒ 士兵落位不再避水（原三步避水已删）
                const manKey = isHeroSlot ? this.playerSetup!.heroKey : s.key;
                const spawnedMan: WarMan = shapeMan({
                    f: s.f, key: manKey, jx, jy,
                     ...(isRep ? { hero: true } : {}),
                    zid: this.manSeq++,
                    x: spawnX,
                    y: spawnY,
                    tx: spawnX, ty: spawnY,
                    hp: isRep ? this.heroMaxHp(manKey, s.f) : this.statsFor(s.key, s.f).hp,
                    dir: isRep ? this.dir8(faceFwd.x, faceFwd.y) : this.dir8(tgt.x - s.x, tgt.y - s.y),
                    ph: Math.random() * 8, st: 0, foe: null, next: Math.random() * 0.2,
                    fightT: 0, aimT: isRep ? 0.033 : (s.spawned % 15) * 0.033, lock: 0, atkSt: 0, atkFlip: false,
                    prevX: spawnX, prevY: spawnY,
                    anchorX: spawnX, anchorY: spawnY, netT: 0,
                    stuckT: 0, sepX: 0, sepY: 0, y0: s.y,
                    flag: bearer, fo: Math.random() * 600,
                    march: inMarch && !outsideFirst, port: inMarch && !outsideFirst ? s : null, dep, slotY, pop: s.pop,
                    lane: s.lane, outside1: outsideFirst || undefined,
                    guardPost: (s.f === 1 && this.battleType === 'siege' && !!this.deCity && !outsideFirst && !this.isDefenderGateDestroyed())
                        ? { x: spawnX, y: spawnY }
                        : undefined,
                    claims: 0, claimsNext: 0, atkers: 0, atkNext: 0, fadeT: fadeDur, fadeMax: fadeDur,
                });
                this.men.push(spawnedMan);
                if (isHeroSlot) {
                    this.heroMan = spawnedMan;
                    this.pendingHeroLane = -1;
                } else if (isKeeperSlot) {
                    this.keeperMan = spawnedMan;
                    this.pendingKeeperLane = -1;
                }
                if (outsideFirst) outsideMen.push(spawnedMan);
            }
            // 🔴 [2026-10-14] 城外阵贴墙校正：defOutsideBase 按「每队 50 人」估最后一排，实际每队人数随队数、兵种人口而变
            //    （实测 9 队时有的队排到 6~7 排，最后一排压到墙上）⇒ 整批出生后按实际站位，沿墙的法线整体挪到「最后一人离墙外表面 DEF_WALL_GAP」。
            if (outsideMen.length) {
                // 守城的玩家本人 / 维序者同在城外阵里（见 setupPlayerUnits），一起挪（🔴 [2026-10-28] 无论初始落点是否在城圈边缘均同步校正入阵，绝不被遗弃在城内）
                const hm = this.heroMan;
                if (hm && hm.f === f && hm.hp > 0 && !outsideMen.includes(hm)) outsideMen.push(hm);
                const km = this.keeperMan;
                if (km && km.f === f && km.hp > 0 && !outsideMen.includes(km)) outsideMen.push(km);
                const B = this.defOutsideBase(), F = B.fwd, C = this.deCityCenter;
                let minP = Infinity;
                for (const m of outsideMen) minP = Math.min(minP, (m.x - C.x) * F.x + (m.y - C.y) * F.y - this.radiusOf(m.key));
                const d = B.wallOuter + DEF_WALL_GAP - minP;
                if (Number.isFinite(d) && Math.abs(d) > 0.5) {
                    for (const m of outsideMen) {
                        m.x += F.x * d; m.y += F.y * d; m.tx += F.x * d; m.ty += F.y * d;
                        m.prevX = m.x; m.prevY = m.y; m.anchorX = m.x; m.anchorY = m.y; m.y0 = m.y;
                    }
                }
            }
        }
        this.batchCd = BATCH_COOLDOWN;
    }

    private put(map: Map<number, WarMan[]>, cell: number, m: WarMan): void {
        const k = HKEY((m.x / cell) | 0, (m.y / cell) | 0);
        let a = map.get(k);
        if (!a) {
            a = this.gridBucketPool.pop() ?? [];
            map.set(k, a);
        }
        a.push(m);
    }

    private recycleGrid(map: Map<number, WarMan[]>): void {
        for (const bucket of map.values()) {
            bucket.length = 0;
            this.gridBucketPool.push(bucket);
        }
        map.clear();
    }

    /**
     * [性能 2026-11-23] 索敌专用的分阵营大格子：grNot[0] 只放「不是 0 方」的兵，grNot[1] 只放「不是 1 方」的兵。
     * 实测放敌战计后索敌的扫描段每帧 8～32ms：扫描时一格里敌我都要逐个摸一遍，自己人只是为了跳过。
     * 索敌改查对面那份，格内顺序与 gr 相同（同一遍 for 放进去的），所以候选出现的先后、并列时取谁都不变。
     * 只在「重建之后没有任何人改过阵营」时使用（grSideVer === sideVer），否则退回 gr。
     */
    private grNot: [Map<number, WarMan[]>, Map<number, WarMan[]>] = [new Map(), new Map()];
    private grSideVer = -1;
    /** 有人改阵营就 +1（倒戈/招降两处）；换分队不算，见 rosterVer */
    private sideVer = 0;

    private rebuild(): void {
        this.recycleGrid(this.gm);
        this.recycleGrid(this.gr);
        this.recycleGrid(this.gs);
        this.recycleGrid(this.grNot[0]);
        this.recycleGrid(this.grNot[1]);
        for (const m of this.men) {
            // [性能 2026-11-23] 推挤 / 绕行的邻居循环里每对邻居都要查半径和人口，改为每帧在这里每人算一次（只认网格里的人，网格就是这一遍建的）
            const r = this.radiusOf(m.key);
            m.sepR = r;
            m.sepLarge = popCostOf(m.key) >= 2 || r >= SEP_LARGE_RADIUS;
            this.put(this.gm, CELL_M, m);
            this.put(this.gr, CELL_R, m);
            this.put(this.gs, CELL_S, m);
            if (m.f !== 0) this.put(this.grNot[0], CELL_R, m);
            if (m.f !== 1) this.put(this.grNot[1], CELL_R, m);
        }
        this.grSideVer = this.sideVer;
    }

    /**
     * 软推挤：贴太近的两个人互相推开一点，谁也不完全重叠。
     * 敌我都推（战线才会顶住而不是穿过去）。每人最多看 6 个邻居，保证 O(n)。
     */
    /** 本兵占地半径（DE 真值，见 UNIT_RADIUS）；表里没有的落旧行为 SEP_DIST/2 */
    radiusOf(key: string): number {
        return UNIT_RADIUS[key] ?? SEP_DIST / 2;
    }

    /**
     * 推挤质量 = 占地面积比（以 8px 半径的步兵为 1）。推力除以它 → **越占地方越推不动**。
     *
     * 🔴 [2026-08-26 主人：「主要是人物可以把战车平推开」] 改前 separate 是**双向等力**的：
     *    不管你是 8px 的步兵还是 20px 的战车，都按同一个 SEP_SPD=120 被推。
     *    而战车/攻城器械的占地是步兵的 **5~6 倍**（UNIT_RADIUS 实测：步兵 8 / 战车 20 /
     *    攻城锤 18），被步兵一顶就平移，观感上完全不成立。
     *    DE 的 collision size 就是占地，拿它当质量最贴。现在：
     *      步兵 mass 1.0 → 照旧被推 120px/s；战车 mass 6.2 → 只剩 19px/s；攻城锤 5.1 → 24px/s。
     *    反过来战车推步兵仍是全力 —— 质量差自然产生单向效果，不用特判。
     */
    private massOf(key: string): number {
        return Math.max(1, (this.radiusOf(key) / 8) ** 2);
    }

    /**
     * @param laneLeaders 本帧各分队锚点（step 里选好的，见「分队机制」那段）。
     *   🔴 [2026-10-03 主人选定「A：站定的归队队员推挤清零」] 归队后**已站定在自己槽位上**的队员，
     *   本帧不吃软推挤 —— 取其「站得笔直、纹丝不动」的画面效果（主人见过并认可）。
     *
     *   病灶（主人 2026-10-03 报「军团还是会微颤」）：站定的队员被邻居推走 → 锚点又把他拉回 →
     *   一推一拉就是那点微颤。**关键在"站定的人还吃不吃推挤"，不在"锚点选谁"** ——
     *   攻城战之所以完全不颤，正因为那里两条都关了：① 不归队（`siegeWithWalls` → laneSlotTarget 返回 null）
     *   ② 攻城战不走路队归队的槽位逻辑。
     *
     *   范围卡得很紧，绝不动交战中的人：只有「无目标（`!m.foe`）+ 归队满 LANE_REGROUP_SEC 秒 +
     *   已有本队锚点且不是自己 + 已站到槽位上（≤ LANE_TRACK_EPS）」四条同时成立才清零。
     *   交战中的人照旧互推（「弧形阵面就是这么长出来的」那条设计不动）；正在走向槽位的人照旧吃推。
     *   别人推不动他，但推得动自己 —— 人群照样能散开（推挤是各人算自己那一份）。
     */
    private separate(dt: number, laneLeaders: Map<number, WarMan>): void {
        const push = SEP_SPD * dt;
        const applySeparation = (m: WarMan): void => {
            if (m.st === 0) {
                const moveX = m.x - m.prevX, moveY = m.y - m.prevY;
                const moveLen = Math.hypot(moveX, moveY);
                if (moveLen > 1e-4) {
                    const ux = moveX / moveLen, uy = moveY / moveLen;
                    const along = m.sepX * ux + m.sepY * uy;
                    if (along < -moveLen) {
                        const correction = -moveLen - along;
                        m.sepX += ux * correction;
                        m.sepY += uy * correction;
                    }
                }
            }
            m.x += m.sepX;
            m.y += m.sepY;
        };
        for (const m of this.men) {
            if (m.hp <= 0) continue;
            // 🔴 [2026-10-11 主人报「还是拥挤在一排」] 列阵推进中的兵**不吃横向推挤**：
            //    推挤会把 6 列挤成 12 列、把纵深压掉（探针实测 hei_kuang_heavy 216×53 = 一排）。
            //    推进期他们本就按固定槽位走（够不着不追），推挤只会破坏方阵；接敌后（m.march=false）照常。
            if (m.march) { m.sepX = 0; m.sepY = 0; continue; }
            // 🔴 [2026-10-18 主人定] 城门未破时，城内九建筑出兵口刷出的第二波及后续守军原地待命（只原地攻击），不吃软推挤
            if (m.guardPost) {
                m.sepX = 0;
                m.sepY = 0;
                continue;
            }
            const mPanic = this.unitHasPanic(m);
            // 🔴 [2026-10-03 主人选定 A] 归队后已站定在槽位上的队员：同样清零推挤（理由见本函数头注）
            if (!mPanic && m.lane >= 0 && !m.foe) {
                const L = laneLeaders.get(m.lane);
                if (L === m && !this.marching && !m.siegeW && !this.remnantLanes.has(m.lane) && !this.laneTargets.has(m.lane)
                    && (m.tx - m.x) ** 2 + (m.ty - m.y) ** 2 <= ARRIVE_EPS * ARRIVE_EPS) {
                    m.sepX = 0;
                    m.sepY = 0;
                    continue;
                }
                if (L && L !== m && (m.noFoeSec ?? 0) >= LANE_REGROUP_SEC) {
                    const uFwd = this.advanceVec[m.f], uSide = this.sideVec[m.f], dDep = m.dep - L.dep, dSide = m.slotY - L.slotY;
                    const sx = L.x - uFwd.x * dDep + uSide.x * dSide;
                    const sy = L.y - uFwd.y * dDep + uSide.y * dSide;
                    if ((m.x - sx) ** 2 + (m.y - sy) ** 2 <= LANE_TRACK_EPS * LANE_TRACK_EPS) {
                        m.sepX = 0;
                        m.sepY = 0;
                        continue;
                    }
                }
            }
            const cx = (m.x / CELL_S) | 0, cy = (m.y / CELL_S) | 0;
            // 两个兵的最小间距 = 各自占地半径之和（DE）+ 观感 PAD（2026-11-19）。
            // 象兵/攻城器械仍按大半径占地方；挤不进去的兵沿接触面铺开 → 弧形阵面。
            const rm = this.radiusOf(m.key);
            const mLarge = popCostOf(m.key) >= 2 || rm >= SEP_LARGE_RADIUS;
            // 🔴 [2026-10-13 主人报「大军自动行进时左右或上下晃」/ 2026-10-18 修「行进过程中频繁改变朝向、颤抖」]
            //    已处于本队归队编队中的领队、队员与玩家不吃**本队队友**的推挤（同上面「站定队员清零」）：
            //    防止本队内部边走边推领队或槽位间距小于两倍半径时「推开→拉回槽位→朝向反转」每帧往复颤抖；别队与敌兵照常推，交战照旧。
            const laneFollow = !mPanic && m.lane >= 0 && !m.foe && !m.march && !this.heroOrderPending(m) && laneLeaders.has(m.lane)
                && (m === laneLeaders.get(m.lane) || (m.noFoeSec ?? 0) >= LANE_REGROUP_SEC);   // 🔴 [2026-10-27] 玩家与士兵同一口径，不再单列
            let ox = 0, oy = 0, seen = 0, nearest2 = Infinity, minGap = SEP_DIST;
            // 🔴 [2026-10-14 修·推挤偏右下] 原为 `seen < 6` 截断：扫描从左上往右下，左/上的邻居先数满、右/下的常被漏掉
            //    ⇒ 推力系统性偏向右下，人群整体往画面右下飘。war_sim 实测（200 种子镜像局）：截断时偏袒跟位置走
            //    （远程 131:69、骑兵 60:140），去掉截断后 103:97、100:100（p > 0.28），用时不变。现在数满 3×3 格内全部重叠邻居。
            for (let gx = cx - 1; gx <= cx + 1; gx++) {
                for (let gy = cy - 1; gy <= cy + 1; gy++) {
                    const a = this.gs.get(HKEY(gx, gy));
                    if (!a) continue;
                    for (let i = 0; i < a.length; i++) {
                        const o = a[i];
                        if (o === m || o.hp <= 0) continue;
                        if (laneFollow && o.lane === m.lane) continue;
                        const dx = m.x - o.x, dy = m.y - o.y;
                        const dd = dx * dx + dy * dy;
                        const ro = o.sepR!;
                        // 步骑 +6；任一方大体型（pop≥2 或半径≥14）只 +2
                        const pad = (mLarge || o.sepLarge) ? SEP_PAD_LARGE : SEP_PAD_FOOT;
                        const gap = (rm + ro + pad) * (mPanic ? 1.85 : 1.0);      // 混乱时排斥间距放大，让士兵散得更开
                        if (dd >= gap * gap) continue;
                        // 🔴 [2026-10-20 主人报「军团移动的时候，还是会因为拥挤，产生士兵颤抖」]
                        //    两个**都在走路**的己方兵互推：推开→各自朝目标走回→再推开，每帧往复 = 颤抖。
                        //    走路的兵不再吃同样在走路的己方兵的推挤（站着的/交战的/敌兵照常推）；
                        //    几乎叠在一起（距离 < 间距 40%，即重叠超过六成）时仍推开，防叠成一团。
                        if (!mPanic && m.st === 0 && !m.idlePose && o.f === m.f && o.st === 0 && !o.idlePose && !o.guardPost
                            && dd > (gap * 0.4) * (gap * 0.4)) continue;
                        if (dd < nearest2) { nearest2 = dd; minGap = gap; }
                        seen++;
                        if (dd < 1e-4) { ox += (Math.random() - .5); oy += (Math.random() - .5); continue; }
                        const inv = 1 / Math.sqrt(dd);
                        // DE 站定交战的前排单位作为硬障碍（0x141078070），主要由后排移动单位绕行，前排自身少吃后排走路友军的推挤以稳住弧线阵面
                        const wNbr = (m.st !== 0 && o.f === m.f && o.st === 0) ? 0.25 : 1.0;
                        ox += dx * inv * wNbr; oy += dy * inv * wNbr;
                    }
                }
            }
            // 邻居为空也要让平滑量衰减回 0，否则会带着上一次的推力继续滑
            if (!seen) {
                m.sepX += (0 - m.sepX) * SEP_SMOOTH;
                m.sepY += (0 - m.sepY) * SEP_SMOOTH;
                applySeparation(m);
                continue;
            }
            const l = Math.hypot(ox, oy) || 1;
            // 🔴 按**重叠深度**缩放推力：几乎不重叠时几乎不推。
            //    原来不管挤多深都按全速推，而邻居集合每帧都在变（只看 6 个），
            //    推的方向来回摆 → 人在原地微微发抖。
            const depth = Math.max(0, 1 - Math.sqrt(nearest2) / minGap);
            // 🔴 [2026-08-26 主人「挤来挤去就产生了平移，就不真实」] 交战中的兵推力减半。
            //    DE 里打架的单位是**站定**的，只有移动中的才绕行；我们原来所有人一律 120px/s
            //    （行军速度才 130），站着不动的兵每秒能被推走大半个身位 —— 那就是「平移」。
            //    实测（war_sim，SEED 7/11）：平移 12.4→9.3 px/人·秒、推力方向反转 13.2%→11.4%，
            //    用时 266→266s **持平**。
            //    ⚠️ 别再往下调：SEP_FIGHT=0.2 实测 SEED 7 直接打满 900s（推力太小散不开、打不到人）。
            const fightMul = m.st !== 0 ? SEP_FIGHT : (mPanic ? 1.65 : 1);
            const mul = depth * fightMul / this.massOf(m.key);
            const vx = ox / l * push * mul, vy = oy / l * push * mul;
            m.sepX += (vx - m.sepX) * SEP_SMOOTH;
            m.sepY += (vy - m.sepY) * SEP_SMOOTH;
            applySeparation(m);
        }
    }

    /**
     * 索敌：以自身为中心**环形向外扩展**，返回半径内**最近**的敌人（精确最近邻）。
     *
     * 🔴 [2026-08-17 修「攻方白拿 10~15% 战力」] 旧实现是「gx 从 cx-span 递增扫，逮到就返回」，
     *    这让胜负取决于网格遍历方向而非战力：攻方在左、守方在右，攻方的兵先扫到的是离自己
     *    最近的敌人，守方的兵先扫到的却是离自己最远的。实测（war_sim，同兵种对镜）：
     *      · 旧实现          → 攻方 16 胜 0 负
     *      · 仅翻转扫描方向  → 守方 16 胜 0 负（完全镜像，证明根因就是遍历顺序）
     *      · 本实现（最近邻）→ 6 : 6，对称
     *    等效战力约 10~15%：给劣势方 1.15 倍八环加成、或多 10~20% 兵力即可翻盘。因为 13 是
     *    **裁决层**（onDecision → forceScene13Result 写死战果、跳过八环推演），这个偏袒直接
     *    决定真实胜负，不是观感问题。
     *
     *    改法依据帝国决定版：DE 的单位自动索敌一律选**最近**的敌人，克制关系由护甲与加成
     *    伤害实现（本作 dmgVs 已照搬 DE 数值：骑士 100/10/2/2、弓兵 30/4/0/0），不靠目标
     *    选择偏差去撑。实测三种索敌模式下「骑克弩」都成立，旧注释担心的「nearest 会把
     *    cav vs ranged 从 92% 打到 25%」在 08-13 数值定稿后已复现不出来。
     *
     *    环形 + 提前退出（当前最优已近于下一环的最小可能距离就停）在数学上等价于全翻找最近，
     *    war_sim 逐种子比对余兵完全一致，但通常只需展开 1~2 环，不必把 span²（远程 25）格翻完。
     *    ⚠️ 别改回「逮到就返回」，也别加「只看前 N 个」的截断——两者都会重新引入方向偏差
     *      （实测带 24 上限的最近邻仍偏袒攻方 9:3）。
     */
    /**
     * 找目标：环形最近邻；已经被 SPREAD_CAP 个人锁定的目标不再分配追击名额。
     *
     * 为什么是这个数：围殴加成 `1 + 0.15 × min(GANG_CAP, N-1)` 在 N=4 就封顶了，
     * **第 5 个人挤上去一点伤害都不加**，纯粹是白挤 —— 挤出来的就是主人反复报的
     * 「一堆兵冲着同一个点拥挤颤抖」。所以让第 5 个人去找次近的空闲目标，
     * 既散得开，又一分伤害不多不少（挤上去本来也没收益）。
     *
     * 找不到未满目标时返回 null，士兵继续按阵线目标移动并在下一轮索敌时重试。
     * 🔴 判据对双方完全对称，不引入方向偏袒 —— 那是 SEARCH_MODE「逮到就返回 / 只看前 N 个」
     *    的老毛病（曾让攻方白拿 10~15% 战力，见 2026-08-17 索敌修复）。
     *
     * 实测（war_sim，同兵种对镜）：横向铺开 30→36px（+20%）、攻击/移动状态切换 0.30→0.26 次/人·秒；
     * 克制三边方向不变、幅度差 1~7%；时长在噪声内。
     */
    /**
     * 🔴 [2026-09-11] 最小射程**只在分配新目标时**起作用（search 的 free / inRange 两级优先），
     *    绝不用来「丢锁 / 禁止出手 / 过滤范围伤」——2026-09-09 那版三处都判了盲区，结果是
     *    投石机被贴到 120px 内直接丢锁、`st=0` 站着不还手，而重搜与 aimAt 的 `best` 兜底
     *    照样返回那个贴脸的人，于是「呆站一帧 → 朝他走一帧」来回循环，成了活靶子。
     *    2026-08-17 定稿的原话就写在 search 头注里：「实在只剩贴脸的才打（总比呆站着强）」。
     *    贴脸时不出弹丸这件事另有出口（见下面出手处的 tooClose），伤害照结算，别再往回改。
     */
    private canKeepTarget(m: WarMan, sight: number): boolean {
        const target = m.foe;
        if (!target || target.f === m.f) return false;
        if ('sprite' in target && (target.sprite.destroyed || (!target.bld && target.sprite.obstructionDisabled))) return false;
        if ('sprite' in target && target.bld && (target.sprite.collapse || target.sprite.asset.includes('_RUBBLE'))) return false;
        const td2 = 'sprite' in target ? this.bldDist2(m.x, m.y, target) : (target.x - m.x) ** 2 + (target.y - m.y) ** 2;
        if (m.guardPost) {
            return target.hp > 0
                && td2 < sight * sight
                && ('sprite' in target || !this.wallSeparates(m, target));
        }
        const wallKeep = 'sprite' in target && target.linked === true && !target.sprite.obstructionDisabled
            && this.battleType === 'siege' && m.f === 0;
        return (target.hp > 0 || wallKeep)
            && td2 < sight * sight * 1.44
            && ('sprite' in target || !this.wallSeparates(m, target));
    }

    private recentAttacker(m: WarMan, sight: number): WarMan | null {
        const attacker = m.hurtBy;
        // 只响应最近半秒内的实际受伤；旧记录不能长期牵引寻敌。
        if (!attacker || m.hurtAt === undefined || this.battleSec - m.hurtAt > 0.5
            || attacker.hp <= 0 || attacker.f === m.f) {
            m.hurtBy = null;
            m.hurtAt = undefined;
            return null;
        }
        // 贴脸的攻击者照样要回头反击（最小射程只管分配新目标，见 canKeepTarget 头注）。
        const distance2 = (attacker.x - m.x) ** 2 + (attacker.y - m.y) ** 2;
        if (m.guardPost) {
            return distance2 < sight * sight && !this.wallSeparates(m, attacker) ? attacker : null;
        }
        return distance2 < 65 * 65 && !this.wallSeparates(m, attacker) ? attacker : null;
    }

    /** 城墙还没有缺口（城墙/城门一处都没塌）。每帧算一次。 */
    private ringOpen(): boolean {
        if (this.ringOpenSec !== this.battleSec) {
            this.ringOpenSec = this.battleSec;
            this.ringOpenVal = this.wallGates.some(b => !this.wallStanding(b));
        }
        return this.ringOpenVal;
    }

    /** 🔴 [2026-10-18 主人令「第二波以后出门点还是9建筑，刷新后看城门是否被击毁，没有的话，原地待命，被击毁城门发起反攻」]
     *  🔴 [2026-11-04 主人令「城中守军第二波发起进攻是要等城门被毁，添加一个条件，如果敌方使用并战计，让城中守军倒戈，守军也可以发起攻击」]
     *  守方城门是否已被摧毁，或攻方使用并战计策反了城中守军（满足其一即解除城内驻守限制、发起攻击） */
    private isDefenderGateDestroyed(): boolean {
        if (this.defenderGarrisonDefected) return true;
        if (this.wallGates.length === 0) return !this.siegeWithWalls;
        const gates = this.wallGates.filter(b => b.f === 1 && b.key === 'STONE_GATE');
        if (gates.length > 0) return gates.some(b => !this.wallStanding(b));
        return this.ringOpen();
    }

    /** 近战兵与目标隔着城墙（仅攻方在城墙未破且城外/城内相隔时生效；守方本身可穿自家城门，不按隔墙丢目标） */
    private wallSeparates(m: WarMan, o: { x: number; y: number }): boolean {
        // 🔴 [2026-10-27 主人令「玩家自动模式走士兵同一套逻辑」] 原来排除了玩家本人（m.hero）：玩家不吃隔墙丢目标，
        //    要靠另一条「贴墙被顶住改砍墙」补丁；现在与士兵一样，隔着没破的城墙就不锁墙后的兵。
        if (this.battleType !== 'siege' || !this.siegeWithWalls || m.f === 1 || m.siegeW
            || WALL_PASS_TYPES.has(m.key) || this.statsFor(m.key, m.f, false).rng > 65) return false;
        this.ensureGateInfo();
        const lt = m.lane >= 0 ? this.laneTargets.get(m.lane) : undefined;
        const gateFocus = !!lt?.targetBld && lt.targetBld.key === 'STONE_GATE' && this.wallStanding(lt.targetBld);
        if (this.ringOpen() && !gateFocus) return false;
        return this.insideRing(m.x, m.y) !== this.insideRing(o.x, o.y);
    }

    /** 🔴 [2026-10-20 主人令「普通远程兵不打墙、城门和建筑，带攻城加成的远程兵照打」]
     *  → 🔴 [2026-10-21 主人改「我的意思是最后打建筑」] 普通远程兵先打兵、最后打城门/建筑（见索敌处）。
     *  「带攻城加成」= DE 加成表里对建筑护甲类（11 全建筑 / 13 石质防御 / 21 标准建筑 / 22 城墙城门）有正加成。 */
    private rangedHitsBuildings(key: string, f = 0, playerHero = false): boolean {
        const bon = this.statsFor(key, f, playerHero).bonus;
        return !!bon && ((bon[11] ?? 0) > 0 || (bon[13] ?? 0) > 0 || (bon[21] ?? 0) > 0 || (bon[22] ?? 0) > 0);
    }

    /**
     * 🔴 [2026-10-20 主人报「远程不攻击建筑后，远程兵就在城外转，也进不了城」]
     * 攻方**普通远程兵**（不打墙门建筑的那种）此刻在城外、城墙一处都还没破 ⇒ 守在城外：
     * 只射射程内的敌兵（可隔墙），不朝墙后够不着的兵走，没目标就在城门外、近战后方列队待命；墙/门一破照常走流场进城。
     */
    private rangedHoldsOutside(m: WarMan): boolean {
        // 🔴 [2026-10-27 主人报「玩家寻敌……不动，跟卡住一样」] 原来排除了玩家本人（m.hero）：远程玩家在城外、墙没破时
        //    照样锁墙后射程外的守兵、朝他走 ⇒ 顶在墙上推不动（玩家不吃 wallSeparates，wallStuck 又只管近战）⇒ 一直干顶。
        //    玩家本人与普通远程同一口径：射程内隔墙射，射程外的墙后兵不锁，没目标就到城门外近战身后列队，破墙再进。
        if (this.battleType !== 'siege' || !this.siegeWithWalls || m.f !== 0 || !m.key || m.siegeW
            || WALL_PASS_TYPES.has(m.key) || this.statsFor(m.key, m.f, m.hero === true).rng <= 65
            || this.rangedHitsBuildings(m.key, m.f, m.hero === true)) return false;
        this.ensureGateInfo();
        const lt = m.lane >= 0 ? this.laneTargets.get(m.lane) : undefined;
        const gateFocus = !!lt?.targetBld && lt.targetBld.key === 'STONE_GATE' && this.wallStanding(lt.targetBld);
        return (!this.ringOpen() || gateFocus) && !this.insideRing(m.x, m.y);
    }

    /**
     * 🔴 [2026-10-21 主人令「远程兵最后打建筑」「不是视野内，是地图中优先打人」]
     * 攻城战攻方**普通远程兵**（无攻城加成）：全图还有打得到的敌兵，就先去打人，不碰城门/建筑。
     * 「打得到」：城墙未破、自己在城外时，墙里射程外的敌兵不算（隔墙够不着，见 rangedHoldsOutside）。
     * 🔴 [2026-10-21 主人批「先追本队锁定的敌队」] 顺序：本队锁定的敌队（laneTargets.targetLane）里最近那个 →
     *    本队没锁敌队（或那队已打不到）→ 全图最近的敌兵；都没有 → null（才轮到城门/建筑）。不是普通远程兵恒 null。
     */
    private rangedMapFoe(m: WarMan): WarMan | null {
        if (this.battleType !== 'siege' || m.f !== 0 || !m.key || m.siegeW || WALL_PASS_TYPES.has(m.key)) return null;
        if (this.statsFor(m.key, m.f, m.hero === true).rng <= 65 || this.rangedHitsBuildings(m.key, m.f, m.hero === true)) return null;
        const hold = this.rangedHoldsOutside(m);
        const reach2 = hold ? this.rangedShootReach2(m) : 0;
        const laneFoe = m.lane >= 0 ? this.laneTargets.get(m.lane)?.targetLane : undefined;
        this.foeIdx();
        let res: WarMan | null = null;
        // 先只看本队锁定的那一队（几十人）：里面有打得到的，结果就是其中最近的，不必再看全场
        const laneList = laneFoe !== undefined ? this.foeIdxLane.get(laneFoe) : undefined;
        if (laneList) {
            let lbd = Infinity;
            for (let i = 0; i < laneList.length; i++) {
                const o = laneList[i];
                if (o.f === m.f || o.hp <= 0 || o.siegeW) continue;
                const d = (o.x - m.x) ** 2 + (o.y - m.y) ** 2;
                if (hold && d > reach2 && this.insideRing(o.x, o.y)) continue;
                if (d < lbd) { lbd = d; res = o; }
            }
        }
        if (!res) {
            const foes = this.foeIdxNot[0];   // m.f 恒为 0（见首行）
            let bd = Infinity;
            for (let i = 0; i < foes.length; i++) {
                const o = foes[i];
                if (o.f === m.f || o.hp <= 0 || o.siegeW) continue;
                const d = (o.x - m.x) ** 2 + (o.y - m.y) ** 2;
                if (hold && d > reach2 && this.insideRing(o.x, o.y)) continue;
                if (d < bd) { bd = d; res = o; }
            }
        }
        return res;
    }
    /** 只问「有没有」：与 !!rangedMapFoe(m) 等价，找到第一个就停 */
    private rangedMapFoeAny(m: WarMan): boolean {
        if (this.battleType !== 'siege' || m.f !== 0 || !m.key || m.siegeW || WALL_PASS_TYPES.has(m.key)) return false;
        if (this.statsFor(m.key, m.f, m.hero === true).rng <= 65 || this.rangedHitsBuildings(m.key, m.f, m.hero === true)) return false;
        const hold = this.rangedHoldsOutside(m);
        const reach2 = hold ? this.rangedShootReach2(m) : 0;
        this.foeIdx();
        const foes = this.foeIdxNot[0];
        let any = false;
        for (let i = 0; i < foes.length; i++) {
            const o = foes[i];
            if (o.f === m.f || o.hp <= 0 || o.siegeW) continue;
            if (hold && (o.x - m.x) ** 2 + (o.y - m.y) ** 2 > reach2 && this.insideRing(o.x, o.y)) continue;
            any = true;
            break;
        }
        return any;
    }
    /**
     * [性能 2026-11-23] 敌兵名单索引。实测攻城战里 rangedMapFoe / findReachableAmbushFoe 每次都把全场两三千个兵过一遍
     * （一次 50～100µs），放敌战计后每帧几百次 ⇒ 这两项合计 20～40ms。
     * 这里按「不是 0 方的 / 不是 1 方的」「各分队的」把名单分好，查找只过对面那一半或目标那一队；名单内顺序与 this.men 相同，
     * 所以「最近者、并列取先出现者」不变。名单一有变动（换数组、增减兵、改阵营、改分队）就整份重建，绝不用旧名单。
     */
    private rosterVer = 0;
    private foeIdxMen: WarMan[] | null = null;
    private foeIdxLen = -1;
    private foeIdxVer = -1;
    private foeIdxNot: [WarMan[], WarMan[]] = [[], []];
    private foeIdxLane = new Map<number, WarMan[]>();
    private foeIdx(): void {
        const men = this.men;
        if (this.foeIdxMen === men && this.foeIdxLen === men.length && this.foeIdxVer === this.rosterVer) return;
        this.foeIdxMen = men; this.foeIdxLen = men.length; this.foeIdxVer = this.rosterVer;
        const n0 = this.foeIdxNot[0], n1 = this.foeIdxNot[1], byLane = this.foeIdxLane;
        n0.length = 0; n1.length = 0; byLane.clear();
        for (let i = 0; i < men.length; i++) {
            const o = men[i];
            if (o.f !== 0) n0.push(o);
            if (o.f !== 1) n1.push(o);
            const arr = byLane.get(o.lane);
            if (arr) arr.push(o); else byLane.set(o.lane, [o]);
        }
    }
    /**
     * aimAtRaw 里先 search、紧接着又要 rangedMapFoe / findReachableAmbushFoe 的值；search 的收尾段对同一个兵已经算过一遍。
     * 两次之间没有任何兵移动或增减 ⇒ 第一次的结果记在这里，第二次直接用。只在 aimAtRaw 那一次 search 期间有效。
     */
    private aimCap: { m: WarMan; hasR: boolean; r: WarMan | null; hasA: boolean; a: WarMan | null } | null = null;
    private hasRangedMapFoe(m: WarMan): boolean {
        const cap = this.aimCap;
        if (cap && cap.m === m) {
            if (!cap.hasR) { cap.r = this.rangedMapFoe(m); cap.hasR = true; }
            return cap.r !== null;
        }
        return this.rangedMapFoeAny(m);
    }
    private hasReachableAmbushFoe(m: WarMan): boolean {
        const cap = this.aimCap;
        if (cap && cap.m === m) {
            if (!cap.hasA) { cap.a = this.findReachableAmbushFoe(m); cap.hasA = true; }
            return cap.a !== null;
        }
        return this.findReachableAmbushFoeAny(m);
    }

    /** 敌战计伏兵（lane < 0、非攻城器械/非主将）全图就近找可直达的敌兵，优先打兵而非直奔城门 */
    private findReachableAmbushFoe(m: WarMan): WarMan | null {
        if (m.lane >= 0 || m.siegeW || m.hero || WALL_PASS_TYPES.has(m.key)) return null;
        const isSiegeAtk = this.battleType === 'siege' && this.siegeWithWalls && m.f === 0;
        const isSiegeDef = this.battleType === 'siege' && m.f === 1;
        const rng = m.key ? this.statsFor(m.key, m.f, false).rng : 0;
        const closedOut = isSiegeAtk && (this.ensureGateInfo(), !this.ringOpen() && !this.insideRing(m.x, m.y));
        const reach2 = closedOut && rng > 65 ? this.rangedShootReach2(m) : 0;
        this.foeIdx();
        const foes = m.f === 0 ? this.foeIdxNot[0] : m.f === 1 ? this.foeIdxNot[1] : this.men;
        let best: WarMan | null = null, bd = Infinity;
        for (let i = 0; i < foes.length; i++) {
            const o = foes[i];
            if (o.f === m.f || o.hp <= 0 || o.siegeW) continue;
            if (isSiegeDef && (o.hero || this.isInsideAttackerCamp(o.x, o.y))) continue;
            const d = (o.x - m.x) ** 2 + (o.y - m.y) ** 2;
            if (closedOut && this.insideRing(o.x, o.y) && (rng <= 65 || d > reach2)) continue;
            if (d < bd) { bd = d; best = o; }
        }
        return best;
    }
    /** 只问「有没有」：与 !!findReachableAmbushFoe(m) 等价，找到第一个就停 */
    private findReachableAmbushFoeAny(m: WarMan): boolean {
        if (m.lane >= 0 || m.siegeW || m.hero || WALL_PASS_TYPES.has(m.key)) return false;
        const isSiegeAtk = this.battleType === 'siege' && this.siegeWithWalls && m.f === 0;
        const isSiegeDef = this.battleType === 'siege' && m.f === 1;
        const rng = m.key ? this.statsFor(m.key, m.f, false).rng : 0;
        const closedOut = isSiegeAtk && (this.ensureGateInfo(), !this.ringOpen() && !this.insideRing(m.x, m.y));
        const reach2 = closedOut && rng > 65 ? this.rangedShootReach2(m) : 0;
        this.foeIdx();
        const foes = m.f === 0 ? this.foeIdxNot[0] : m.f === 1 ? this.foeIdxNot[1] : this.men;
        let any = false;
        for (let i = 0; i < foes.length; i++) {
            const o = foes[i];
            if (o.f === m.f || o.hp <= 0 || o.siegeW) continue;
            if (isSiegeDef && (o.hero || this.isInsideAttackerCamp(o.x, o.y))) continue;
            if (closedOut && this.insideRing(o.x, o.y) && (rng <= 65 || (o.x - m.x) ** 2 + (o.y - m.y) ** 2 > reach2)) continue;
            any = true;
            break;
        }
        return any;
    }
    /** 远程兵站着不动就射得到的距离²（射程 + 自身半径 + 余量） */
    private rangedShootReach2(m: WarMan): number {
        const r = this.statsFor(m.key, m.f, m.hero === true).rng + this.radiusOf(m.key) + 18;
        return r * r;
    }

    private reserveExistingTargets(deploying: boolean): void {
        for (const target of this.men) target.claims = 0;
        for (const target of this.wallGates) target.claims = 0;
        for (const target of this.defBuildings) target.claims = 0;
        for (const m of this.men) {
            m.reservedFoe = null;
            if (deploying || m.hp <= 0) continue;
            if (this.canKeepTarget(m, this.statsFor(m.key, m.f, m.hero === true).sight ?? 160)) {
                m.reservedFoe = m.foe;
                m.foe!.claims++;
            }
        }
    }

    private releaseReservedTarget(m: WarMan): void {
        if (m.reservedFoe) {
            m.reservedFoe.claims--;
            m.reservedFoe = null;
        }
    }

    private waitAtRangeEdge(m: WarMan, inBand: boolean, dt: number): boolean {
        m.rangeWait = inBand ? (m.rangeWait ?? 0) + dt : 0;
        // 保留防抖；覆盖至少两个索敌周期（0.45s），防止在接触距离边缘每帧切换追击/攻击姿态。
        return inBand && m.rangeWait <= 0.45;
    }

    /** 🔴 [2026-10-12 主人令「只有在城墙挡路的时候攻击城墙，打完就不要再打了」]
     *  正挡着本兵的墙段：最近 1.5 秒内被它推开过（或正在打它），且它还立着；否则 null。 */
    private blockedWall(m: Partial<WarMan>): WarBuilding | null {
        const b = m.blockedBy;
        if (!b || b.hp <= 0 || b.sprite.destroyed || b.sprite.obstructionDisabled) return null;
        if (m.foe === b || this.battleSec - (m.blockedAt ?? -99) < 1.5) return b;
        return null;
    }

    /**
     * 🔴 [2026-10-20 修复「兵和攻城武器在墙角卡着不停颤动闪抖却打不到」]
     * 单位到城墙/城门/建筑的等效距离平方：
     * 等轴测 2:1 投影下，正方形碰撞盒 `[-limit, +limit]²` 在屏幕上是扁菱形，左右端角像素距离（96×limit，骑兵 115px / 攻城槌 134px）
     * 比正对墙面中心距离（53.67×limit，骑兵 64px / 攻城槌 75px）远 1.79 倍，超出 `REACH`（75~83px）形成墙角死区。
     * 此处按等轴测碰撞盒切比雪夫格距折算为正对墙面等效像素距离平方，使墙角与墙面正中完全同距。
     */
    private bldDist2(x: number, y: number, b: WarBuilding): number {
        let bestD2 = (b.x - x) ** 2 + (b.y - y) ** 2;
        const isoScale2 = (TAC_TILE_W * TAC_TILE_W + TAC_TILE_H * TAC_TILE_H) / 4; // 48² + 24² = 2880 (53.6656²)
        const checkSp = (sp: DecorSprite): void => {
            const dx = x - sp.x, dy = y - sp.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < bestD2) bestD2 = d2;
            const ob = sp.obstruction;
            if (ob && !sp.obstructionDisabled && !sp.destroyed) {
                const mapX = Math.abs(dx / TAC_TILE_W + dy / TAC_TILE_H);
                const mapY = Math.abs(dy / TAC_TILE_H - dx / TAC_TILE_W);
                const effTile = Math.max(0, Math.max(mapX - Math.max(0, ob.x - 0.95), mapY - Math.max(0, ob.y - 0.95)));
                const isoD2 = effTile * effTile * isoScale2;
                if (isoD2 < bestD2) bestD2 = isoD2;
            }
        };
        checkSp(b.sprite);
        if (b.extraSprites) for (const sp of b.extraSprites) checkSp(sp);
        return bestD2;
    }

    /** 攻城武器的目标（严格分档，2026-11-09）：还有立着的城门只给城门 → 城门全倒才给城墙段 → 城墙也倒完才给城内建筑（含箭塔）；
     *  同档内由调用方取离自己最近的那个；三档全空返回 []，调用方转去打兵。
     *  🔴 [2026-10-15 主人令「有坍塌动画的都是建筑」] 营寨也进了 `defBuildings` ⇒ 这里**必须按阵营过滤**，
     *    否则攻方的攻城武器会把自己营寨当成第一档目标去砸。 */
    private siegeFirstTier(attackerF: 0 | 1 = 0): WarBuilding[] {
        const bldOk = (b: WarBuilding): boolean => b.hp > 0 && !b.sprite.destroyed && !b.sprite.collapse && !b.sprite.asset.includes('_RUBBLE');
        const enemy = (b: WarBuilding): boolean => b.f !== attackerF;
        // 🔴 [2026-11-09 主人令「战术模式中，攻城武器优先打城门，城墙，建筑，最后才是兵。」]
        //    取代 10-15「打下一座城门后城墙/建筑/其他城门并列」：改为严格分档，前一档还有立着的就只给前一档
        //    （城门 → 城墙段 → 城内建筑含箭塔）；三档全空才返回空数组，由调用方转去打兵。
        const standing = (b: WarBuilding): boolean => bldOk(b) && !b.sprite.obstructionDisabled && enemy(b);
        const gates = this.wallGates.filter(b => b.key === 'STONE_GATE' && standing(b));
        if (gates.length > 0) return gates;
        const walls = this.wallGates.filter(b => b.key !== 'STONE_GATE' && standing(b));
        if (walls.length > 0) return walls;
        return this.defBuildings.filter(b => bldOk(b) && enemy(b));
    }

    /**
     * 🔴 [2026-10-15 主人令「让每一队有一个统一的攻击目标」「把每个受到攻击的目标只限制最多被4队攻击，其他的可以去攻击其他目标，实在没有目标打，可以原地待命」]
     * 每帧维护每支分队（50 人）唯一的「队级攻击目标（Lane Target）」：
     *   1. 每个目标（敌方分队 targetLane 或守城建筑/城门 targetBld）最多只允许 MAX_LANE_ATTACKERS = 4 支分队同时锁定攻击；
     *   2. 超出 4 队的分队自动分流去攻击其他未满 4 队的目标；若所有可打目标均已满 4 队，则不分配队级目标；
     *      [2026-10-26 主人令] 野战未分到目标的队伍由领队带队、队员保持槽位，按本队最低速度前进（含自动跟随的玩家）；
     *   3. 攻城战第二波起守军在九建筑出兵口刷新，城门被摧毁前原地待命，城门被摧毁后集体发动反攻。
     */
    private isInsideAttackerCamp(x: number, y: number): boolean {
        if (this.battleType !== 'siege') return false;
        const cityCen = this.deCity ? this.deCityCenter : this.spawnBases[1];
        const attBase = this.spawnBases[0];
        const campDist = Math.hypot(attBase.x - cityCen.x, attBase.y - cityCen.y);
        if (campDist < 900) return false;
        return Math.hypot(x - attBase.x, y - attBase.y) < 580
            && Math.hypot(x - cityCen.x, y - cityCen.y) > campDist * 0.55;
    }

    /** 攻城战的城心（守方「入城者」判据用）；非攻城战返回 null */
    private defCityCenter(): { x: number; y: number } | null {
        if (this.battleType !== 'siege') return null;
        return this.deCity ? this.deCityCenter : (this.spawnBases[1] ?? null);
    }

    private defenderCityReturnGoal(m: WarMan): { x: number; y: number } {
        if (m.guardPost) return m.guardPost;
        const sp = m.lane >= 0 ? this.spawns[m.lane] : undefined;
        // 🔴 [2026-10-20 主人令「第一波守军没目标时回城外列阵位置」] 城外列阵的那几队（出兵口有 outFwd/outSide）
        //    没目标时回到本队城外阵位（背靠城墙），不再穿城门回城内出兵口、等敌人出营再穿门出来 ⇒ 不在城门进进出出。
        if (sp && sp.f === 1 && sp.outFwd !== undefined && sp.outSide !== undefined && this.battleType === 'siege' && this.deCity) {
            const B = this.defOutsideBaseCached();
            return this.fieldBoundPt(B.x + B.fwd.x * sp.outFwd + B.side.x * sp.outSide, B.y + B.fwd.y * sp.outFwd + B.side.y * sp.outSide);
        }
        if (sp) return { x: sp.x, y: sp.y };
        return this.deCity ? this.deCityCenter : this.spawnBases[1];
    }

    private updateLaneTargets(): void {
        const MAX_LANE_ATTACKERS = 4;
        const laneInfo = new Map<number, { f: number; x: number; y: number; n: number; inside: number; meleeOnly: boolean; guard: boolean }>();
        if (this.battleType === 'siege' && this.siegeWithWalls) this.ensureGateInfo();
        const regularLanes = new Set<number>();
        for (const m of this.men) {
            if (m.hp > 0 && m.lane >= 0 && !m.siegeW && !m.hero) regularLanes.add(m.lane);
        }
        for (const m of this.men) {
            // 本队尚有普通兵存活时按普通兵算分队重心；若全场仅剩玩家本人（且不在攻方营地内），玩家自身也计入分队以正常获得队级目标；
            // 伏兵（lane=-1）按阵营归入虚拟分队（-10 - m.f），使对方常规分队能感知并锁定伏兵群
            if (m.hp <= 0 || m.siegeW) continue;
            if (m.lane < 0 && m.hero) continue;
            if (m.hero && (regularLanes.has(m.lane) || (this.battleType === 'siege' && m.f === 0 && this.isInsideAttackerCamp(m.x, m.y)))) continue;
            const laneKey = m.lane >= 0 ? m.lane : (-10 - m.f);
            const inR = (this.battleType === 'siege' && this.siegeWithWalls && this.insideRing(m.x, m.y)) ? 1 : 0;
            const isMelee = !WALL_PASS_TYPES.has(m.key) && this.statsFor(m.key, m.f, false).rng <= 65;
            const isGuard = !!m.guardPost;
            const cur = laneInfo.get(laneKey);
            if (!cur) {
                laneInfo.set(laneKey, { f: m.f, x: m.x, y: m.y, n: 1, inside: inR, meleeOnly: isMelee, guard: isGuard });
            } else if (cur.guard && !isGuard) {
                // 本队尚有第一波城外作战守军存活时，分队目标只按城外第一波守军算，不被城内补出的第二波 guardPost 守军污染
                cur.x = m.x;
                cur.y = m.y;
                cur.n = 1;
                cur.inside = inR;
                cur.meleeOnly = isMelee;
                cur.guard = false;
            } else if (!cur.guard && isGuard) {
                continue;
            } else {
                cur.x += m.x;
                cur.y += m.y;
                cur.n++;
                cur.inside += inR;
                if (!isMelee) cur.meleeOnly = false;
            }
        }
        for (const info of laneInfo.values()) {
            info.x /= info.n;
            info.y /= info.n;
        }
        for (const lane of [...this.laneTargets.keys()]) {
            if (!laneInfo.has(lane)) this.laneTargets.delete(lane);
        }

        const cityCen = this.deCity ? this.deCityCenter : this.spawnBases[1];
        const canReachLane = (info: { f: number; x: number; y: number; inside: number; n: number; meleeOnly: boolean; guard: boolean }, eInfo: { x: number; y: number; inside: number; n: number }): boolean => {
            if (this.battleType === 'siege') {
                // 攻城战守方绝不远征打进攻方营地，只迎击已离开营地逼近城池之敌
                if (info.f === 1 && this.isInsideAttackerCamp(eInfo.x, eInfo.y)) return false;
                // 城门被摧毁前，城门刷新的守军原地守门；城门被摧毁后 guard 已清除，集体发动反攻
                if (info.f === 1 && info.guard) return false;
                if (this.siegeWithWalls) {
                    if (info.f === 0 && !this.ringOpen() && info.inside === 0 && eInfo.inside === eInfo.n) return false;
                }
            }
            if (info.guard && (eInfo.x - info.x) ** 2 + (eInfo.y - info.y) ** 2 > 420 * 420) return false;
            return true;
        };

        const laneClaims = new Map<number, number>();
        const bldClaims = new Map<WarBuilding, number>();

        // 第一遍：按离当前目标由近到远校验并保留各队已有的目标（离目标最近的 4 队优先占住名额，第 5 队起释放改打其他目标）
        const existingEntries = [...laneInfo.entries()].filter(([lane]) => this.laneTargets.has(lane)).sort(([laneA, infoA], [laneB, infoB]) => {
            const pA = this.laneTargets.get(laneA)!, pB = this.laneTargets.get(laneB)!;
            const dA = (pA.x - infoA.x) ** 2 + (pA.y - infoA.y) ** 2;
            const dB = (pB.x - infoB.x) ** 2 + (pB.y - infoB.y) ** 2;
            return dA - dB;
        });
        for (const [lane, info] of existingEntries) {
            const prev = this.laneTargets.get(lane);
            if (!prev) continue;
            if (prev.targetLane !== undefined) {
                const eInfo = laneInfo.get(prev.targetLane);
                if (!eInfo || eInfo.f === info.f || !canReachLane(info, eInfo) || (laneClaims.get(prev.targetLane) ?? 0) >= MAX_LANE_ATTACKERS) {
                    this.laneTargets.delete(lane);
                    continue;
                }
                const prevD2 = (eInfo.x - info.x) ** 2 + (eInfo.y - info.y) ** 2;
                const prevCityD = (this.battleType === 'siege' && info.f === 1) ? Math.hypot(eInfo.x - cityCen.x, eInfo.y - cityCen.y) : 0;
                let interceptLane = prev.targetLane, interceptInfo = eInfo, bestD2 = prevD2, bestCityD = prevCityD;
                // 1) 若原目标在远处（>300px），而另一支未满 4 队的敌队已逼近本队（<300px），整队就地迎击防错开；
                // 2) 攻城战守方：若已有其他敌队杀到离城池明显更近处（比当前目标近 320px 以上），立即回师救城，绝不舍近求远追往城外。
                if (prevD2 > 300 * 300 || (this.battleType === 'siege' && info.f === 1 && prevCityD > 420)) {
                    for (const [oLane, oInfo] of laneInfo) {
                        if (oInfo.f === info.f || !canReachLane(info, oInfo) || (laneClaims.get(oLane) ?? 0) >= MAX_LANE_ATTACKERS) continue;
                        const d2 = (oInfo.x - info.x) ** 2 + (oInfo.y - info.y) ** 2;
                        const oCityD = (this.battleType === 'siege' && info.f === 1) ? Math.hypot(oInfo.x - cityCen.x, oInfo.y - cityCen.y) : 0;
                        const nearIntercept = prevD2 > 300 * 300 && d2 < 300 * 300 && d2 + 100 * 100 < bestD2;
                        const cityThreat = this.battleType === 'siege' && info.f === 1 && oCityD + 320 < bestCityD;
                        if (nearIntercept || cityThreat) {
                            bestD2 = d2;
                            bestCityD = oCityD;
                            interceptLane = oLane;
                            interceptInfo = oInfo;
                        }
                    }
                }
                prev.targetLane = interceptLane;
                prev.x = interceptInfo.x;
                prev.y = interceptInfo.y;
                laneClaims.set(interceptLane, (laneClaims.get(interceptLane) ?? 0) + 1);
            } else if (prev.targetBld !== undefined) {
                const gatesOnly = this.battleType === 'siege' && this.siegeWithWalls && !this.ringOpen() && info.inside === 0;
                // 🔴 [2026-10-30 主人定「先把当前目标打掉，再去下一个目标」] 已锁定城门/建筑的分队保持攻击直至该目标被摧毁，不因破口中途转火
                if (!this.wallStanding(prev.targetBld) || (gatesOnly && prev.targetBld.key !== 'STONE_GATE') || (bldClaims.get(prev.targetBld) ?? 0) >= MAX_LANE_ATTACKERS) {
                    this.laneTargets.delete(lane);
                } else {
                    prev.x = prev.targetBld.x;
                    prev.y = prev.targetBld.y;
                    bldClaims.set(prev.targetBld, (bldClaims.get(prev.targetBld) ?? 0) + 1);
                }
            }
        }

        // 第二遍：为尚无目标的分队分配未满 4 队的新目标；若所有可打目标均已满 4 队，则不设队级目标（野战继续前进，攻城守方远在城外时回城寻敌）
        if (this.battleType === 'siege' && this.centerBld === undefined) this.centerBld = this.pickCenterBuilding();
        for (const [lane, info] of laneInfo) {
            if (lane < 0 || this.laneTargets.has(lane)) continue;
            const uF = this.advanceVec[info.f], uS = this.sideVec[info.f];
            let bestELane: number | undefined, bestEScore = Infinity, bestERawDist = Infinity;
            let noGateELane: number | undefined, noGateScore = Infinity;
            let fallbackCityELane: number | undefined, fallbackCityDist = Infinity, fallbackRawDist = Infinity;
            for (const [eLane, eInfo] of laneInfo) {
                if (eInfo.f === info.f || !canReachLane(info, eInfo)) continue;
                const dx = eInfo.x - info.x, dy = eInfo.y - info.y;
                const rawDist = Math.hypot(dx, dy);
                if (this.battleType === 'siege' && info.f === 0 && eInfo.guard && rawDist > 520) continue;
                const cityDist = (this.battleType === 'siege' && info.f === 1) ? Math.hypot(eInfo.x - cityCen.x, eInfo.y - cityCen.y) : 0;
                if (this.battleType === 'siege' && info.f === 1 && cityDist < fallbackCityDist) {
                    fallbackCityDist = cityDist;
                    fallbackCityELane = eLane;
                    fallbackRawDist = rawDist;
                }
                const claims = laneClaims.get(eLane) ?? 0;
                if (claims >= MAX_LANE_ATTACKERS) continue;
                const fwd = dx * uF.x + dy * uF.y, side = dx * uS.x + dy * uS.y;
                // 横向偏移加权 1.35 + 已分配队数分流惩罚，使左中右各队自然对位敌方左中右各队，不扎堆抢同一队
                const weightedDist = Math.hypot(fwd, side * 1.35);
                const loadPenalty = rawDist < 260 ? claims * 110 : claims * 150;
                const outsideBonus = (this.battleType === 'siege' && info.f === 0 && !eInfo.guard && eInfo.inside < eInfo.n) ? -350 : 0;
                const defSiege = this.battleType === 'siege' && info.f === 1;
                const baseScore = defSiege
                    ? weightedDist * 0.65 + cityDist * 0.75 + loadPenalty
                    : weightedDist + loadPenalty + outsideBonus;
                // 🔴 [2026-10-25 主人批「方向闸」] weightedDist 用 hypot 丢了前后号：身后 300px 与前方 300px 同分 ⇒
                //    原目标打光后整队掉头去打身后的敌队。身后超出 LANE_BEHIND_FREE 的部分按 LANE_BEHIND_PEN 倍加罚
                //    （只罚不禁：两军打穿后真敌人多在「身后」，全禁会落进原地待命）。攻城战守方往回打是回师救城，不罚。
                const behindPen = defSiege ? 0 : Math.max(0, -fwd - LANE_BEHIND_FREE) * LANE_BEHIND_PEN;
                const score = baseScore + behindPen;
                if (baseScore < noGateScore) {
                    noGateScore = baseScore;
                    noGateELane = eLane;
                }
                if (score < bestEScore) {
                    bestEScore = score;
                    bestELane = eLane;
                    bestERawDist = rawDist;
                }
            }
            const isBehind = (eLane: number | undefined): boolean => {
                const e = eLane !== undefined ? laneInfo.get(eLane) : undefined;
                return !!e && -((e.x - info.x) * uF.x + (e.y - info.y) * uF.y) > LANE_BEHIND_FREE;
            };
            const noteReassign = (): void => {
                const st = this.laneReassignStat;
                st.total++;
                if (isBehind(bestELane)) st.behind++;
                if (isBehind(noGateELane)) st.behindNoGate++;
                if (noGateELane !== bestELane) st.flipped++;
            };

            if (this.battleType === 'siege' && info.f === 0) {
                const bestEInfo = bestELane !== undefined ? laneInfo.get(bestELane) : undefined;
                if (bestELane !== undefined && bestEInfo && (bestERawDist <= 520 || (!bestEInfo.guard && bestEInfo.inside < bestEInfo.n))) {
                    noteReassign();
                    this.laneTargets.set(lane, { targetLane: bestELane, x: bestEInfo.x, y: bestEInfo.y });
                    laneClaims.set(bestELane, (laneClaims.get(bestELane) ?? 0) + 1);
                    continue;
                }
                const gatesOnly = this.siegeWithWalls && !this.ringOpen() && info.inside === 0;
                const gates = this.wallGates.filter(b => b.key === 'STONE_GATE');
                const pool = gatesOnly ? gates : [...this.defBuildings, ...gates];
                let bestBld: WarBuilding | undefined, bestBldScore = Infinity;
                for (const b of pool) {
                    if (b.f === info.f || !this.wallStanding(b)) continue;
                    const bClaims = bldClaims.get(b) ?? 0;
                    if (bClaims >= MAX_LANE_ATTACKERS) continue;
                    const d = Math.hypot(b.x - info.x, b.y - info.y);
                    const pen = bClaims * 140;
                    if (d + pen < bestBldScore) {
                        bestBldScore = d + pen;
                        bestBld = b;
                    }
                }
                if (bestBld) {
                    this.laneTargets.set(lane, { targetBld: bestBld, x: bestBld.x, y: bestBld.y });
                    bldClaims.set(bestBld, (bldClaims.get(bestBld) ?? 0) + 1);
                    continue;
                }
            }

            if (bestELane !== undefined) {
                const eInfo = laneInfo.get(bestELane)!;
                noteReassign();
                this.laneTargets.set(lane, { targetLane: bestELane, x: eInfo.x, y: eInfo.y });
                laneClaims.set(bestELane, (laneClaims.get(bestELane) ?? 0) + 1);
            } else if (this.battleType === 'siege' && info.f === 1 && fallbackCityELane !== undefined) {
                // 攻城战守方：若场上敌队均已满 4 队围攻，仍向离城最近的敌队迎击靠拢，不在防区原地发呆
                const eInfo = laneInfo.get(fallbackCityELane)!;
                this.laneTargets.set(lane, { targetLane: fallbackCityELane, x: eInfo.x, y: eInfo.y });
            }
        }
    }

    private search(m: { x: number; y: number; f: number }, radius: number, minRange = 0, reserve = true): WarMan | WarBuilding | null {
        const useR = radius > CELL_M;
        const sideGrid = useR && this.grSideVer === this.sideVer && (m.f === 0 || m.f === 1);
        const map: Map<number, WarMan[]> = sideGrid ? this.grNot[m.f as 0 | 1] : (useR ? this.gr : this.gm); const cell = useR ? CELL_R : CELL_M;
        const span = Math.max(1, Math.ceil(radius / cell));
        const cx = (m.x / cell) | 0, cy = (m.y / cell) | 0;
        const r2 = radius * radius;
        let best: WarMan | WarBuilding | null = null, bd = r2;      // 最近敌人，最后兜底
        let inRange: WarMan | null = null, rd = r2;                // 满员时仍优先选最小射程以外的敌人
        let free: WarMan | WarBuilding | null = null, fd = r2;      // 最近的未满且满足最小射程目标
        // 🔴 [2026-10-15 主人令「让每一队有一个统一的攻击目标」] 优先在本队锁定的目标敌队（prefLane）或贴脸自卫（<65px）范围内分配对手
        const wm = m as Partial<WarMan>;
        const lt = (typeof wm.lane === 'number' && wm.lane >= 0 && !(m as { siegeW?: boolean }).siegeW)
            ? this.laneTargets.get(wm.lane) : undefined;
        const prefLane = lt?.targetLane;
        const guardPost = wm.guardPost;
        const guardLeash2 = guardPost ? radius * radius : Infinity;
        let pBest: WarMan | null = null, pBd = r2;
        let pInRange: WarMan | null = null, pRd = r2;
        let pFree: WarMan | null = null, pFd = r2;
        // 🔴 [2026-10-20 主人令「两军交战总是拥挤在一起」→ 方案二 分路索敌] 野战：优先打自己拴绳带内（正对面）的敌人，
        //    带内一个都没有才落回原有的选法（本队目标敌队 → 全视野最近）。贴脸 65px 内的一律算带内（自卫）。
        const bandHome = (typeof wm.lane === 'number' && wm.key !== undefined) ? this.leashHome(m as WarMan) : null;
        const bandW = bandHome !== null ? LEASH_LAT + Math.max(this.statsFor(wm.key!, m.f as 0 | 1, (m as { hero?: boolean }).hero === true).rng, 65) : 0;
        const bandU = bandHome !== null ? this.leashAxis(m as WarMan)! : this.sideVec[0];
        let bBest: WarMan | null = null, bBd = r2;
        let bInRange: WarMan | null = null, bRd = r2;
        let bFree: WarMan | null = null, bFd = r2;
        const inBand = (o: WarMan, d: number): boolean => bandHome !== null
            && (d < 65 * 65 || Math.abs(this.latAlong(bandU, o.x, o.y) - bandHome) <= bandW);
        // 🔴 [2026-08-17] 投石车/投石机有最小射程：贴太近就抛不出去（DE 同款）。
        //    原来只在**放弹丸**那一步判 tooClose，结果贴脸时「照样扣血、就是不出石弹」——
        //    主人实锤「看不到投石兵的石弹」。改成索敌时就避开太近的目标：
        //    优先挑够得着又打得出的，实在只剩贴脸的才打（总比呆站着强）。
        const minR2 = minRange * minRange;
        // 🔴 [2026-10-12 主人报「士兵挤在墙边也不打城墙」] 攻方近战兵：城外、墙还封着没路进城时，城里的敌兵够不着 ⇒ 不锁定他们，
        //    于是落到下面的城墙兜底（先兵、墙最后，但「兵」够不着就不算兵）。有缺口（flowOpen）则正常追兵。
        const gateFocus = !!lt?.targetBld && lt.targetBld.key === 'STONE_GATE' && this.wallStanding(lt.targetBld);
        const outOnly = m.f === 0 && this.battleType === 'siege' && this.siegeWithWalls && !!wm.key
            && !(m as { siegeW?: boolean }).siegeW && this.statsFor(wm.key, m.f as 0 | 1, (m as { hero?: boolean }).hero === true).rng <= 65
            && (this.ensureGateInfo(), !this.insideRing(m.x, m.y)) && (!this.ringOpen() || gateFocus);
        // 🔴 [2026-10-20 主人报「远程不攻击建筑后，远程兵就在城外转，也进不了城」]
        //    攻方远程在城外、墙还封着：城里的敌兵只在**射程内**才锁（隔墙放箭，同 DE）；射程外的不锁 ——
        //    原来会锁上墙后够不着的兵，朝他走、顶在墙上被推挤着打转（远程又不打墙门，卡死）。
        const rangedOutReach2 = this.rangedHoldsOutside(m as WarMan) ? this.rangedShootReach2(m as WarMan) : 0;
        // 🔴 [2026-10-27 主人令「军队寻敌左右摇摆不定。固定下，野战，攻城战，优先前方」] 下面所有「谁更近」的比较
        //    改用前方加权距离²（frontScore）：正前方按原距离，横向 ×SEARCH_LAT_K、身后 ×SEARCH_BACK_K。
        //    左右两个差不多远的敌人不再来回换，正对面那个稳赢。双方各按自己的前进方向算，仍对称。
        //    分数恒 ≥ 真实距离²，所以下面圈层提前结束（floor 判据）照旧成立；视野半径照旧按真实距离筛。
        // 🔴 [2026-10-27 主人令「防守方优先守城，优先打身后的，或者说是进城的」] 攻城战守方：
        //    进城（墙圈内）或比自己更靠近城心的攻方兵（例：攻方敌战计伏兵出在城外阵位）算「入城者」，
        //    视野内有入城者就先打入城者（按真实距离挑最近），盖过分路带与本队目标。
        const fwdU = this.advanceVec[m.f as 0 | 1];
        const frontScore = (o: WarMan, d: number): number => {
            const fw = (o.x - m.x) * fwdU.x + (o.y - m.y) * fwdU.y;
            const lat2 = Math.max(0, d - fw * fw);
            return (fw >= 0 ? fw * fw : fw * fw * SEARCH_BACK_K * SEARCH_BACK_K) + lat2 * SEARCH_LAT_K * SEARCH_LAT_K;
        };
        const defCity = m.f === 1 ? this.defCityCenter() : null;
        const myCity2 = defCity ? (m.x - defCity.x) ** 2 + (m.y - defCity.y) ** 2 : 0;
        const isIntruder = (o: WarMan): boolean => !!defCity
            && ((o.x - defCity.x) ** 2 + (o.y - defCity.y) ** 2 < myCity2 || this.insideRing(o.x, o.y));
        let iBest: WarMan | null = null, iBd = r2;
        let iInRange: WarMan | null = null, iRd = r2;
        let iFree: WarMan | null = null, iFd = r2;
        bd = Infinity; rd = Infinity; fd = Infinity;
        pBd = Infinity; pRd = Infinity; pFd = Infinity;
        bBd = Infinity; bRd = Infinity; bFd = Infinity;
        const consider = (o: WarMan, d: number): void => {
            if (guardPost && (o.x - guardPost.x) ** 2 + (o.y - guardPost.y) ** 2 > guardLeash2) return;
            if (outOnly && this.insideRing(o.x, o.y)) return;
            if (rangedOutReach2 > 0 && d > rangedOutReach2 && this.insideRing(o.x, o.y)) return;
            const tooNear = minR2 > 0 && d < minR2;
            const open = o.claims < SPREAD_CAP && !tooNear;
            if (isIntruder(o)) {
                if (d < iBd) { iBd = d; iBest = o; }
                if (!tooNear && d < iRd) { iRd = d; iInRange = o; }
                if (open && d < iFd) { iFd = d; iFree = o; }
            }
            const s = frontScore(o, d);
            // 视野内最近敌人永远保留作兜底：巡逻只用于找漏敌，不能因目标已被 4 人锁定
            // 就把眼前敌人当作不存在。未满目标仍走 free，全部满员时才回退 best。
            if (s < bd) { bd = s; best = o; }
            if (!tooNear && s < rd) { rd = s; inRange = o; }
            if (prefLane !== undefined && (o.lane === prefLane || d < 65 * 65)) {
                if (s < pBd) { pBd = s; pBest = o; }
                if (!tooNear && s < pRd) { pRd = s; pInRange = o; }
                if (open && s < pFd) { pFd = s; pFree = o; }
            }
            if (inBand(o, d)) {
                if (s < bBd) { bBd = s; bBest = o; }
                if (!tooNear && s < bRd) { bRd = s; bInRange = o; }
                if (open && s < bFd) { bFd = s; bFree = o; }
            }
            if (open && s < fd) { fd = s; free = o; }
        };
        if (span >= 6) {
            for (let i = 0; i < this.men.length; i++) {
                const o = this.men[i];
                if (o.f === m.f || o.hp <= 0) continue;
                const d = (o.x - m.x) ** 2 + (o.y - m.y) ** 2;
                if (d < r2) consider(o, d);
            }
        } else {
            for (let ring = 0; ring <= span; ring++) {
                // 只有找到未满且满足最小射程的目标才能提前结束；若指定了 prefLane 则须等 pFree 找到才可提前结束。
                // 🔴 [2026-10-20] 野战分路索敌：须等带内空闲目标（bFree）找到才可提前结束
                // 🔴 [2026-10-27] 攻城守方要扫完整个视野找入城者，不提前结束
                if (!defCity && (bandHome !== null ? bFree : (prefLane !== undefined ? pFree : free))) {
                    const floor = (ring - 1) * cell;
                    if (floor > 0 && (bandHome !== null ? bFd : (prefLane !== undefined ? pFd : fd)) < floor * floor) break;
                }
                for (let gx = cx - ring; gx <= cx + ring; gx++) {
                    const isEdgeX = gx === cx - ring || gx === cx + ring;
                    const gyStep = (ring > 0 && !isEdgeX) ? ring * 2 : 1;
                    for (let gy = cy - ring; gy <= cy + ring; gy += gyStep) {
                        const a = map.get(HKEY(gx, gy));
                        if (!a) continue;
                        for (let i = 0; i < a.length; i++) {
                            const o = a[i];
                            if (o.f === m.f || o.hp <= 0) continue;
                            const d = (o.x - m.x) ** 2 + (o.y - m.y) ** 2;
                            if (d < r2) consider(o, d);
                        }
                    }
                }
            }
        }
        const isHero = (m as { hero?: boolean }).hero === true;
        // 入城者 → 分路带 → 本队目标敌队 → 全视野；每档内 空闲 → 够得着 → 最近（候选在 consider 闭包里赋值，故用数组取第一个非空，免得 TS 把它们收窄成 null）
        const manChosen = ([iFree, iInRange, iBest, bFree, bInRange, bBest, pFree, pInRange, pBest, free, inRange, best] as Array<WarMan | WarBuilding | null>)
            .find((c) => c !== null) ?? null;
        // 🔴 [2026-10-13 主人令「攻城武器优先攻击离自己近的城门，城墙」]
        // 🔴 [2026-10-15 主人令「在进攻的途中，攻城武器不打人，直接往敌军中冲，这样不现实」]
        //    1) 若最近的目标城门/城墙/建筑已进入攻城武器自身射程（reach2）⇒ 优先锁定并摧毁该建筑；
        //    2) 若目标建筑尚在射程外（正在进攻行军途中）：
        //       · 远程攻城武器（投石车/弩炮/手推炮/火箭车，rng > 65）：视野内一旦出现阻拦敌军（manChosen），立即停步在安全射程外轰击敌军，绝不盲目冲入敌阵！
        //       · 近战攻城武器（冲车/攻城象，rng <= 65）：若正前方近身（reach + 18px 内）有敌兵阻拦，先撞击开路；否则继续朝城门/建筑推进。
        if ((this.battleType === 'siege' || !!this.deCampaignMapId) && m.f === 0 && (m as { siegeW?: boolean }).siegeW) {
            const mKey = (m as { key?: string }).key ?? '';
            const st = this.statsFor(mKey, m.f as 0 | 1);
            const rng = st.rng ?? 0;
            const reach = Math.max(rng, 65) + this.radiusOf(mKey);
            const reach2 = reach * reach;
            const bw = rng <= 65 && (this.siegeWithWalls || this.wallGates.length > 0) ? this.blockedWall(m as Partial<WarMan>) : null;
            if (bw && bw.f !== m.f) {
                if (reserve) bw.claims++;
                return bw;
            }
            const tier = this.siegeFirstTier(m.f as 0 | 1);
            if (tier.length > 0) {
                let pick: WarBuilding | null = null, pd = Infinity, far: WarBuilding | null = null, fard = Infinity;
                for (const b of tier) {
                    const d = this.bldDist2(m.x, m.y, b);
                    const s = Math.sqrt(d);
                    if (s < fard) { fard = s; far = b; }
                    if (minR2 > 0 && d < minR2) continue;
                    if (s < pd) { pd = s; pick = b; }
                }
                const t = pick ?? far;
                const td2 = t ? this.bldDist2(m.x, m.y, t) : Infinity;
                // 城门/城墙/建筑已在射程内 ⇒ 直接锁定攻城目标
                if (t && td2 <= reach2) {
                    if (reserve) t.claims++;
                    return t;
                }
                // 进攻途中（建筑尚在射程外）：
                // 🔴 [2026-11-09 主人令「攻城武器……最后才是兵」] 远程攻城器不再半路停下打兵，继续走向城门/城墙/建筑；
                //    只留近战冲车被敌兵贴脸挡住（reach + 18px 内）时撞开一条路，否则会被人墙顶死在原地。
                if (manChosen && rng <= 65) {
                    const md2 = (manChosen.x - m.x) ** 2 + (manChosen.y - m.y) ** 2;
                    if (md2 <= (reach + 18) ** 2) {
                        if (reserve) manChosen.claims++;
                        return manChosen;
                    }
                }
                if (t && td2 < r2) { if (reserve) t.claims++; return t; }
                return null;
            }
        }
        // 🔴 [2026-10-14 主人定「士兵攻击顺序：士兵，城门，建筑包括箭塔」「所有都是只打近的」「士兵只认城门，不砍墙」]
        //    攻方士兵（含乱入者）：视野内走得到的兵 → 城墙完整且人在城外时打最近的城门 → 否则打最近的建筑（含箭塔）。
        if ((this.battleType === 'siege' || !!this.deCampaignMapId) && m.f === 0) {
            const mKey = wm.key ?? '';
            const mRng = mKey ? (this.statsFor(mKey, m.f as 0 | 1, isHero).rng ?? 0) : 0;
            const mReach = Math.max(mRng, 65) + (mKey ? this.radiusOf(mKey) : 8);
            const bg = (this.siegeWithWalls || this.wallGates.length > 0) ? this.blockedWall(m as Partial<WarMan>) : null;
            // 🔴 [2026-10-20 主人令「普通远程兵不打墙、城门和建筑，带攻城加成的远程兵照打」]
            //    DE 护甲算法下普通弓弩打石墙（远防 10）/城门（远防 6）每发只扣 1 点，等于白射。
            //    「带攻城加成」= DE 加成表里对建筑护甲类（11 全建筑 / 13 石质防御 / 21 标准建筑 / 22 城墙城门）有正加成。
            // 🔴 [2026-10-21 主人令「远程兵现在是不打建筑，这样是不对的，我的意思是最后打建筑」]
            //    普通远程兵：有敌兵先打敌兵；没有敌兵可打才落到下面打城门/建筑（与近战同一套就近口径）。
            //    「不是视野内，是地图中优先打人」：视野里没兵、但全图还有打得到的敌兵 ⇒ 不锁建筑（由 aimAtRaw 带去打人）。
            if (mRng > 65 && (!mKey || !this.rangedHitsBuildings(mKey, m.f as 0 | 1, isHero))) {
                if (manChosen) {
                    if (reserve) manChosen.claims++;
                    return manChosen;
                }
                if (this.hasRangedMapFoe(m as WarMan)) return null;
            }
            // 近战兵已被墙/门死死顶住（stuckT > 0.35s）且眼前的敌兵不在挥刀距离内 ⇒ 先砍开正挡着自己的这段墙/门，防隔墙锁敌在墙角空抖
            if (manChosen && !(bg && bg.f !== m.f && mRng <= 65 && (wm.stuckT ?? 0) > 0.35 && (manChosen.x - m.x) ** 2 + (manChosen.y - m.y) ** 2 > (mReach + 18) ** 2)) {
                if (reserve) manChosen.claims++;
                return manChosen;
            }
            // 敌战计伏兵全图还有可直达的敌兵时，不提前锁城门/建筑（走 aimAtRaw 去追敌兵）
            if (!manChosen && !isHero && (wm.lane ?? 0) < 0 && !(wm as { siegeW?: boolean }).siegeW
                && !(bg && bg.f !== m.f && mRng <= 65 && (wm.stuckT ?? 0) > 0.35)
                && this.hasReachableAmbushFoe(m as WarMan)) {
                return null;
            }
            this.ensureGateInfo();
            const gatesOnly = this.siegeWithWalls && !this.ringOpen() && !this.insideRing(m.x, m.y);
            // 🔴 [2026-10-15 主人令「让每一队有一个统一的攻击目标」] 若本队已统一锁定某座城门/建筑 targetBld，全队 50 人优先集火该目标，不因门边挤在墙根就改砍旁边的墙
            if (lt?.targetBld && this.wallStanding(lt.targetBld) && (!gatesOnly || lt.targetBld.key === 'STONE_GATE')) {
                const dBld = this.bldDist2(m.x, m.y, lt.targetBld);
                if (dBld < r2) {
                    if (reserve) lt.targetBld.claims++;
                    return lt.targetBld;
                }
            }
            // 🔴 [2026-10-15 主人报「攻方打破城门后，不往里面走」] 被还立着的城门挡住或近战兵已被墙顶住卡位 ⇒ 打这座门/墙
            if (bg && bg.f !== m.f && (bg.key === 'STONE_GATE' || (mRng <= 65 && (wm.stuckT ?? 0) > 0.35))) {
                if (reserve) bg.claims++;
                return bg;
            }
            // 🔴 [2026-10-15 主人令「士兵在攻打建筑的时候，优先攻打最近的建筑，不至于都拥挤在一起」]
            //    撤掉 10-14「墙破后只认中心建筑」：墙已破（或人已在城内）⇒ 打视野内最近的建筑（中心建筑也在其中）；
            //    视野内没有建筑就返回 null，由 aimAtRaw 朝中心建筑走（流场绕缺口），路上见到建筑就近打。
            // 🔴 [2026-10-15 主人令「城门可以和建筑一个级别。就近打」] 墙已破（或人在城内）时城门与建筑同档、谁近打谁
            //    （原只认建筑：破口在别处时，贴着另一座城门的兵视野里没有建筑 ⇒ 锁不上目标、贴门干站）。城墙仍不砍。
            const gates = this.wallGates.filter(b => b.key === 'STONE_GATE');
            const pool = gatesOnly ? gates : [...this.defBuildings, ...gates];
            let t: WarBuilding | null = null, td = r2;
            for (const b of pool) {
                if (b.f === m.f || !this.wallStanding(b)) continue;
                const d = this.bldDist2(m.x, m.y, b);
                if (d < td) { td = d; t = b; }
            }
            // 🔴 [2026-10-15 主人令「优先士兵打兵，其次城门建筑，但是现在兵到了墙根后，也不打墙，也过不去」]
            //    最后一档：视野内兵、城门、建筑都没有，又正被一段墙挡着（blockedWall：1.5 秒内被它推开过、它还立着）⇒ 砍这一段墙。
            //    只砍挡着自己的那段；打穿（hp≤0）即解除碰撞，blockedWall 不再返回它，不会接着砍。
            // 🔴 [2026-10-21 主人令「远程兵没兵的时候会打建筑城门等，但是不要打城墙了」] 远程兵不砍墙段（城门仍打）
            if (!t && bg && bg.f !== m.f && (mRng <= 65 || bg.key === 'STONE_GATE')) {
                t = bg;
            }
            if (t && reserve) t.claims++;
            return t;
        }
        for (const b of this.wallGates) {
            if (manChosen) break;   // 🔴 [2026-10-12] 士兵优先打兵
            // 🔴 [2026-10-12 主人令「优先攻击其他，最后考虑城墙」] 攻方士兵：视野内没敌兵、又没有进城的路时才打墙
            if (this.battleType === 'siege' && m.f === 0 && b !== this.blockedWall(m as Partial<WarMan>)) continue;   // 只打正挡着自己的那段墙
            if (this.battleType === 'siege' && m.f === 0 && b.key !== 'STONE_GATE' && (this.statsFor(wm.key ?? '', 0).rng ?? 0) > 65) continue;   // 远程兵不砍墙
            // 🔴 [2026-08-23] 墙已坍塌 → 不再锁定（兜底循环同样跳过，防全塌）
            if (b.f === m.f || b.hp <= 0 || b.sprite.destroyed || b.sprite.obstructionDisabled) continue;
            const d = (b.x - m.x) ** 2 + (b.y - m.y) ** 2;
            if (d >= r2) continue;
            const tooNear = minR2 > 0 && d < minR2;
            if (b.claims >= SPREAD_CAP && !(m.f === 0 && this.battleType === 'siege')) continue;   // 攻方打墙不封顶（墙靠推挤沿线铺开）
            if (d < bd) { bd = d; best = b; }
            if (!tooNear && d < fd) { fd = d; free = b; }
        }
        const chosen = (pFree ?? pInRange ?? pBest) ?? (free ?? inRange ?? best);
        if (chosen && reserve) chosen.claims++;
        return chosen;
    }

    /** 墙/门/垛段是否还立着（`_DAMAGED` 也算立着；_RUBBLE/已销毁/正在倒塌 = 不立） */
    private wallStanding(b: WarBuilding): boolean {
        if (b.bld) return b.hp > 0 && !b.sprite.destroyed && !b.sprite.collapse && !b.sprite.asset.includes('_RUBBLE');
        return !b.sprite.destroyed && !b.sprite.obstructionDisabled && !b.sprite.collapse && !b.sprite.asset.includes('_RUBBLE');
    }

    /**
     * 🔴 [2026-10-16 主人令「城墙，栅栏这些不需要完全摧毁，可以75%就可以通行，有的50%就剋，有点25%就可以，有点0%，这样城墙被摧毁的样子就多样化。更加真实……但是城门要摧毁」]
     * 🔴 [2026-10-20 主人令「城墙的坍塌不是血量0，是随机形成75.50.25.0四种效果」] 四档改为**随机**（原按列表序号轮流，每座城塌出来都一个样）：
     * 每段城墙/垛墙/栅栏/篱笆第一次用到时随机抽一档，本场不变；达到该剩余血量比例即破口通行并定格对应破损形态。城门与建筑恒为 0（必须打到 0% 完全摧毁）。
     */
    private wallBreachRatio(b: WarBuilding): number {
        if (b.bld || b.key === 'STONE_GATE') return 0;
        let r = this.wallBreachRatios.get(b);
        if (r === undefined) {
            r = ([0.75, 0.50, 0.25, 0] as const)[Math.floor(Math.random() * 4)];
            this.wallBreachRatios.set(b, r);
        }
        return r;
    }

    /**
     * 🔴 [2026-10-20 主人令「城门至城垛为一段。城门坍塌，同时也坍塌一段城墙」「并可以通行士兵，这样可以避免AI寻路」]
     * 城门倒塌时，**两侧**从城门到第一座城垛（`_POST` / 篱笆转角 `CORNER`，城垛本身不塌）之间的城墙一起坍塌：
     *   · 每块按各自随机破口档（wallBreachRatio）定格成 75/50/25/0 四种破损样子之一，全部解除阻挡可通行；
     *   · 沿城门所在那条墙线找：走向按城门附近墙件的实际位置判（不靠素材名），偏离墙线太远的不算；
     *   · 墙件间距取全场墙件最近邻距离的中位数；门心到第一块墙最远放宽到 4 格（门本身占 4 格），之后相邻两块隔得太远（墙线断开/拐角）就停；
     *   · 那一侧门与城垛之间没有墙，就换另一侧；
     *   · 倒塌音只播一次（城门那一下已播），这一段静音塌。
     */
    private collapseGateSideSegment(gate: WarBuilding): void {
        const walls = this.wallGates.filter((b) => b !== gate && b.key !== 'STONE_GATE' && !b.bld);
        if (walls.length < 2) return;
        // 墙件间距：全场墙件最近邻距离的中位数（DE 墙按格逐件摆 ⇒ ≈ 一格斜距）
        const nn: number[] = [];
        for (const a of walls) {
            let best = Infinity;
            for (const b of walls) {
                if (a === b) continue;
                const d = Math.hypot(a.x - b.x, a.y - b.y);
                if (d > 0.5 && d < best) best = d;
            }
            if (best < Infinity) nn.push(best);
        }
        nn.sort((p, q) => p - q);
        const spacing = nn[Math.floor(nn.length / 2)] ?? 40;
        // 🔴 [2026-10-20 修] 墙线走向按**墙件实际位置**判，不靠素材名：木栅栏/篱笆门（如 DARK_GATE_PALISADE）
        //    名字里没有 _SE/_NE，按名字判会判反方向。两条等轴斜线（↘ / ↗）里，取城门附近落在线上墙件多的那条。
        const ul = Math.hypot(24, 12);
        const lines = [{ x: 24 / ul, y: 12 / ul }, { x: 24 / ul, y: -12 / ul }];
        let best = lines[0], bestHits = -1;
        for (const d of lines) {
            let hits = 0;
            for (const b of walls) {
                const vx = b.x - gate.x, vy = b.y - gate.y;
                if (Math.abs(vx * d.x + vy * d.y) > spacing * 5) continue;
                if (Math.abs(vx * d.y - vy * d.x) <= spacing * 0.35) hits++;
            }
            if (hits > bestHits) { bestHits = hits; best = d; }
        }
        // 城垛判定：按墙件**原始**素材名（城垛先塌过会换成残骸贴图，看现贴图会认不出、越过它塌进下一条边）
        const isPost = (b: WarBuilding): boolean => /_POST|CORNER/.test(this.wallOrigAsset.get(b) ?? b.sprite.asset);
        // 沿一侧走：城门本身占 4 格（门 2 + 门塔 2），门心到第一块墙 ≈ 2.5 格 ⇒ 第一步放宽到 4 格，之后每步 ≤ 2.2 格
        const walk = (side: 1 | -1): number => {
            const ux = best.x * side, uy = best.y * side;
            const visited = new Set<WarBuilding>();
            let px = gate.x, py = gate.y, fell = 0;
            for (let n = 0; n < 24; n++) {
                const maxStep = spacing * (n === 0 ? 4 : 2.2);
                let next: WarBuilding | null = null, nextAlong = Infinity;
                for (const b of walls) {
                    if (visited.has(b)) continue;
                    const vx = b.x - px, vy = b.y - py;
                    const along = vx * ux + vy * uy;
                    if (along <= 0.5 || along > maxStep) continue;
                    if (Math.abs(vx * uy - vy * ux) > spacing * 0.5) continue;   // 偏离墙线（拐角另一条边、内外圈）不算
                    if (along < nextAlong) { nextAlong = along; next = b; }
                }
                if (!next || isPost(next)) break;   // 墙线断了 / 到城垛了 → 这一段到此为止
                visited.add(next);
                if (this.wallStanding(next)) {
                    // 从城门向外逐节塌：每节间隔 0.1 秒；先解除阻挡，保证士兵随时可通行
                    this.pendingWallFalls.push({ b: next, at: this.battleSec + 0.1 * (fell + 1) });
                    next.sprite.obstruction = undefined;
                    next.sprite.obstructionDisabled = true;
                    if (next.extraSprites) for (const sp of next.extraSprites) { sp.obstruction = undefined; sp.obstructionDisabled = true; }
                    fell++;
                }
                px = next.x; py = next.y;
            }
            return visited.size + fell;
        };
        // 🔴 [2026-10-21 主人令「城门到城门算一段，城门到城垛也算一段，城门坍塌改为两边城墙都坍塌」] 两侧都塌
        walk(1);
        walk(-1);
    }

    /** 单个墙/门/垛段坍塌（严格对齐 DE empires2_x2_p1.dat）：
     *  - 石墙(Unit 117) / 垛墙(Unit 155)：按 `wallBreachRatio`（75%/50%/25%/0% 四档交错）定格在 D25 / D50 / D75 / FOUNDATION_1X1_RUBBLE，扬起 `FX_WALL_DUST` 尘土并解除阻挡；
     *  - 木栅栏(Unit 72) / 强木栅栏(Unit 119)：按 `wallBreachRatio` 阈值触发 `FX_WALL_DUST` + 切 `FOUNDATION_1X1_RUBBLE`；
     *  - 篱笆(Unit 1062)：按 `wallBreachRatio` 阈值触发 `FX_WALL_DUST` + 切 `BATTLEFIELD:FENCE_RUBBLE`；
     *  - 城门(Unit 64)：必须 0 血完全摧毁，照播 DE 独立 100 帧倒塌动画（`*_GATE_*_DESTR` → `*_GATE_*_RUBBLE`）。 */
    private collapseOneWall(b: WarBuilding, quiet = false): void {
        if (!this.wallOrigAsset.has(b)) this.wallOrigAsset.set(b, b.sprite.asset);
        b.sprite.obstruction = undefined;
        b.sprite.obstructionDisabled = true;
        if (b.extraSprites) for (const sp of b.extraSprites) { sp.obstruction = undefined; sp.obstructionDisabled = true; if (sp.asset.startsWith('DECAMP:')) sp.destroyed = true; }
        // 🔴 [2026-10-15] 墙/门/垛塌都走这里 → 只在这一处播倒塌音，避免重复播放（城门带塌的那一段传 quiet，不重复播）
        if (!quiet) audioManager.play('wall_collapse');
        // 🔴 [2026-10-20 主人令「城门坍塌，同时也坍塌一段城墙」] 必须在下面改贴图之前调：要按城门原贴图判墙线走向
        if (b.key === 'STONE_GATE') this.collapseGateSideSegment(b);
        this.lastCollapseAt = performance.now();
        const br = this.wallBreachRatio(b);
        if (b.sprite.asset.includes('FENCE') || b.rubbleAsset === 'BATTLEFIELD:FENCE_RUBBLE') {
            // 🔴 [2026-10-16 主人令「篱笆的门，在坍塌的时候，错用了栅栏门，请修复，和DE保持一致，依然用篱笆门」
            //    ＋「栅栏和强木栅栏的坍塌怎么 爆炸效果？请检查，和DE保持一致」]
            //    篱笆门或 0% 破口档切 FENCE_RUBBLE；75%/50%/25% 破口档保留原贴图由 drawDecorSprite 绘制参差断木残桩。
            const a = b.sprite.asset;
            b.sprite.collapse = undefined;
            if (b.key === 'STONE_GATE' || br <= 0) {
                b.sprite.asset = 'BATTLEFIELD:FENCE_RUBBLE';
                b.sprite.frame = a.includes('GATE') ? 3 : a.includes('CORNER') ? 2 : (a.includes('POST') || a.endsWith('_N')) ? 4 : a.endsWith('_SE') ? 1 : 0;
            }
            this.spawnFx('FX_WALL_DUST', b.x, b.y - this.elevationLiftAt(b.x, b.y), 0);
        } else if (b.key === 'STONE_WALL' || b.key === 'FORTIFIED_WALL' || b.key === 'WOOD_WALL') {
            b.sprite.collapse = undefined;
            if (b.destrAssets && br > 0) {
                const stageIdx = br >= 0.75 ? 0 : (br >= 0.50 ? 1 : 2);
                b.sprite.asset = 'BUILDINGANIM:' + b.destrAssets[stageIdx];
                b.sprite.frame = 0;
            } else if (b.key !== 'WOOD_WALL' || br <= 0) {
                b.sprite.asset = 'BUILDINGANIM:FOUNDATION_1X1_RUBBLE';
                b.sprite.frame = 0;
            }
            this.spawnFx('FX_WALL_DUST', b.x, b.y - this.elevationLiftAt(b.x, b.y), 0);
        } else if (b.rubbleAsset) {
            this.collapseToRubble(b.sprite, b.rubbleAsset.slice(0, -'_RUBBLE'.length));
        } else {
            b.sprite.destroyed = true;
        }
        b.hp = 0;
    }

    /** 所有可能播放倒塌动画的装饰精灵（城墙/城门/箭塔/城内建筑/营寨）。 */
    private collapsibleSprites(): DecorSprite[] {
        // 同一精灵可能同时挂在两张表上（如箭塔 = arrowTowers + defBuildings）⇒ 用 Set 去重，
        // 否则倒塌帧会被推进两次（播放速度变两倍）。
        const seen = new Set<DecorSprite>();
        const out: DecorSprite[] = [];
        const add = (sp: DecorSprite): void => {
            if (sp.indestructible || seen.has(sp)) return;
            seen.add(sp);
            out.push(sp);
        };
        for (const b of this.wallGates) add(b.sprite);
        for (const t of this.arrowTowers) add(t.sprite);
        for (const b of this.cityBuildings) add(b.sprite);
        // 🔴 [2026-10-15 主人令「有坍塌动画的都是建筑」] 营寨也登记为建筑（只在 defBuildings 里）⇒ 倒塌帧同样要推进
        for (const b of this.defBuildings) add(b.sprite);
        return out;
    }

    /**
     * 预载一件素材的「破损 / 倒塌 / 残骸」整条链（含 DE 同族与通用兜底）。
     * 🔴 [2026-10-15 主人令「所有建筑请和 DE 保持一致……蒙古包和其他建筑一样，都是先燃后塌」]
     *    城寨/蒙古包这类**场景装饰建筑 DE 没有 destruction 素材**（只有一帧静态图），
     *    这里按 `buildingDestructionAssets` 的同族表（棚屋/蒙古包 → DE 黑暗时代民居）与
     *    通用 1×1 兜底一起预载 —— 开战前全部就绪，战斗中切形态才不会因未加载而卡帧。
     */
    ensureDestrAssetsFor(name: string): void {
        this.ensureNatureAsset('BUILDING:' + name + '_DAMAGED');   // DE 部分建筑无破损档：有就切，没有跳过
        this.ensureNatureAsset('BUILDINGANIM:' + name + '_DESTR');
        this.ensureNatureAsset('BUILDINGANIM:' + name + '_RUBBLE');
        const fam = destrFamilyOf(name);
        if (fam !== name) {
            this.ensureNatureAsset('BUILDINGANIM:' + fam + '_DESTR');
            this.ensureNatureAsset('BUILDINGANIM:' + fam + '_RUBBLE');
        }
        this.ensureNatureAsset('BUILDINGANIM:' + DE_DESTR_FALLBACK);
        this.ensureNatureAsset('BUILDINGANIM:' + DE_RUBBLE_FALLBACK);
    }

    /**
     * 让装饰精灵播倒塌动画 → 切残骸：按「自身 → DE 同族 → 通用 1×1」逐级取素材，
     * 有 DESTR 就播（step 里 collapse.t 推进完切 rubble）；无 DESTR 就直接切 rubble。
     * 🔴 [2026-10-15 主人令「所有建筑受伤掉血、血没了就坍塌，和 DE 一样」]
     *    兜底链保证**任何建筑都不会血一归零就凭空消失**（棚屋/蒙古包/哨站一样播 DE 倒塌 → 留残骸）。
     *    时长一律 DE 的 `COLLAPSE_ANIM_DUR`(8.33s)。营寨装饰不是建筑，永不走这里。
     */
    private collapseToRubble(sprite: DecorSprite, name: string, customRubble?: string): void {
        if (sprite.indestructible) return;
        const destr = destrCandidatesOf(name).find((a) => this.natureCache[a]?.img?.complete);
        const rubble = rubbleCandidatesOf(name, customRubble).find((a) => this.natureCache[a]?.img?.complete) ?? null;
        if (destr) {
            sprite.asset = destr;
            sprite.frame = 0;
            sprite.collapse = { t: 0, dur: COLLAPSE_ANIM_DUR, rubbleAsset: rubble };
        } else if (rubble) {
            sprite.asset = rubble;
            sprite.frame = 0;
        }
    }

    /**
     * 登记一座可攻击建筑（有血量、会掉血、血归零走 DE 倒塌链）。
     * 🔴 [2026-10-15 主人令「我们算建筑，有坍塌动画的都是建筑」] 营寨（帐篷/营帐/装饰蒙古包/哨站/营寨塔）
     *    也走这里登记 → 它们和城内建筑同一条链（受伤掉血 → 血没就塌）。
     * ⚠️ `f` 必须传对阵营：索敌一律跳过同阵营（`b.f === m.f`），
     *    否则会出现「攻城武器砸自己营」「守方把自己的帐篷挑成中心建筑」这类污染。
     * @param f 0 = 攻方营寨 / 1 = 守方建筑（默认 1）
     */
    registerDefBuilding(sp: DecorSprite, name: string, tower?: ArrowTower, kind?: string, f: 0 | 1 = 1): void {
        if (sp.indestructible) return;
        const key = 'BLD:' + (kind ? kind + ':' : '') + name;
        const st = WALL_GATE_STATS[key] ?? (WALL_GATE_STATS[key] = deBuildingStats(name, kind));
        this.defBuildings.push({ f, key, x: sp.x, y: sp.y, hp: st.hp, maxHp: st.hp, claims: 0, claimsNext: 0, atkNext: 0, atkers: 0, sprite: sp, bld: { name, tower } });
        for (const fk of ['FX_FIRE_SMALL', 'FX_FIRE_SMALL_R', 'FX_FIRE_WIN_S', 'FX_FIRE_MEDIUM', 'FX_FIRE_MEDIUM_R', 'FX_FIRE_ROOF', 'FX_FIRE_LARGE', 'FX_FIRE_LARGE_R']) {
            this.ensureFx(fk);
        }
    }

    /** 中心建筑：只在攻城战选，**只在守方建筑里选**（营寨是攻方建筑，永远不参与）。
     *  城堡优先，其次城镇中心，都没有取离城内建筑群中心最近的一栋（箭塔除外）。 */
    private pickCenterBuilding(): WarBuilding | null {
        if (this.battleType !== 'siege') return null;
        const list = this.defBuildings.filter(b => b.f === 1 && !b.bld!.tower);
        if (list.length === 0) return null;
        const castle = list.find(b => b.key.startsWith('BLD:CASTLE:') || b.bld!.name.includes('CASTLE'));
        if (castle) return castle;
        const tc = list.find(b => b.bld!.name.includes('TOWN_CENTER'));
        if (tc) return tc;
        const cx = list.reduce((n, b) => n + b.x, 0) / list.length, cy = list.reduce((n, b) => n + b.y, 0) / list.length;
        let pick = list[0], pd = Infinity;
        for (const b of list) { const d = (b.x - cx) ** 2 + (b.y - cy) ** 2; if (d < pd) { pd = d; pick = b; } }
        return pick;
    }

    /**
     * 城墙/城门的「保底被摧毁时间」：从第一次挨打算起，血量不低于按保底时间线性掉到 0 的那条线 ⇒ 人再多也快不过保底。
     * 🔴 [2026-10-22 主人「现在城门有点好打，请略微加点难度。或者像建筑一样，设计一个时间点」]
     *    自爆兵（爆破手等）那条伤害路也吃保底；两条伤害路都吃（另一处在正面攻击的 dmg 结算里）。
     * 🔴 [2026-10-27 主人令「按大城/中城/险要/小城/城寨设不同保底时间」「城墙不要保底…整体时间下调」]
     *    保底改由 CITY_TYPE_GATE_FLOOR_SEC 按据点类型取；**城墙不设保底**（非城门在这里直接 return）。
     * 🔴 [2026-11-01] 同表再按**门材质**分三档（木栅/篱笆门 · 石城门 · 加固城门），
     *    现行值见 Scene13CombatMath.CITY_TYPE_GATE_FLOOR_SEC（大城 26/32/15、中城 20/24/12、
     *    险要 20/24/11、小城 14/16/9、城寨 8/9/6 秒）；本函数只按 maxHp 认出三档。
     *    （城内建筑的保底在 onDefBuildingHit，按占地 + 城型倍率。）
     */
    private applyWallGateFloor(b: WarBuilding): void {
        if (b.bld || b.hitAt === undefined || b.key !== 'STONE_GATE') return;
        const ct = this.defenderCityType;
        let floorSec = 14;
        if (b.key === 'STONE_GATE') {
            // 🔴 [2026-11-01 主人令「只改城门保底时间」] 按门材质取档（木栅/篱笆门 / 石城门 / 加固城门）
            const row = ct ? CITY_TYPE_GATE_FLOOR_SEC[ct] : undefined;
            floorSec = row
                ? (b.maxHp >= WALL_GATE_STATS.FORTIFIED_GATE.hp ? row.fortified
                    : b.maxHp <= WALL_GATE_STATS.WOOD_WALL.hp ? row.wood
                        : row.stone)
                : (b.maxHp >= WALL_GATE_STATS.FORTIFIED_GATE.hp ? 42
                    : b.maxHp <= WALL_GATE_STATS.WOOD_WALL.hp ? 20
                        : 35);
        }
        const minHp = b.maxHp * (1 - (this.battleSec - b.hitAt) / floorSec);
        if (b.hp < minHp) b.hp = minHp;
    }

    /** 建筑挨打后的表现：血≤50% 换破损贴图；血≤0 倒塌成残骸并停火。 */
    private onDefBuildingHit(b: WarBuilding): void {
        const sp = b.sprite, name = b.bld!.name;
        // 🔴 [2026-10-15 主人令「建筑被击毁的又太快了……按占的格子多少来设计，不要太长，比现在稍微长一点就行」]
        //    保底时间 = BLD_MIN_DESTROY_BASE + BLD_MIN_DESTROY_PER_SIDE × 占地边长（1×1 箭塔 7 秒 / 2×2 民居 10 / 3×3 兵营 13 / 4×4 城镇中心·城堡 16）。
        //    从首次挨打（hitAt）算起，血量不低于按保底时间线性掉到 0 的那条线 ⇒ 人再多也快不过保底；人少打得慢照常按实际伤害。
        //    实测改前（小城安定）：民居 7.4 秒、磨坊 10.1、铁匠铺 7.5、城镇中心 12 —— 大小建筑倒得一样快。
        if (sp.destroyed || sp.collapse || sp.asset.includes('_RUBBLE')) return;
        if (b.hitAt !== undefined) {
            const ct = this.defenderCityType;
            const cityMult = (ct && CITY_TYPE_BLD_FLOOR_MULT[ct]) ? CITY_TYPE_BLD_FLOOR_MULT[ct] : 1.0;
            const floorSec = (BLD_MIN_DESTROY_BASE + BLD_MIN_DESTROY_PER_SIDE * bldFootprintSide(name)) * cityMult;
            const minHp = b.maxHp * (1 - (this.battleSec - b.hitAt) / floorSec);
            if (b.hp < minHp) b.hp = minHp;
        }
        if (b.hp <= 0) {
            if (b.bld!.tower) b.bld!.tower.down = true;
            for (const t of this.castleTowers) if (t.sprite === sp) t.down = true;
            for (const t of this.arrowTowers) if (t.sprite === sp) t.down = true;
            sp.obstruction = undefined;
            sp.obstructionDisabled = true;
            if (Array.isArray((sp as any).annexSprites)) for (const ax of (sp as any).annexSprites) { ax.destroyed = true; ax.obstruction = undefined; ax.obstructionDisabled = true; }
            audioManager.play('building_collapse');
            this.collapseToRubble(sp, name);
            if (!sp.collapse && !sp.asset.includes('_RUBBLE')) sp.destroyed = true;
        } else if (b.hp <= b.maxHp * 0.5) {
            const dmg = 'BUILDING:' + name + '_DAMAGED';
            if (sp.asset !== dmg && this.natureCache[dmg]?.img?.complete) { sp.asset = dmg; sp.frame = 0; }
        }
    }

    /** 记录一座守城建筑（供 30 秒随机三形态 + 未坍塌射箭用）。name = 素材名（如 ASIA_HOUSE_AGE3 / CHIN_CASTLE_AGE3）。 */
    trackCityBuilding(sp: DecorSprite, kind?: string, customName?: string): void {
        const name = customName || (sp.asset.startsWith('BUILDING:') ? sp.asset.slice('BUILDING:'.length) : sp.asset.replace(/^DECAMP:/, ''));
        // 🔴 [2026-10-15 主人令「九建筑和箭塔一样的攻击效果和特效」] 射程/装填/攻击力与城墙内侧箭塔同档
        //    （瞭望 320/2.2/5、警戒 360/2.0/6、高级 400/1.8/7），不再用窗台冷箭（240/3.2/3）。
        const towerProfile = (this.defenderCityType === 'small_city' || this.defenderCityType === 'stockade')
            ? { range: 320, reload: 2.2, atk: 5 }
            : (this.defenderCityType === 'medium_city' || this.defenderCityType === 'pass')
                ? { range: 360, reload: 2.0, atk: 6 }
                : { range: 400, reload: 1.8, atk: 7 };
        this.cityBuildings.push({
            sprite: sp,
            name,
            cd: 1.0 + Math.random() * 2.5, // 错开初始开火时刻
            range: towerProfile.range,
            reload: towerProfile.reload,
            atk: towerProfile.atk,
        });
        this.registerDefBuilding(sp, name, undefined, kind);
        this.ensureProj('PROJ_ARROW');
        this.ensureProj(DEF_BLD_PROJ);   // 火箭连射素材开战前预载（中途懒加载会卡素材闸）
        // 🔴 开战前预载破损/残骸/倒塌动画素材（否则切形态时 pending>0 整场冻结）
        // 🔴 [2026-10-15 主人令「所有建筑和 DE 一致、蒙古包也先燃后塌」] 改走同族链+通用兜底预载：
        //    棚屋/蒙古包/哨站这些 DE 没有 destruction 素材的，也要在开战前把兜底素材备齐
        this.ensureDestrAssetsFor(name);
    }

    /**
     * 🔴 [2026-08-29 主人需求] 城墙内侧并列箭塔开火：
     *    找射程内最近的攻方士兵（f=0），冷却到点齐射火箭（fireDefBuildingVolley，2026-11-04 起）+
     *    🔴 [主人需求] 真实穿透伤害（一发 = atk，照 DE 箭塔科技 5/6/7、城堡 11）。
     *    塔在 30 秒随机切成破损/残骸（或保持完整继续射）后才停止射击。
     */
    private stepArrowTowers(dt: number): void {
        if (this.battleType !== 'siege' && !this.deCampaignMapId) return;
        for (const t of this.arrowTowers) this.stepTowerShoot(t, dt);
        for (const c of this.castleTowers) this.stepTowerShoot(c, dt);
        // 🔴 [2026-09-16 主人定「战术模式中防守方所有没有坍塌的建筑都可以射箭」]：
        //    普通未坍塌建筑（兵营/磨坊/民居/马厩/TC等）窗台民兵冷箭
        for (const b of this.cityBuildings) this.stepCityBuildingShoot(b, dt);
    }

    /** 单座塔/城堡：射程内有攻方士兵就按装填齐射一轮火箭，每支真实穿透伤害（见 fireDefBuildingVolley）。 */
    private stepTowerShoot(t: ArrowTower, dt: number): void {
        if (t.down || t.sprite.destroyed || t.sprite.collapse) return;   // 已塌不再射
        // 🔴 塔贴图未加载（素材不存在/未就绪）→ 不画也不射（看不见的塔开火更假）
        const towerNa = this.natureCache[t.sprite.asset];
        if (!towerNa?.img?.complete) return;
        t.cd -= dt;
        if (t.cd > 0) return;
        // 塔顶开火点：贴图锚点在塔基，抬到塔身上部
        const isCastle = this.castleTowers.includes(t);
        const name = t.sprite.asset.replace(/^BUILDING:/, '');
        const shooters = isCastle ? DEF_BLD_SHOOTERS_CASTLE : defBuildingShooters(name);
        if (!this.fireDefBuildingVolley(t.x, t.y, UNIT_PX * 0.8, t.range, t.atk, shooters, name)) { t.cd = 0.25; return; }
        // 【攻】振己威：攻速加成（装填缩短），与士兵同口径
        t.cd = t.reload / (this.skillFrenzyTimer[1] > 0 ? SKILL_FRENZY_ATKSPD : 1.0);
    }

    /**
     * 🔴 [2026-11-04 主人令「所有据点的建筑都可以射击，射击才用火箭连射」+ 同日「不要做连续一个点射 5 箭，
     *    除了弩不符合历史」] 守方建筑一轮齐射 = **建筑里几名弓手各从一个射口放一支火箭**：
     *    · 射口沿建筑上沿横向排开（按占地宽度），不是同一点连发；
     *    · 几支差不多同时松弦，每支随机错开 0~DEF_BLD_RELEASE_JITTER 秒；
     *    · 每支各挑射程内一个攻方兵（可重复挑中同一人），落点各自独立；
     *    · 每支单独结算一次 DE 箭塔穿透伤害（射中谁伤谁，画面与伤害一致）。
     *    支数 = 里面的弓手数，照 DE「驻军越多箭越多」按建筑大小定（defBuildingShooters）。
     *    箭塔 / 城堡 / 城内建筑三条射击路共用这一处。射程内无敌返回 false。
     */
    private fireDefBuildingVolley(baseX: number, baseY: number, lift: number, range: number, atk: number, shooters: number, name: string): boolean {
        const fireY = baseY - lift;
        const srcElev = this.elevationLevelAt(baseX, baseY);
        // 射程内全部攻方士兵（受高地平滑射程加成：每高 1 级射程 +5%，最高 +35%）
        const inRange: WarMan[] = [];
        for (const m of this.men) {
            if (m.f !== 0 || m.hp <= 0) continue;
            const dElev = srcElev - this.elevationLevelAt(m.x, m.y);
            const elevRangeMul = dElev > 0.2 ? (1.0 + Math.min(7, dElev) * 0.05) : 1.0;
            const effRange = range * DE_RULER_K * elevRangeMul;   // 塔档按旧尺（1 格 = 40px）记数，换到地图尺
            if ((m.x - baseX) ** 2 + (m.y - fireY) ** 2 <= effRange * effRange) inRange.push(m);
        }
        if (inRange.length === 0) return false;
        // 🔴 [2026-11-08 主人令「建筑射箭套用音效，arrow_storm.aud，不要其他的。但是是一个10秒的，不要连播」]
        //    箭塔放箭只播 arrow_storm（10s 整段），不再播 tower_arrow_flame、也不叠别的音效；
        //    12s 冷却由 AudioManager 管（10s + 2s 空档），所以是多座塔同时开火也只起一段，不会连播。
        audioManager.play('arrow_storm');
        // 射口横向排开：占地边长（格）× 地图尺的 0.7 作为射口总宽，单个弓手居中
        const span = shooters > 1 ? bldFootprintSide(name) * DE_TILE_PX * 0.7 : 0;
        const startLift = this.elevationLiftAt(baseX, baseY);
        const speed = PROJ_SPEED_PX[DEF_BLD_PROJ] ?? PROJ_SPEED_PX.PROJ_ARROW ?? 440;
        const frenzy = this.skillFrenzyTimer[1] > 0 ? SKILL_FRENZY_DMG : 1.0;
        for (let i = 0; i < shooters; i++) {
            const alive = inRange.filter((m) => m.hp > 0);
            if (alive.length === 0) break;
            const foe = alive[(Math.random() * alive.length) | 0];
            const fx = baseX + (shooters > 1 ? (i / (shooters - 1) - 0.5) * span : 0);
            const fy = fireY + (Math.random() - 0.5) * UNIT_PX * 0.2;
            // 真实伤害：穿透，一发 = atk（DE 箭塔科技 5/6/7、城堡 11）；吃守方八环 sideBonus[1] · 白热化，
            // 以及 DE 高地伤害倍率（高打低 +25%、低打高 -25%）。远程：不计围攻人数、不吃围殴加成。
            const target = this.statsFor(foe.key, foe.f, !('sprite' in foe) && foe.hero === true);
            const dmg = Math.max(1, atk - target.pierceArmor);
            const dElev = srcElev - this.elevationLevelAt(foe.x, foe.y);
            const elevDmgMul = dElev >= 0.4 ? 1.25 : (dElev <= -0.4 ? 0.75 : 1.0);
            const skillMul = frenzy * this.panicTakenMul(foe) * this.shieldTakenMul(foe);
            foe.hp -= dmg * elevDmgMul * this.sideBonus[1] * this.attritionMul() * skillMul
                * (foe.hero ? HERO_DAMAGE_TAKEN : 1);   // 玩家免伤，与士兵刀箭同口径
            // 🔴 [2026-09-09] 玩家被射倒走落马重整（heroDown），不变尸体永久离场
            if (foe.hp <= 0) {
                if (foe.hero) this.heroDown(foe);
                else this.pushCorpse(foe);
            }
            const ax = foe.x - fx, ay = foe.y - fy;
            const ad = Math.hypot(ax, ay) || 1;
            this.arrows.push({
                x: fx, y: fy,
                dx: ax / ad, dy: ay / ad, len: ad,
                t: 0, dur: ad / speed, f: 1, proj: DEF_BLD_PROJ,
                delay: Math.random() * DEF_BLD_RELEASE_JITTER,
                towerFlight: { startLift, endLift: this.elevationLiftAt(foe.x, foe.y) },
            });
        }
        return true;
    }

    /**
     * 🔴 [2026-09-16 主人定「战术模式中防守方所有没有坍塌的建筑都可以射箭」]：
     *    普通未坍塌建筑（兵营/磨坊/民居/马厩/TC等）齐射火箭（2026-11-04 起，见 fireDefBuildingVolley），
     *    攻击/射程/装填与城墙内侧箭塔同档（瞭望 5/320/2.2、警戒 6/360/2.0、高级 7/400/1.8）。
     *    关键规则：坍塌即停火。未坍塌时正常射击；一旦切为残骸或被投石车砸毁，立即熄火！
     *    （注：旧版城池的城堡已在 castleTowers 中射击，这里跳过避免重复）。
     */
    private stepCityBuildingShoot(b: CityBuildingEntry, dt: number): void {
        // 城堡已在 castleTowers 独立射击（旧版城池才有），跳过；新版城池里城堡只登记为普通建筑，照常射
        if (b.name.includes('CASTLE') && this.castleTowers.some((c) => c.sprite === b.sprite)) return;
        if (this.arrowTowers.some((t) => t.sprite === b.sprite)) return;
        // 坍塌即停火：已销毁、正在倒塌、或已切成 RUBBLE 残骸，立即停止射击
        if (b.sprite.destroyed || b.sprite.collapse || b.sprite.asset.includes('_RUBBLE')) return;
        // 建筑贴图未就绪不射
        const bNa = this.natureCache[b.sprite.asset];
        if (!bNa?.img?.complete) return;

        b.cd = (b.cd ?? 0) - dt;
        if (b.cd > 0) return;

        // 窗台/屋檐开火点：贴图锚点在底基，抬到建筑中上部
        const shooters = defBuildingShooters(b.name);
        if (!this.fireDefBuildingVolley(b.sprite.x, b.sprite.y, UNIT_PX * 0.6, b.range ?? 320, b.atk ?? 5, shooters, b.name)) {
            b.cd = 0.3;   // 无目标或超出射程，稍后再寻
            return;
        }
        // 【攻】振己威：攻速加成（装填缩短），与士兵同口径
        b.cd = (b.reload ?? 2.2) / (this.skillFrenzyTimer[1] > 0 ? SKILL_FRENZY_ATKSPD : 1.0);
    }

    /**
     * 范围伤（象兵）。
     * 伤害按 DE 公式逐个受害者算：dmgVs(攻+加成−防) / reload，再乘八环 sideBonus 与围殴。
     */
    /**
     * 【战场白热化】当前全场伤害倍率（见 ATTRITION_START_SEC）。
     * 只按本场已打的真实秒数算，攻守同一个值 —— 双方一起变快，相对强弱不变。
     */
    /** 【混】乱阵受伤倍率：混乱中的兵（不含行军入场中、玩家本人、攻城器械）受一切伤害 ×2，其余 ×1 */
    private panicTakenMul(m: WarMan): number {
        if (!this.unitHasPanic(m)) return 1;
        return (this.skillPanicTimer?.[m.f] ?? 0) <= 0 && m.casterPanic ? CASTER_PANIC_TAKEN : SKILL_PANIC_TAKEN;
    }

    private attritionMul(): number {
        const over = this.battleSec - ATTRITION_START_SEC;
        if (over <= 0) return 1;
        return Math.min(ATTRITION_CAP, 1 + over / ATTRITION_RAMP_SEC);
    }

    private splash(m: WarMan, radius: number, shooter: WarType, dt: number, mult = 1): void {
        const span = Math.max(1, Math.ceil(radius / CELL_M));
        const cx = (m.x / CELL_M) | 0, cy = (m.y / CELL_M) | 0;
        const frenzyMul = this.frenzyDmgMul(m) * this.frenzyAtkSpdMul(m);   // 与主伤害同口径：伤害 × 攻速（连续伤害模型里攻速也折进 DPS）
        for (let gx = cx - span; gx <= cx + span; gx++) {
            for (let gy = cy - span; gy <= cy + span; gy++) {
                const a = this.gm.get(HKEY(gx, gy));
                if (!a) continue;
                for (const o of a) {
                    if (o.f === m.f || o.hp <= 0) continue;
                    if ((o.x - m.x) ** 2 + (o.y - m.y) ** 2 > radius * radius) continue;
                    // 范围伤不挖「盲区空洞」：贴脸的敌人照样吃溅射（最小射程只管分配新目标，见 canKeepTarget 头注）。
                    // 范围伤：近战（战象踩踏）计入围攻并吃围殴加成；远程（投石车等）都不吃（见 isRangedWeapon）
                    const dps = dmgVs(shooter, this.statsFor(o.key, o.f, o.hero === true)) * mult * frenzyMul / shooter.reload;
                    const takenSkillMul = this.shieldTakenMul(o) * this.panicTakenMul(o);
                    if (!isRangedWeapon(shooter)) o.atkNext++;
                    if (dps > 0) {
                        o.hurtBy = m;
                        o.hurtAt = this.battleSec;
                    }
                    o.hp -= dps * this.sideBonus[m.f] * gangMulBy(shooter, o) * this.attritionMul() * takenSkillMul * dt
                        * (o.hero ? HERO_DAMAGE_TAKEN : 1)   // 范围伤同样给玩家免伤
                        * this.passWallTaken(o);
                    if (o.hp <= 0) this.onManKilled(o, m);
                }
            }
        }
        // 🔴 [2026-10-13 全面审计抓出·已修] **自爆伤害原本只遍历兵网格 `this.gm`，建筑不在其中** ——
        //    爆破兵/火焰骆驼的 `bonus 11:1200 / 800`（对石质防御 / 建筑）是**永远用不到的死值**：
        //    够得着（<65px）就自爆只炸小兵，够不着就永远砸不到，对墙/门伤害恒为 0。
        //    这里把**城墙 / 城门 / 城内建筑**一并纳入自爆范围，并复用与普通攻击**逐字同一条**的
        //    破损档与 0 血破坏链（`onDefBuildingHit` + D25/D50/D75 + 解碰撞），不另写一份。
        //    倍率 `SUICIDE_BLD_MULT` 说明见常量定义处。
        if (SUICIDE_TYPES.has(m.key)) {
            for (const b of [...this.wallGates, ...this.defBuildings]) {
                if (b.hp <= 0 || b.sprite.destroyed || b.sprite.obstructionDisabled) continue;
                if ((b.x - m.x) ** 2 + (b.y - m.y) ** 2 > radius * radius) continue;
                const bdps = dmgVs(shooter, WALL_GATE_STATS[b.key] ?? WALL_GATE_STATS.STONE_WALL) * mult * frenzyMul * SUICIDE_BLD_MULT / shooter.reload;
                b.atkNext++;
                if (b.hitAt === undefined) b.hitAt = this.battleSec;
                b.hp -= bdps * this.sideBonus[m.f] * dt;
                this.applyWallGateFloor(b);
                if (b.destrAssets && b.maxHp > 0 && b.hp > 0 && !b.sprite.collapse) {
                    const ratio = b.hp / b.maxHp;
                    let stage = -1;
                    if (ratio <= 0.25) stage = 2;
                    else if (ratio <= 0.5) stage = 1;
                    else if (ratio <= 0.75) stage = 0;
                    if (stage >= 0) {
                        const asset = 'BUILDINGANIM:' + b.destrAssets[stage];
                        if (b.sprite.asset !== asset) { b.sprite.asset = asset; b.sprite.frame = 0; }
                    }
                }
                if (b.bld) this.onDefBuildingHit(b);
                if ((b.key === 'STONE_WALL' || b.key === 'FORTIFIED_WALL' || b.key === 'WOOD_WALL' || b.key === 'STONE_GATE') && b.hp <= b.maxHp * this.wallBreachRatio(b) && !b.sprite.obstructionDisabled && !b.sprite.collapse && !b.sprite.destroyed) {
                    this.collapseOneWall(b);
                }
            }
        }
    }

    /**
     * 列阵推进：整体平移 + 前锋线接触解除（见 MARCH_REL）。
     * 待命阶段不推进（那时全军静止渐显）；解除后本方法整场空转。
     */
    private marchTick(dt: number, deploying: boolean): void {
        if (!this.marching || deploying) return;
        // 阵型速度 = 本方列阵兵里**最慢**的那个。
        // 阵型行军的定义就是全队迁就最慢的人 —— 不这么做骑兵会把步兵甩下，队形当场散架。
        const spdMin = [Infinity, Infinity];
        let anyMarcher = false;
        for (const m of this.men) {
            if (m.hp <= 0 || !m.march) continue;
            anyMarcher = true;
            const sp = this.statsFor(m.key, m.f, m.hero === true).spd;
            if (sp < spdMin[m.f]) spdMin[m.f] = sp;
        }
        if (!anyMarcher) { this.marching = false; return; }   // 列阵那批没了（理论上到不了），直接放开
        for (let f = 0; f < 2; f++) if (spdMin[f] < Infinity) this.adv[f] += spdMin[f] * dt;
        // 前锋线 = 本方最靠前那排出兵口的 x ± 已推进距离。
        // 阵型是刚体，直接由锚点算即可，不受个别掉队/落单兵影响（拿存活兵均值算会被拖后腿）。
        if (this.spawnBases) {
            const baseDist = Math.hypot(this.spawnBases[1].x - this.spawnBases[0].x, this.spawnBases[1].y - this.spawnBases[0].y);
            let front0 = 0, front1 = 0;
            const u0 = this.advanceVec[0], u1 = this.advanceVec[1];
            for (const sp of this.spawns) {
                if (sp.commander || sp.playerElite) continue;
                if (sp.f === 0) {
                    const p = (sp.x - this.spawnBases[0].x) * u0.x + (sp.y - this.spawnBases[0].y) * u0.y;
                    if (p > front0) front0 = p;
                } else {
                    const p = (sp.x - this.spawnBases[1].x) * u1.x + (sp.y - this.spawnBases[1].y) * u1.y;
                    if (p > front1) front1 = p;
                }
            }
            if (this.deCity) front1 = Math.min(front1, 320);
            const marchedDist = this.adv[0] + this.adv[1];
            // 攻城战守方第一波在城外列阵（defOutsideBase）时，spawnBases[1] 仍在城心，按基座算的剩余距离比真实两军前锋间距大数百像素；
            // 同时实测场上两军最前排存活单位沿推进轴的真实间距 liveGap，任一达到 MARCH_REL 即刻解除行军展开接战。
            let maxP0 = -Infinity, minP1 = Infinity;
            for (const m of this.men) {
                if (m.hp <= 0 || m.siegeW) continue;
                const p = (m.x - this.spawnBases[0].x) * u0.x + (m.y - this.spawnBases[0].y) * u0.y;
                if (m.f === 0) { if (p > maxP0) maxP0 = p; }
                else { if (p < minP1) minP1 = p; }
            }
            // 攻城战若守军全在城内，攻方前锋推进到离城门/外墙 MARCH_REL 以内也算看到城防目标并展开接战
            if (this.battleType === 'siege' && this.wallGates.length > 0) {
                for (const b of this.wallGates) {
                    if (b.f === 0 || !this.wallStanding(b)) continue;
                    const p = (b.x - this.spawnBases[0].x) * u0.x + (b.y - this.spawnBases[0].y) * u0.y;
                    if (p < minP1) minP1 = p;
                }
            }
            const liveGap = (maxP0 > -Infinity && minP1 < Infinity) ? (minP1 - maxP0) : Infinity;
            if (marchedDist >= 180 && (baseDist - (front0 + this.adv[0] + front1 + this.adv[1]) < MARCH_REL || liveGap < MARCH_REL)) {
                this.marching = false;
                this.holdLanes.clear();
                for (const m of this.men) {
                    m.march = false;   // 全军同时解除，双方一起炸开接战
                    m.noFoeSec = LANE_REGROUP_SEC;
                    m.stuckT = 0;
                    m.netT = 0;
                }
            }
        }
    }

    /**
     * 🔴 [2026-10-12 主人令] 流场寻敌：以中心建筑为目标，把还立着的墙/建筑当障碍，算出每个地块到中心的步数。
     * 士兵沿「步数递减」的方向走，墙塌出缺口后自然绕进城；墙全封死时没有路 ⇒ 返回 INF，退回旧行为（打墙）。
     * 地块坐标与 resolveWorldObstructions 同一套：a = x/TW + y/TH，b = y/TH − x/TW（以画布中心为原点）。
     */
    private buildFlowField(): void {
        this.flowBuiltAt = this.battleSec;
        if (this.battleType !== 'siege' || !this.siegeWithWalls || !this.canvas) { this.flowDist = null; this.defGateFlow = null; return; }
        this.buildDefFlowField();
        if (this.centerBld === undefined) this.centerBld = this.pickCenterBuilding();
        const goal = this.centerBld;
        if (!goal || goal.hp <= 0) { this.flowDist = null; return; }
        const TW = TAC_TILE_W, TH = TAC_TILE_H;
        const S = FLOW_SUB;   // 每个地块切 S×S 小格：1 格宽的缺口才走得通
        const R = (Math.ceil(TAC_MAP_HALF_W / TW + TAC_MAP_HALF_H / TH) + 2) * S;
        const N = 2 * R + 1;
        const cx = this.worldCX, cy = this.worldCY;
        const ab = (x: number, y: number): [number, number] => {
            const dx = x - cx, dy = y - cy;
            return [(dx / TW + dy / TH) * S, (dy / TH - dx / TW) * S];
        };
        // 🔴 [2026-10-15 主人报「攻方打破城门后，不往里面走。都拥挤在城墙这里」] 险要有内外两圈：外圈破了、内圈门墙还全立着
        //    ⇒ 城外到中心建筑无路 ⇒ 流场全 INF、不接管 ⇒ 兵直线奔中心、顶在外圈墙上（实测独松关破门 14 秒后进城 0/608）。
        //    这时把还立着的城门当「可通行」再算一遍：兵从缺口进外圈、走到内圈门前，被门挡住就打门（见 search 攻方士兵段）。
        //    墙一处未破时不走这条（门前集结照旧）。
        this.ensureGateInfo();
        const INF = 32767;
        const queue = new Int32Array(N * N);
        const [ga0, gb0] = ab(goal.x, goal.y);
        const ga = Math.round(ga0), gb = Math.round(gb0);
        const run = (viaGate: boolean): { dist: Int16Array; blocked: Uint8Array } => {
            const blocked = new Uint8Array(N * N);
            for (const sp of this.decorSprites) {
                const ob = sp.obstruction;
                if (!ob || sp.obstructionDisabled || sp.destroyed || sp === goal.sprite) continue;
                if (viaGate && this.gateSpriteSet?.has(sp)) continue;
                const [ca, cb] = ab(sp.x, sp.y);
                const wallOb = this.wallBySprite?.has(sp);
                const ox = (wallOb ? 0.70 : ob.x + 0.25) * S, oy = (wallOb ? 0.70 : ob.y + 0.25) * S;   // 墙件用 0.70 格（相邻 1 格墙严封，险要双层墙 2 格夹道留出 3 小格通道）
                for (let a = Math.floor(ca - ox); a <= Math.ceil(ca + ox); a++) {
                    for (let b = Math.floor(cb - oy); b <= Math.ceil(cb + oy); b++) {
                        if (Math.abs(a - ca) >= ox || Math.abs(b - cb) >= oy) continue;
                        if (a < -R || a > R || b < -R || b > R) continue;
                        blocked[(a + R) * N + (b + R)] = 1;
                    }
                }
            }
            for (let a = ga - 4 * S; a <= ga + 4 * S; a++) for (let b = gb - 4 * S; b <= gb + 4 * S; b++) {
                if (a >= -R && a <= R && b >= -R && b <= R) blocked[(a + R) * N + (b + R)] = 0;   // 目标周围留空，BFS 才出得来
            }
            const dist = new Int16Array(N * N).fill(INF);
            let qh = 0, qt = 0;
            const g = (ga + R) * N + (gb + R);
            dist[g] = 0; queue[qt++] = g;
            while (qh < qt) {
                const c = queue[qh++];
                const ca = (c / N) | 0, cb = c % N;
                const nd = dist[c] + 1;
                for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) {
                    if (!da && !db) continue;
                    const a2 = ca + da, b2 = cb + db;
                    if (a2 < 0 || a2 >= N || b2 < 0 || b2 >= N) continue;
                    const n = a2 * N + b2;
                    if (blocked[n] || dist[n] <= nd) continue;
                    if (da && db && (blocked[(ca + da) * N + cb] || blocked[ca * N + cb + db])) continue;   // 斜穿墙角不行
                    dist[n] = nd; queue[qt++] = n;
                }
            }
            return { dist, blocked };
        };
        // 🔴 [2026-10-20 主人令「攻方流场每秒重算」] 原来每秒整张图（约 485×485 小格）重跑一遍 BFS、重新分配数组 ⇒ 攻城战每秒一顿。
        //    改为：还挡路的障碍件数与中心建筑都没变 ⇒ 直接用上次的结果；墙/门塌一处（件数变）才重算。
        //    「门当可通行」那张图同样缓存，障碍一变一起作废。
        let sig = 0;
        for (const sp of this.decorSprites) if (sp.obstruction && !sp.obstructionDisabled && !sp.destroyed) sig++;
        if (sig !== this.atkFlowSig || goal !== this.atkFlowGoal || !this.atkFlowNoGate) {
            this.atkFlowSig = sig;
            this.atkFlowGoal = goal;
            this.atkFlowNoGate = run(false).dist;
            this.atkFlowViaGate = null;
        }
        let res = { dist: this.atkFlowNoGate! };
        if (this.ringOpen()) {
            // 攻方士兵一个都到不了中心建筑 ⇒ 门当可通行重算（贴墙站的兵脚下是膨胀障碍格，看周围 2 小格）
            let any = false, reach = false;
            for (const m of this.men) {
                if (m.f !== 0 || m.hp <= 0 || m.siegeW || WALL_PASS_TYPES.has(m.key)) continue;
                any = true;
                const [fa, fb] = ab(m.x, m.y);
                const a0 = Math.round(fa) + R, b0 = Math.round(fb) + R;
                for (let a = a0 - 2; a <= a0 + 2 && !reach; a++) for (let b = b0 - 2; b <= b0 + 2; b++) {
                    if (a >= 0 && a < N && b >= 0 && b < N && res.dist[a * N + b] < INF) { reach = true; break; }
                }
                if (reach) break;
            }
            if (any && !reach) {
                if (!this.atkFlowViaGate) this.atkFlowViaGate = run(true).dist;
                res = { dist: this.atkFlowViaGate };
            }
        }
        this.flowDist = res.dist;
        this.flowR = R;
    }

    /**
     * 🔴 [2026-10-14 主人报「守军有的会走城门，有的会拥挤在城角」→「全改」] 守方出城流场（**每座城门一张**）。
     * 病灶（实测 scratchpad probe_gate_stuck，险要 pass）：守方出城原是**直线**走向「门外 120px」那一点，
     *   门不在直线上就顶墙，城内约 45~90 个近战守军贴着墙堆着不动。
     * 修法：**去哪座门照旧**（gateExit 原有选门：离敌人最近 / 离自己最近），只把「直线走过去」换成沿流场绕过去 ——
     *   每座城门一张流场，以「门外 120px」那一点为终点反向 BFS，格子与攻方流场同一套；城门对守方不算障碍
     *   （守方本就能穿自己的城门，见 resolveWorldObstructions）。
     * 障碍没变（数一数还挡路的物件）就不重算：墙/门塌一处才重算一次。
     */
    private buildDefFlowField(): void {
        this.ensureGateInfo();
        const r = this.ringBox;
        if (!r || !this.canvas) { this.defGateFlow = null; return; }
        let sig = 0;
        for (const sp of this.decorSprites) if (sp.obstruction && !sp.obstructionDisabled && !sp.destroyed) sig++;
        if (this.defGateFlow && sig === this.defFlowSig) return;
        this.defFlowSig = sig;
        const TW = TAC_TILE_W, TH = TAC_TILE_H;
        const S = FLOW_SUB;
        const R = (Math.ceil(TAC_MAP_HALF_W / TW + TAC_MAP_HALF_H / TH) + 2) * S;
        const N = 2 * R + 1;
        const cx = this.worldCX, cy = this.worldCY;
        const blocked = new Uint8Array(N * N);
        for (const sp of this.decorSprites) {
            const ob = sp.obstruction;
            if (!ob || sp.obstructionDisabled || sp.destroyed || this.gateSpriteSet?.has(sp)) continue;
            const dx = sp.x - cx, dy = sp.y - cy;
            const ca = (dx / TW + dy / TH) * S, cb = (dy / TH - dx / TW) * S;
            const wallOb = this.wallBySprite?.has(sp);
            const ox = (wallOb ? 0.70 : ob.x + 0.25) * S, oy = (wallOb ? 0.70 : ob.y + 0.25) * S;
            for (let a = Math.floor(ca - ox); a <= Math.ceil(ca + ox); a++) {
                for (let b = Math.floor(cb - oy); b <= Math.ceil(cb + oy); b++) {
                    if (Math.abs(a - ca) >= ox || Math.abs(b - cb) >= oy) continue;
                    if (a < -R || a > R || b < -R || b > R) continue;
                    blocked[(a + R) * N + (b + R)] = 1;
                }
            }
        }
        // 门外终点与 gateExit 同一算法：沿城门通道法线朝外（外圈门 110px，内圈门 54px 落入双墙夹道）
        const am = (r.a0 + r.a1) / 2, bm = (r.b0 + r.b1) / 2;
        const ccx = cx + (am - bm) * (TW / 2), ccy = cy + (am + bm) * (TH / 2);
        const INF = 32767;
        const queue = new Int32Array(N * N);
        const fields = new Map<WarBuilding, Int16Array>();
        // 只在城墙外圈 ±6 地块内搜（守军只在城里用这张图）：实测险要 8 门全图搜一次 44ms，墙一塌就卡一帧
        const wa0 = Math.floor((r.a0 - 6) * S) + R, wa1 = Math.ceil((r.a1 + 6) * S) + R;
        const wb0 = Math.floor((r.b0 - 6) * S) + R, wb1 = Math.ceil((r.b1 + 6) * S) + R;
        for (const g of this.wallGates) {
            if (g.key !== 'STONE_GATE') continue;
            const [gba, gbb] = this.tileAB(g.x, g.y);
            const isOuterGate = Math.min(Math.abs(gba - r.a0), Math.abs(gba - r.a1), Math.abs(gbb - r.b0), Math.abs(gbb - r.b1)) < 1;
            const outDist = isOuterGate ? 110 : 54;
            const vn = this.gateOutwardNormal(g, ccx, ccy);
            const ox = g.x + vn.x * outDist - cx, oy = g.y + vn.y * outDist - cy;
            const ga = Math.round((ox / TW + oy / TH) * S) + R, gb = Math.round((oy / TH - ox / TW) * S) + R;
            const dist = new Int16Array(N * N).fill(INF);
            let qh = 0, qt = 0;
            for (let a = ga - S; a <= ga + S; a++) for (let b = gb - S; b <= gb + S; b++) {
                if (a < 0 || a >= N || b < 0 || b >= N) continue;
                const n = a * N + b;
                if (blocked[n]) continue;
                dist[n] = 0; queue[qt++] = n;
            }
            while (qh < qt) {
                const c = queue[qh++];
                const ca = (c / N) | 0, cb = c % N;
                const nd = dist[c] + 1;
                for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) {
                    if (!da && !db) continue;
                    const a2 = ca + da, b2 = cb + db;
                    if (a2 < wa0 || a2 > wa1 || b2 < wb0 || b2 > wb1 || a2 < 0 || a2 >= N || b2 < 0 || b2 >= N) continue;
                    const n = a2 * N + b2;
                    if (blocked[n] || dist[n] <= nd) continue;
                    if (da && db && (blocked[(ca + da) * N + cb] || blocked[ca * N + cb + db])) continue;   // 斜穿墙角不行
                    dist[n] = nd; queue[qt++] = n;
                }
            }
            fields.set(g, dist);
        }
        this.defGateFlow = fields;
        // 🔴 [2026-10-20 主人令「守军破墙后仍绕城门」] 出城总流场：终点 = 城墙圈外 1 地块以外的所有可走格（多源 BFS），
        //    城门、塌掉的墙段都是出口 ⇒ 顺着它走就是「离自己最近的出口」。只在有缺口时由 gateExit 拿来和走城门比路程。
        {
            const dist = new Int16Array(N * N).fill(INF);
            let qh = 0, qt = 0;
            for (let a = wa0; a <= wa1; a++) for (let b = wb0; b <= wb1; b++) {
                if (a < 0 || a >= N || b < 0 || b >= N) continue;
                const ta = (a - R) / S, tb = (b - R) / S;
                if (ta > r.a0 - 1 && ta < r.a1 + 1 && tb > r.b0 - 1 && tb < r.b1 + 1) continue;
                const n = a * N + b;
                if (blocked[n]) continue;
                dist[n] = 0; queue[qt++] = n;
            }
            while (qh < qt) {
                const c = queue[qh++];
                const ca = (c / N) | 0, cb = c % N;
                const nd = dist[c] + 1;
                for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) {
                    if (!da && !db) continue;
                    const a2 = ca + da, b2 = cb + db;
                    if (a2 < wa0 || a2 > wa1 || b2 < wb0 || b2 > wb1 || a2 < 0 || a2 >= N || b2 < 0 || b2 >= N) continue;
                    const n = a2 * N + b2;
                    if (blocked[n] || dist[n] <= nd) continue;
                    if (da && db && (blocked[(ca + da) * N + cb] || blocked[ca * N + cb + db])) continue;   // 斜穿墙角不行
                    dist[n] = nd; queue[qt++] = n;
                }
            }
            this.defExitFlow = dist;
        }
        this.flowR = R;
    }

    /** 流场上某点的步数（站在膨胀障碍带里时取 escape 圈内最小值）；不通 = Infinity */
    private fieldStepsAt(field: Int16Array, x: number, y: number, escape = 2): number {
        const R = this.flowR, N = 2 * R + 1;
        const dx = x - this.worldCX, dy = y - this.worldCY;
        const a = Math.round((dx / TAC_TILE_W + dy / TAC_TILE_H) * FLOW_SUB) + R, b = Math.round((dy / TAC_TILE_H - dx / TAC_TILE_W) * FLOW_SUB) + R;
        let best = 32767;
        for (let da = -escape; da <= escape; da++) for (let db = -escape; db <= escape; db++) {
            const a2 = a + da, b2 = b + db;
            if (a2 < 0 || a2 >= N || b2 < 0 || b2 >= N) continue;
            const v = field[a2 * N + b2];
            if (v < best) best = v;
        }
        return best >= 32767 ? Infinity : best;
    }

    /** 顺着流场一路下坡走到终点（步数 0 处），返回终点世界坐标；不通 = null */
    private fieldEndpoint(field: Int16Array, x: number, y: number): { x: number; y: number } | null {
        const R = this.flowR, N = 2 * R + 1;
        const dx = x - this.worldCX, dy = y - this.worldCY;
        let a = Math.round((dx / TAC_TILE_W + dy / TAC_TILE_H) * FLOW_SUB) + R, b = Math.round((dy / TAC_TILE_H - dx / TAC_TILE_W) * FLOW_SUB) + R;
        if (a < 1 || a >= N - 1 || b < 1 || b >= N - 1) return null;
        for (let i = 0; i < 800; i++) {
            const cur = field[a * N + b];
            if (cur === 0) break;
            let bd = cur, ba = a, bb = b;
            for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) {
                if (!da && !db) continue;
                const a2 = a + da, b2 = b + db;
                if (a2 < 0 || a2 >= N || b2 < 0 || b2 >= N) continue;
                const d = field[a2 * N + b2];
                if (d < bd) { bd = d; ba = a2; bb = b2; }
            }
            if (bd >= cur) { if (cur >= 32767) return null; break; }
            a = ba; b = bb;
        }
        const wa = (a - R) / FLOW_SUB, wb = (b - R) / FLOW_SUB;
        return { x: this.worldCX + (wa - wb) * (TAC_TILE_W / 2), y: this.worldCY + (wa + wb) * (TAC_TILE_H / 2) };
    }

    /** 某世界坐标到中心建筑的步数；没有流场/封死/不通 = Infinity（支持 escape 在贴墙膨胀带内取紧邻可走格距离） */
    private flowDistAt(x: number, y: number, escape = 0): number {
        const f = this.flowDist;
        if (!f || !this.canvas) return Infinity;
        const R = this.flowR, N = 2 * R + 1;
        const dx = x - this.worldCX, dy = y - this.worldCY;
        const a = Math.round((dx / TAC_TILE_W + dy / TAC_TILE_H) * FLOW_SUB) + R, b = Math.round((dy / TAC_TILE_H - dx / TAC_TILE_W) * FLOW_SUB) + R;
        if (a < 0 || a >= N || b < 0 || b >= N) return Infinity;
        const d = f[a * N + b];
        if (d < 32767 || escape <= 0) return d >= 32767 ? Infinity : d;
        let best = 32767;
        for (let da = -escape; da <= escape; da++) for (let db = -escape; db <= escape; db++) {
            const a2 = a + da, b2 = b + db;
            if (a2 < 0 || a2 >= N || b2 < 0 || b2 >= N) continue;
            const v = f[a2 * N + b2];
            if (v < best) best = v;
        }
        return best >= 32767 ? Infinity : best;
    }

    /** 沿流场往中心走：返回前方几格的世界坐标；已在中心附近 / 无路 = null */
    private flowWaypoint(x: number, y: number, field: Int16Array | null = this.flowDist, stop = 6 * FLOW_SUB, look = 6 * FLOW_SUB, escape = 1): { x: number; y: number } | null {
        const f = field;   // 🔴 [2026-10-14] 守方出城流场（defGateFlow 每门一张）同用本函数
        if (!f || !this.canvas) return null;
        const R = this.flowR, N = 2 * R + 1;
        const TW = TAC_TILE_W, TH = TAC_TILE_H;
        const cx = this.worldCX, cy = this.worldCY;
        const dx = x - cx, dy = y - cy;
        let a = Math.round((dx / TW + dy / TH) * FLOW_SUB) + R, b = Math.round((dy / TH - dx / TW) * FLOW_SUB) + R;
        if (a < 1 || a >= N - 1 || b < 1 || b >= N - 1) return null;
        const cur = (): number => f[a * N + b];
        const best = (): [number, number, number] => {
            let bd = cur(), ba = a, bb = b;
            for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) {
                if (!da && !db) continue;
                const d = f[(a + da) * N + (b + db)];
                if (d < bd) { bd = d; ba = a + da; bb = b + db; }
            }
            return [bd, ba, bb];
        };
        if (cur() >= 32767) {   // 站在被膨胀的障碍格里：先挪到相邻可走格
            const [bd, ba, bb] = best();
            if (bd < 32767) { a = ba; b = bb; }
            else {
                // 🔴 [2026-10-14] 贴墙站着的兵（离墙中心正好「墙厚＋半径」）脚下与紧邻一圈都在膨胀带里 ⇒ 往外 escape 圈找最近的可走格
                //    （实测险要卡住的守军 6/8 就是这样：退回直线走门 → 又顶回墙上）。escape 只给到 1 地块，够不着墙另一侧
                let e2 = Infinity, ea = -1, eb = -1;
                for (let da = -escape; da <= escape; da++) for (let db = -escape; db <= escape; db++) {
                    const a2 = a + da, b2 = b + db;
                    if (a2 < 0 || a2 >= N || b2 < 0 || b2 >= N || f[a2 * N + b2] >= 32767) continue;
                    const q = da * da + db * db;
                    if (q < e2 || (q === e2 && f[a2 * N + b2] < f[ea * N + eb])) { e2 = q; ea = a2; eb = b2; }
                }
                if (ea < 0) return null;
                a = ea; b = eb;
            }
        }
        if (cur() <= stop) return null;   // 已到中心附近，交还正常索敌
        const minStop = Math.max(0, stop);
        for (let i = 0; i < look; i++) {
            const [bd, ba, bb] = best();
            if (bd >= cur()) break;
            a = ba; b = bb;
            if (bd <= minStop) break;
        }
        const wa = (a - R) / FLOW_SUB, wb = (b - R) / FLOW_SUB;
        const wx = cx + (wa - wb) * (TW / 2), wy = cy + (wa + wb) * (TH / 2);
        // 若推算出的流场点就在自己脚下（< 18px），直接交还真实目标，避免绕脚下点每帧 180° 翻转
        if ((wx - x) * (wx - x) + (wy - y) * (wy - y) < 18 * 18) return null;
        return { x: wx, y: wy };
    }

    /** 寻敌结果过一道流场：攻方在城外、目的地更靠近中心时，改走流场路径（绕缺口进城） */
    private flowRedirect(m: WarMan, aim: { x: number; y: number } | null): { x: number; y: number } | null {
        if (!this.flowDist || m.f !== 0 || this.heroOrderPending(m) || WALL_PASS_TYPES.has(m.key)) return aim;
        // 统一使用 escape=4 获取当前流场步数：消除「贴墙格 du=∞ 走 flowWaypoint」与「被推开 1px 后 du<∞ 却因 dt2=∞ 走 aim」之间的逐帧跳变
        const du = this.flowDistAt(m.x, m.y, 4);
        if (!Number.isFinite(du) || du <= 6 * FLOW_SUB) return aim;
        const target = aim ?? (this.centerBld ? { x: this.centerBld.x, y: this.centerBld.y } : null);
        if (!target) return aim;
        this.ensureGateInfo();
        const lt = m.lane >= 0 ? this.laneTargets.get(m.lane) : undefined;
        const gateFocus = !!lt?.targetBld && lt.targetBld.key === 'STONE_GATE' && this.wallStanding(lt.targetBld);
        if (gateFocus || !this.insideRing(target.x, target.y)) return aim;
        const dt2 = this.flowDistAt(target.x, target.y, 4);
        if (!Number.isFinite(dt2) || dt2 > du) return aim;   // 目的地在更外面 / 本身在墙上（如城门）：照旧直走
        return this.flowWaypoint(m.x, m.y, this.flowDist, 6 * FLOW_SUB, 6 * FLOW_SUB, 4) ?? aim;
    }

    private aimAt(m: WarMan): { x: number; y: number } | null {
        // 🔴 [2026-10-14 主人令「两条都做」→「按每队算」] 残兵主动找敌：本队剩不到 REMNANT_FRAC ⇒ 全图找离自己最近的敌人（不限视野），
        //    照常过流场（攻方绕缺口进城）与出城路线（守方走城门；险要的「守墙」此时不再生效，见 gateExit）。
        if (m.lane >= 0 && this.remnantLanes.has(m.lane)) {
            const siegeDef = this.battleType === 'siege' && m.f === 1;
            const siegeAtkOutClosed = this.battleType === 'siege' && this.siegeWithWalls && m.f === 0
                && (this.ensureGateInfo(), !this.ringOpen() && !this.insideRing(m.x, m.y));
            const cityCen = this.deCity ? this.deCityCenter : this.spawnBases[1];
            let t: WarMan | null = null, td = Infinity;
            for (const o of this.men) {
                if (o.f === m.f || o.hp <= 0 || o.siegeW) continue;
                if (siegeDef && (o.hero || this.isInsideAttackerCamp(o.x, o.y))) continue;
                if (siegeAtkOutClosed && this.insideRing(o.x, o.y)) continue;
                const d = siegeDef
                    ? (o.x - cityCen.x) ** 2 + (o.y - cityCen.y) ** 2
                    : (o.x - m.x) ** 2 + (o.y - m.y) ** 2;
                if (d < td) { td = d; t = o; }
            }
            if (t) {
                const ra = Math.atan2(m.jy, m.jx);
                return this.gateExit(m, this.flowRedirect(m, { x: t.x + Math.cos(ra) * CHASE_RING, y: t.y + Math.sin(ra) * CHASE_RING }));
            }
            if (siegeDef) {
                return this.gateExit(m, this.defenderCityReturnGoal(m));
            }
        }
        const raw = this.aimAtRaw(m);
        // 🔴 [2026-10-20] 野战阵位拴绳：寻敌落点横向收回本兵的带内（见 leashHome）
        return this.gateExit(m, this.flowRedirect(m, raw ? this.leashPoint(m, raw, this.statsFor(m.key, m.f, m.hero === true).sight ?? 160) : raw));
    }

    /** 地块坐标（以画布中心为原点，与 resolveWorldObstructions 同一套） */
    private tileAB(x: number, y: number): [number, number] {
        const dx = x - this.worldCX, dy = y - this.worldCY;
        return [dx / TAC_TILE_W + dy / TAC_TILE_H, dy / TAC_TILE_H - dx / TAC_TILE_W];
    }

    /**
     * 🔴 [2026-11-04 主人报「守军刷新出来的时候，会刷到墙里」] 城内出兵口在九栋建筑上（四角箭塔贴着城墙），
     *    一队 50 人从口往后排方阵 ⇒ 后几排压到城墙上、甚至排到墙外。城内守军出生点统一过这一道：
     *    ① 夹回城墙圈内侧（离墙线留出墙件半厚 + 身位）；② 推出城内建筑的占地框。城外列阵的第一波不走这里。
     */
    private settleCitySpawn(x: number, y: number, key: string): [number, number] {
        if (this.battleType !== 'siege' || !this.siegeWithWalls) return [x, y];
        this.ensureGateInfo();
        const r = this.ringBox;
        if (!r) return [x, y];
        const rad = this.radiusOf(key) / 40;
        let [a, b] = this.tileAB(x, y);
        // 险要（pass）有内外双层城墙（间距 2 格），城内出兵必须夹在内城墙圈内侧，绝不落进双墙夹道或压上内墙
        const inset = this.defenderCityType === 'pass' ? 2 : 0;
        const M = inset + 0.75 + rad + 0.25;
        const clampInner = (): void => {
            if (r.a1 - r.a0 > 2 * M) a = Math.min(r.a1 - M, Math.max(r.a0 + M, a));
            if (r.b1 - r.b0 > 2 * M) b = Math.min(r.b1 - M, Math.max(r.b0 + M, b));
        };
        clampInner();
        const am = (r.a0 + r.a1) / 2, bm = (r.b0 + r.b1) / 2;
        for (let pass = 0; pass < 4; pass++) {
            let moved = false;
            for (const sp of this.decorSprites) {
                const ob = sp.obstruction;
                if (sp.layer !== 'world' || !ob || sp.obstructionDisabled || sp.destroyed || this.gateSpriteSet?.has(sp)) continue;
                const isWall = this.wallBySprite?.has(sp);
                const [sa, sb] = this.tileAB(sp.x, sp.y);
                const da = a - sa, db = b - sb;
                const la = (isWall ? 0.65 : ob.x) + rad + 0.05, lb = (isWall ? 0.65 : ob.y) + rad + 0.05;
                if (Math.abs(da) >= la || Math.abs(db) >= lb) continue;
                // 墙件一律往城心侧推（严禁推向墙外或夹道）；院内建筑往最近侧推
                if (la - Math.abs(da) < lb - Math.abs(db)) a = sa + (isWall ? (Math.sign(am - sa) || 1) : (Math.abs(da) > 0.01 ? Math.sign(da) : Math.sign(am - sa) || 1)) * la;
                else b = sb + (isWall ? (Math.sign(bm - sb) || 1) : (Math.abs(db) > 0.01 ? Math.sign(db) : Math.sign(bm - sb) || 1)) * lb;
                moved = true;
            }
            clampInner();
            if (!moved) break;
        }
        return [this.worldCX + (a - b) * (TAC_TILE_W / 2), this.worldCY + (a + b) * (TAC_TILE_H / 2)];
    }

    /** 城门集合与城墙外圈范围（每场建一次；异步城池 buildDeCity 落地后自动重算） */
    private ensureGateInfo(): void {
        if (this.gateSpriteSet && this.ringBox !== undefined && (this.ringBox !== null || this.wallGates.length === 0) && (this.wallBySprite?.size ?? 0) >= this.wallGates.length) return;
        this.gateSpriteSet = new Set();
        this.wallBySprite = new Map();
        for (const g of this.wallGates) { this.wallBySprite.set(g.sprite, g); if (g.extraSprites) for (const sp of g.extraSprites) this.wallBySprite.set(sp, g); }
        let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
        for (const g of this.wallGates) {
            const [a, b] = this.tileAB(g.x, g.y);
            a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b);
            if (g.key !== 'STONE_GATE') continue;
            this.gateSpriteSet.add(g.sprite);
            if (g.extraSprites) for (const sp of g.extraSprites) this.gateSpriteSet.add(sp);
        }
        this.ringBox = this.wallGates.length ? { a0, a1, b0, b1 } : null;
    }

    /** 🔴 [2026-10-14] 险要守军据墙而守：守方士兵站在城墙圈里 ⇒ 受伤 × PASS_INSIDE_DAMAGE_TAKEN；其余一律 1 */
    private passWallTaken(o: WarMan): number {
        if (o.f !== 1 || this.defenderCityType !== 'pass' || this.battleType !== 'siege' || !this.siegeWithWalls) return 1;
        this.ensureGateInfo();
        return this.insideRing(o.x, o.y) ? PASS_INSIDE_DAMAGE_TAKEN : 1;
    }

    /** 🔴 [2026-10-14 主人令「第一波直接在城外列阵出生」→ 选方案 1「守方整个阵转过来，和最近那面城墙平行，背贴着墙」]
     *  城外阵的基点与朝向：城墙在画面上是菱形，四面墙朝外的方向是地块两条轴的梯度 (±TH, ±TW)/|·|；
     *  取最正对攻方的那一面，阵的前方 = 这面墙的朝外方向、横排 = 沿这面墙 ⇒ 最后一排到墙处处等距。
     *  最后一排最后一人落在这面墙外表面再往外 DEF_WALL_GAP；阵的中心对准这面墙的中点。
     *  墙件还没建好时，墙面位置退回城池外框估算（偏保守、稍远）。 */
    private defOutsideBase(): { x: number; y: number; fwd: { x: number; y: number }; side: { x: number; y: number }; wallOuter: number } {
        const C = this.deCityCenter, u = this.advanceVec[1];
        const nl = Math.hypot(TAC_TILE_W, TAC_TILE_H);
        const faces = [
            { x: TAC_TILE_H / nl, y: TAC_TILE_W / nl }, { x: -TAC_TILE_H / nl, y: TAC_TILE_W / nl },
            { x: TAC_TILE_H / nl, y: -TAC_TILE_W / nl }, { x: -TAC_TILE_H / nl, y: -TAC_TILE_W / nl },
            { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 },
        ];
        let fwd = faces[0];
        for (const f of faces) if (f.x * u.x + f.y * u.y > fwd.x * u.x + fwd.y * u.y) fwd = f;
        // 横排方向：与攻方那套出兵口同一个左右手（与 sideVec[1] 同号），队序不颠倒
        let side = { x: -fwd.y, y: fwd.x };
        const sv = this.sideVec[1];
        if (side.x * sv.x + side.y * sv.y < 0) side = { x: -side.x, y: -side.y };
        // 墙件碰撞框（地块坐标 ±0.95）在 fwd 方向上的半厚：两条地块轴在屏幕上是 (TW/2, TH/2) 与 (-TW/2, TH/2)
        const half = 0.95 * (Math.abs(fwd.x * TAC_TILE_W / 2 + fwd.y * TAC_TILE_H / 2) + Math.abs(-fwd.x * TAC_TILE_W / 2 + fwd.y * TAC_TILE_H / 2));
        let top = -Infinity;
        for (const b of this.wallGates) top = Math.max(top, (b.x - C.x) * fwd.x + (b.y - C.y) * fwd.y);
        let support: number, lat = 0;
        if (Number.isFinite(top)) {
            support = top + half;
            // 这面墙的中点：投影离最外那一线 30px 以内的墙件，取平均位置在横排方向上的分量
            let sum = 0, n = 0;
            for (const b of this.wallGates) {
                if ((b.x - C.x) * fwd.x + (b.y - C.y) * fwd.y < top - 30) continue;
                sum += (b.x - C.x) * side.x + (b.y - C.y) * side.y; n++;
            }
            if (n) lat = sum / n;
        } else {
            const W = (this.deCity?.width ?? 0) / 2, H = (this.deCity?.height ?? 0) / 2;
            support = Math.max(Math.abs(fwd.x) * W, Math.abs(fwd.y) * H);
        }
        // 按每队实际排数算最后一人：口在基点前 outFwd，兵在口后排开 (排数−1)×行距，再加本兵种半径
        let rear = Infinity;
        for (const s of this.spawns) {
            if (s.f !== 1 || s.outFwd === undefined) continue;
            const ranks = Math.max(1, Math.ceil((this.sideCap / SIDE_LANES) / this.filesOfSide(s.key, 1)));
            const depMax = (ranks - 1) * marchDepthSpacingOf(s.key);
            rear = Math.min(rear, s.outFwd - depMax - this.radiusOf(s.key));
        }
        if (!Number.isFinite(rear)) rear = -this.rowDepth - 180;
        const proj = support + DEF_WALL_GAP - rear;
        return { x: C.x + fwd.x * proj + side.x * lat, y: C.y + fwd.y * proj + side.y * lat, fwd, side, wallOuter: support };
    }

    /** defOutsideBase 每秒最多算一次（它要扫全部墙件与出兵口；回城外阵位每帧每人都会问） */
    private defOutsideBaseCache: { sec: number; v: ReturnType<Scene13WarLayer['defOutsideBase']> } | null = null;
    private defOutsideBaseCached(): ReturnType<Scene13WarLayer['defOutsideBase']> {
        const c = this.defOutsideBaseCache;
        if (c && Math.abs(this.battleSec - c.sec) < 1) return c.v;
        const v = this.defOutsideBase();
        this.defOutsideBaseCache = { sec: this.battleSec, v };
        return v;
    }

    private fieldBoundPt(x: number, y: number): { x: number; y: number } {
        const [bx, by] = this.fieldBound(x, y);
        return { x: bx, y: by };
    }

    insideRing(x: number, y: number): boolean {
        const r = this.ringBox;
        if (!r) return false;
        // [性能 2026-11-23] 与 tileAB 同一算式，只是不新建数组：攻城战索敌里每个候选敌兵都要判一次，一帧几万次
        const dx = x - this.worldCX, dy = y - this.worldCY;
        const a = dx / TAC_TILE_W + dy / TAC_TILE_H, b = dy / TAC_TILE_H - dx / TAC_TILE_W;
        return a > r.a0 + 1 && a < r.a1 - 1 && b > r.b0 + 1 && b < r.b1 - 1;
    }

    /** 🔴 [2026-10-12 → 2026-10-20 优化] 守方进出城门引导：
     *  1. 按「守军→城门 + 城门→目标点 aim」总路程最短选外圈城门（不再只按离自身最近选到背对敌人的反方向城门）；
     *  2. 已在城门附近且目标也在该门交战区（≤160px）时直接奔目标砍杀，不再强拉去门外 120px 固定点造成门口折返；
     *  3. 仅当守军在城墙圈内（ma ∈ r.a0..r.a1）而目标在城外时沿该城门流场出城。
     */
    private gateExit(m: WarMan, aim: { x: number; y: number } | null): { x: number; y: number } | null {
        if (!aim || m.f !== 1 || this.battleType !== 'siege' || !this.siegeWithWalls || WALL_PASS_TYPES.has(m.key)) return aim;
        this.ensureGateInfo();
        if (!this.ringBox) return aim;
        const r = this.ringBox, [ma, mb] = this.tileAB(m.x, m.y);
        const am = (r.a0 + r.a1) / 2, bm = (r.b0 + r.b1) / 2;
        const ccx = this.worldCX + (am - bm) * (TAC_TILE_W / 2);
        const ccy = this.worldCY + (am + bm) * (TAC_TILE_H / 2);
        // 按「守军到门 + 门到目标 aim」总路程最短选择外圈城门
        let g: WarBuilding | null = null, bestScore = Infinity;
        const gateScore = (b: WarBuilding): number => Math.hypot(b.x - m.x, b.y - m.y) * 0.7 + Math.hypot(aim.x - b.x, aim.y - b.y);
        let outerOnly = true;
        for (const b of this.wallGates) {
            if (b.key !== 'STONE_GATE') continue;
            const [ba, bb] = this.tileAB(b.x, b.y);
            if (Math.min(Math.abs(ba - r.a0), Math.abs(ba - r.a1), Math.abs(bb - r.b0), Math.abs(bb - r.b1)) >= 1) continue;   // 只认外圈门
            const score = gateScore(b);
            if (score < bestScore) { bestScore = score; g = b; }
        }
        if (!g) {
            outerOnly = false;
            for (const b of this.wallGates) {
                if (b.key !== 'STONE_GATE') continue;
                const score = gateScore(b);
                if (score < bestScore) { bestScore = score; g = b; }
            }
        }
        if (!g) return aim;
        // 🔴 [2026-10-20 主人令「城门选择加防抖」] 目标在走、总路程会变：两座门分数接近时每帧来回换门 ⇒ 守军在两门之间折返。
        //    上次选的门仍是候选（同一档：外圈门/全部门）且新门总路程没有短出 15% 以上 ⇒ 继续用上次那座门。
        const prev = m.exitGate;
        if (prev && prev !== g && prev.key === 'STONE_GATE' && this.wallGates.includes(prev)) {
            let prevOk = true;
            if (outerOnly) {
                const [pa, pb] = this.tileAB(prev.x, prev.y);
                prevOk = Math.min(Math.abs(pa - r.a0), Math.abs(pa - r.a1), Math.abs(pb - r.b0), Math.abs(pb - r.b1)) < 1;
            }
            if (prevOk && bestScore > gateScore(prev) * 0.85) g = prev;
        }
        m.exitGate = g;

        const gd2 = (g.x - m.x) ** 2 + (g.y - m.y) ** 2;
        const aimD2 = (aim.x - m.x) ** 2 + (aim.y - m.y) ** 2;
        const gn = this.gateOutwardNormal(g, ccx, ccy);
        // 守军已走到外圈城门洞口处（!insideRing 且距门心 ≤85px）且目标就在身边（≤160px）⇒ 直接扑向目标接战
        if (!this.insideRing(m.x, m.y) && gd2 <= 85 * 85 && aimD2 <= 160 * 160) return aim;

        const inWallRing = ma > r.a0 - 0.15 && ma < r.a1 + 0.15 && mb > r.b0 - 0.15 && mb < r.b1 + 0.15;
        const aimInside = this.insideRing(aim.x, aim.y);
        if (aimInside) {
            // 目标在城内：已进城内则直奔目标；尚在城外或城门通道口则经城门往城内走入城
            if (this.insideRing(m.x, m.y)) return aim;
            if (!inWallRing && gd2 > 110 * 110) return { x: g.x, y: g.y };
            return { x: g.x - gn.x * 90, y: g.y - gn.y * 90 };
        }
        // 已出城墙圈外（!inWallRing）⇒ 直接奔城外目标，绝不在墙外再次触发出城引导
        if (!inWallRing) { m.exitViaGap = false; return aim; }
        // 🔴 [2026-10-20 主人令「守军破墙后仍绕城门」] 墙/门有缺口时，比较两条出城路：
        //    走选定的城门（流场步数 + 门外点到目标）vs 走最近的出口（出城总流场，缺口也算；步数 + 出口到目标）。
        //    缺口那条短出 15% 以上才改走缺口；已经在走缺口的，只要不比城门长就继续走（防两条路来回换）。
        const gField = this.defGateFlow?.get(g) ?? null;
        if (this.ringOpen() && this.defExitFlow) {
            const STEP_PX = 53.67 / FLOW_SUB;   // 一个小格约等于的屏幕距离（一地块 ≈ 53.67px）
            const exitSteps = this.fieldStepsAt(this.defExitFlow, m.x, m.y);
            const exitPt = Number.isFinite(exitSteps) ? this.fieldEndpoint(this.defExitFlow, m.x, m.y) : null;
            if (exitPt) {
                const gOut = { x: g.x + gn.x * 110, y: g.y + gn.y * 110 };
                const gSteps = gField ? this.fieldStepsAt(gField, m.x, m.y) : Infinity;
                const gateTotal = (Number.isFinite(gSteps) ? gSteps * STEP_PX : Math.hypot(g.x - m.x, g.y - m.y)) + Math.hypot(aim.x - gOut.x, aim.y - gOut.y);
                const gapTotal = exitSteps * STEP_PX + Math.hypot(aim.x - exitPt.x, aim.y - exitPt.y);
                const useGap = m.exitViaGap ? gapTotal <= gateTotal : gapTotal < gateTotal * 0.85;
                m.exitViaGap = useGap;
                if (useGap) return this.flowWaypoint(m.x, m.y, this.defExitFlow, -1, 4 * FLOW_SUB, FLOW_SUB) ?? exitPt;
            }
        } else {
            m.exitViaGap = false;
        }
        const wp = this.flowWaypoint(m.x, m.y, gField, -1, 4 * FLOW_SUB, FLOW_SUB);
        if (wp) return wp;
        return { x: g.x + gn.x * 90, y: g.y + gn.y * 90 };
    }

    /** 城门通道朝向城外的单位法向量（严格垂直于该门所在墙面，避免矩形关隘或角门用径向向量斜撞门旁墙段） */
    private gateOutwardNormal(g: WarBuilding, ccx: number, ccy: number): { x: number; y: number } {
        const ex = g.extraSprites;
        const dSign = (ex && ex.length >= 2)
            ? (Math.sign(ex[ex.length - 1].y - ex[0].y) || -1)
            : ((/_SE/.test(g.sprite.asset) ? 1 : -1) * (g.sprite.flip ? -1 : 1));
        const nl = Math.hypot(TAC_TILE_W, TAC_TILE_H) || 1;
        let nx = TAC_TILE_W / nl, ny = (-dSign * TAC_TILE_H) / nl;
        if (nx * (g.x - ccx) + ny * (g.y - ccy) < 0) { nx = -nx; ny = -ny; }
        return { x: nx, y: ny };
    }

    /**
     * 🔴 [2026-10-15 主人令「乱入者在这里反复移动，请检查并修复。这是寻敌逻辑的问题吗，如果是，我建议应该简化，而不是越弄越负责」]
     * 简化后的四级寻敌移动管道（乱入者与本队普通士兵完全共用同一套逻辑）：
     *   ① 视野内（MARCH_R）最近的敌人 ⇒ 环绕包抄（CHASE_RING）；
     *   ② 攻城武器 ⇒ 最近的第一档建筑目标；
     *   ③ 本队统一锁定的目标（`laneTargets`，敌方分队或城门/建筑）；
     *   ④ 兜底 ⇒ 攻城方奔中心建筑，守城方回城寻敌，野战奔全图最近敌人或敌军重心。
     */
    private aimAtRaw(m: WarMan): { x: number; y: number } | null {
        this.releaseReservedTarget(m);
        const ra = Math.atan2(m.jy, m.jx);
        const ringX = Math.cos(ra) * CHASE_RING;
        const ringY = Math.sin(ra) * CHASE_RING;

        // ① 视野内最近的敌兵/建筑（reserve=true 按 claims 上限分流）
        const cap = (this.aimCap = { m, hasR: false, r: null as WarMan | null, hasA: false, a: null as WarMan | null });
        let near = this.search(m, MARCH_R, MIN_RANGE_TYPES[m.key] ?? 0, true);
        this.aimCap = null;
        // 🔴 [2026-10-27 主人令「军队寻敌左右摇摆不定。固定下」] 上次盯上的敌兵还活着、还在视野内 ⇒ 继续追他，
        //    不因左右另一个敌人这 0.5 秒稍近一点就换人。例外：攻城守方新出现了入城者（见 search 头注）照样改打入城者。
        const prev = m.aimFoe;
        if (prev && near && near !== prev && prev.hp > 0 && prev.f !== m.f
            && (prev.x - m.x) ** 2 + (prev.y - m.y) ** 2 < MARCH_R * MARCH_R && !this.wallSeparates(m, prev)) {
            const c = m.f === 1 ? this.defCityCenter() : null;
            const myC2 = c ? (m.x - c.x) ** 2 + (m.y - c.y) ** 2 : 0;
            const intr = (o: { x: number; y: number }) => !!c && ((o.x - c.x) ** 2 + (o.y - c.y) ** 2 < myC2 || this.insideRing(o.x, o.y));
            if (!(intr(near) && !intr(prev))) {
                near.claims--;
                prev.claims++;
                near = prev;
            }
        }
        m.aimFoe = near && !('sprite' in near) ? near : null;
        if (near) {
            m.reservedFoe = near;
            return { x: near.x + ringX, y: near.y + ringY };
        }

        // 🔴 [2026-10-27 主人令「你把玩家做成和所有士兵一样的逻辑」] 上面 ①½ 的「玩家没敌人就跟本队重心走」专属分支已删
        //    （10-22/10-23/10-27 几次补丁叠出来的，与士兵逻辑互相打架，是玩家卡住的主要来源）。
        //    自动模式下玩家与同队士兵走同一套：分队待命 / 列阵待敌 / 归队 / 拴绳，下面 ②③④ 对玩家与士兵一视同仁。

        // ② 攻城武器：走向第一档目标里离自己最近的那个
        if (m.siegeW && this.battleType === 'siege') {
            let g: WarBuilding | null = null, gd = Infinity;
            for (const b of this.siegeFirstTier(m.f as 0 | 1)) {
                const d = Math.hypot(b.x - m.x, b.y - m.y);
                if (d < gd) { gd = d; g = b; }
            }
            if (g) return { x: g.x + m.jx, y: g.y + m.jy };
        }

        // ②½ 🔴 [2026-10-21 主人令「地图中优先打人」] 攻方普通远程兵：全图还有打得到的敌兵 ⇒ 直奔最近那个，不去城门/建筑
        const mapFoe = cap.hasR ? cap.r : this.rangedMapFoe(m);
        if (mapFoe) return { x: mapFoe.x + ringX, y: mapFoe.y + ringY };
        const ambushFoe = cap.hasA ? cap.a : this.findReachableAmbushFoe(m);
        if (ambushFoe) {
            // 攻城战伏兵从城后/侧翼绕行去找城外守军时，若贴到外墙，沿城心切向绕墙走出，避免被外墙顶住改砍城门
            if (this.battleType === 'siege' && this.siegeWithWalls && m.f === 0 && !this.insideRing(m.x, m.y) && !this.insideRing(ambushFoe.x, ambushFoe.y)) {
                const bg = this.blockedWall(m);
                const cc = this.defCityCenter();
                if (bg && cc) {
                    const rx = m.x - cc.x, ry = m.y - cc.y;
                    const rl = Math.hypot(rx, ry) || 1;
                    const tx = -ry / rl, ty = rx / rl;
                    const fx = ambushFoe.x - m.x, fy = ambushFoe.y - m.y;
                    const sign = tx * fx + ty * fy >= 0 ? 1 : -1;
                    return { x: m.x + tx * sign * 220, y: m.y + ty * sign * 220 };
                }
            }
            return { x: ambushFoe.x + ringX, y: ambushFoe.y + ringY };
        }

        // ③ 本队统一目标（含乱入者）：敌方分队或城门/建筑
        const lt = (m.lane >= 0 && !m.siegeW) ? this.laneTargets.get(m.lane) : undefined;
        // 🔴 [2026-10-20] 城外待命的普通远程：本队目标敌队在墙里就不追（追了只会顶墙打转），落到下面的城门外列队
        const rangedHold = this.rangedHoldsOutside(m);
        if (lt?.targetLane !== undefined && !(rangedHold && this.insideRing(lt.x, lt.y))) {
            return { x: lt.x + ringX + m.jx, y: lt.y + ringY + m.jy };
        }
        if (this.battleType === 'siege' && m.f === 0 && !m.siegeW) {
            if (this.centerBld === undefined) this.centerBld = this.pickCenterBuilding();
            const c = this.centerBld ?? (this.deCity ? this.deCityCenter : null);
            if (c) {
                this.ensureGateInfo();
                // 城墙一处都没破、且自己在城外时，先集结到本队锁定的城门外侧
                if (!this.ringOpen() && !this.insideRing(m.x, m.y) && !WALL_PASS_TYPES.has(m.key)) {
                    let gate: WarBuilding | null = (lt?.targetBld && lt.targetBld.key === 'STONE_GATE' && this.wallStanding(lt.targetBld)) ? lt.targetBld : null;
                    if (!gate) {
                        let gd = Infinity;
                        for (const b of this.wallGates) {
                            if (b.key !== 'STONE_GATE' || b.hp <= 0 || b.sprite.destroyed || b.sprite.obstructionDisabled) continue;
                            const d = (b.x - m.x) ** 2 + (b.y - m.y) ** 2;
                            if (d < gd) { gd = d; gate = b; }
                        }
                    }
                    if (gate) {
                        const vx = gate.x - c.x, vy = gate.y - c.y, vl = Math.hypot(vx, vy) || 1;
                        // 普通远程站在近战身后、约 0.6 个射程处列队（门前留给打门的近战），门一破再进城
                        const back = 150 + (rangedHold ? this.statsFor(m.key, m.f, m.hero === true).rng * 0.6 : 0);
                        return { x: gate.x + (vx / vl) * back + m.jx, y: gate.y + (vy / vl) * back + m.jy };
                    }
                }
                // 流场不可达（如险要内外墙夹道）时，就近打本队目标或最近立着的建筑/城门
                if (this.siegeWithWalls && !(this.flowDist && (Number.isFinite(this.flowDistAt(m.x, m.y))
                    || this.flowWaypoint(m.x, m.y, this.flowDist, 6 * FLOW_SUB, 6 * FLOW_SUB, 4)))) {
                    let t: WarBuilding | null = (lt?.targetBld && this.wallStanding(lt.targetBld)) ? lt.targetBld : null;
                    if (!t) {
                        let td = Infinity;
                        for (const b of [...this.defBuildings, ...this.wallGates.filter(g => g.key === 'STONE_GATE')]) {
                            if (b.f === m.f || !this.wallStanding(b)) continue;
                            const d = (b.x - m.x) ** 2 + (b.y - m.y) ** 2;
                            if (d < td) { td = d; t = b; }
                        }
                    }
                    if (t) return { x: t.x + ringX, y: t.y + ringY };
                }
                const targetGoal = (lt?.targetBld && this.wallStanding(lt.targetBld)) ? lt.targetBld : c;
                return { x: targetGoal.x + m.jx, y: targetGoal.y + m.jy };
            }
        }
        if (lt) {
            return { x: lt.x + ringX + m.jx, y: lt.y + ringY + m.jy };
        }

        // ④ 全局兜底：攻城战守方优先找城池附近之敌或回城防区驻守，绝不扑向攻方营地蹲守乱入者
        if (this.battleType === 'siege' && m.f === 1) {
            const cityCen = this.deCity ? this.deCityCenter : this.spawnBases[1];
            let bestCityFoe: WarMan | null = null, bestCityD2 = Infinity;
            for (const o of this.men) {
                if (o.f === m.f || o.hp <= 0 || o.hero || this.isInsideAttackerCamp(o.x, o.y)) continue;
                const d2 = (o.x - cityCen.x) ** 2 + (o.y - cityCen.y) ** 2;
                if (d2 < bestCityD2) { bestCityD2 = d2; bestCityFoe = o; }
            }
            if (bestCityFoe) {
                return { x: bestCityFoe.x + m.jx, y: bestCityFoe.y + m.jy };
            }
            // 🔴 [2026-10-27 主人令「守方本队在城里待命时玩家也一起待命」] 取代 10-20「守方乱入者不需要等待、去找全图最近的敌人」：
            //    城边没敌人时玩家与守城士兵一样回城防区驻守。
            return this.defenderCityReturnGoal(m);
        }
        const globalNearest = this.search(m, 13000, MIN_RANGE_TYPES[m.key] ?? 0, false);
        if (globalNearest) {
            return { x: globalNearest.x + m.jx, y: globalNearest.y + m.jy };
        }
        const cen = this.enemyCen[1 - m.f];
        return cen ? { x: cen.x + m.jx, y: cen.y + m.jy } : null;
    }

    /**
     * 战场边界 = 屏幕：兵的任何移动（追目标 / 风筝后撤 / 软推挤）都不许走出屏幕。
     * 🔴 2026-08-13 修「寻敌走出屏幕」：三处移动原本都不 clamp，追目标/风筝/推挤都可能把兵推出屏幕。
     *    统一在此收口，margin = 半身 UNIT_PX/2。
     */
    private fieldBound(x: number, y: number): [number, number] {
        const mx = UNIT_PX * 0.5, my = UNIT_PX * 0.5;
        // 🔴 [2026-10-11 主人「你删除旧的13战术模式的战场界限了吗」] **旧 13 的界限就是这条兜底**：
        //    拿不到 WebGL 地面层时退回「夹在屏幕内」(vw ± mx)。已删除。
        //    现在无论用哪种地面渲染，战场界限一律 = 120×120 格地图的矩形（±TAC_MAP_HALF_W / ±TAC_MAP_HALF_H，屏幕居中）。
        const minX = this.worldCX - TAC_MAP_HALF_W + mx, maxX = this.worldCX + TAC_MAP_HALF_W - mx;
        const minY = this.worldCY - TAC_MAP_HALF_H + my, maxY = this.worldCY + TAC_MAP_HALF_H - my;
        return [Math.min(Math.max(x, minX), maxX), Math.min(Math.max(y, minY), maxY)];
    }

    /**
     * 本兵此刻该回本队队形吗：该回就返回自己的槽位坐标，不该回返回 null。
     *
     * 🔴 [2026-10-03 主人令「我们现在的战术模式是分10个分队……每一队战斗的时候就分散，
     *    移动的时候就回归队形」] 本方法是**全文件唯一的槽位换算处** —— 脱战走位、4 秒换目标、
     *    走位朝向三处都调它，不许各写一份（同一个算法两份副本必定漂移）。
     * 判据五条，缺一不可：
     *   ① 本队有领队、且不是自己 —— 领队走自己的 aimAt（寻敌/巡逻）领队前行，不被拖；
     *   ② 自己「无敌人」已满 LANE_REGROUP_SEC —— 挡住索敌 0.2s 节流那批假空窗（见该常数）；
     *   ③ 玩家本人例外：点地面下的那道令没走完就不归队（见 heroOrderPending）。
     *   ④ [2026-10-27 主人令「不要往回找队」] 槽位在身后的部分一律去掉，只横移或往前（noBackStep）；
     *   ⑤ [2026-10-25 同上] 槽位离自己 >LANE_REGROUP_MAX_DIST ⇒ 不回去，交给前方索敌兜底。
     */
    private laneSlotTarget(m: WarMan, leaders: Map<number, WarMan>): [number, number] | null {
        // 攻城战（真有城墙那种）不归队：主人 2026-08-23 定「攻城战不再列阵行军，城墙坍塌后直接各自索敌接战」。
        // 城寨 / 漠北蒙古守方按野战算（siegeWithWalls=false），照常归队。
        // 🔴 [2026-10-11 主人报「战斗刚开始士兵全挤成一排」] 攻城战此前**一律没有阵位**
        //    （本函数第一行就 return null）⇒ 全军落到 aimAt ⇒ 全队追同一个点 ⇒ 一排。
        //    现在攻城战同样走阵位：列阵推进时整队方块平移，够不着不追（见 step 里 m.march 分支）。
        //    旧令「攻城不列阵行军」由 step 的 inReach 判定照顾：接敌即自由接战，不再回槽位。
        if (m.lane < 0 || this.remnantLanes.has(m.lane)) return null;
        // 🔴 [2026-10-12 主人报「守方寻敌不知道走城门还是直接找敌人」] 城墙还挡路时守方不归队：各自走城门出城，免得跟着卡在城里的领队打转
        if (m.f === 1 && this.battleType === 'siege' && this.siegeWithWalls) return null;
        // lane 就是 spawns 的下标（建口时 lane = this.spawns.length，见 start），这里仍核一次防漂
        const sp = this.spawns[m.lane];
        if (!sp || sp.lane !== m.lane) return null;
        const leader = leaders.get(m.lane);
        if (!leader || leader === m) return null;
        if ((m.noFoeSec ?? 0) < LANE_REGROUP_SEC) return null;   // 🔴 [2026-10-27] 玩家与士兵同一口径（原玩家免等）
        if (this.heroOrderPending(m)) return null;
        const uFwd = this.advanceVec[m.f];
        // 🔴 [2026-11-07 主人报「战术模式中，探马者不和其他军团站一起」] **玩家本人例外**：
        //    真被甩在阵外（本军活兵都不在 300px 内，见 keepHeroWithTroops）时，下面两道闸都不拦他 ——
        //    ① 领队目标在身后就返回 null；② 槽位在身后一律 noBackStep、超距一律不回去。
        //    这两条是给**士兵**立的（2026-10-27「不要往回找队」，防的是锚点落后把整队拖回头），
        //    玩家不是整队的一份位移源，他归队的唯一目的就是「和本军站一起」——主人这一条令在先，
        //    所以要往回走就得让他走，否则他永远站在阵外那块空地上。
        const stranded = m.hero === true && (m === this.heroMan ? this.heroStranded : this.keeperStranded);
        // 领队自身的目标或本队队级目标在领队/本兵身后（如杀穿敌营后掉头回师）时，不套用正向防倒退阵型槽位，让队员直接走寻敌回师
        if (!stranded && ((leader.tx - leader.x) * uFwd.x + (leader.ty - leader.y) * uFwd.y < -20
            || (leader.tx - m.x) * uFwd.x + (leader.ty - m.y) * uFwd.y < -20)) return null;
        const lt = !this.marching && !m.siegeW ? this.laneTargets.get(m.lane) : undefined;
        if (!stranded && lt && ((lt.x - leader.x) * uFwd.x + (lt.y - leader.y) * uFwd.y < -20
            || (lt.x - m.x) * uFwd.x + (lt.y - m.y) * uFwd.y < -20)) return null;
        const uSide = this.sideVec[m.f];
        const dDep = m.dep - leader.dep;
        const dSide = m.slotY - leader.slotY;
        const sx = leader.x - uFwd.x * dDep + uSide.x * dSide;
        const sy = leader.y - uFwd.y * dDep + uSide.y * dSide;
        // 🔴 [2026-10-25 主人令「只优化归队」] 归队只做**近距离对齐**，不许把人往后拖：
        //   ① 🔴 [2026-10-27] 槽位在身后的分量一律去掉（noBackStep），只横移或往前，一步不退。
        //      绝不掉头往回走 —— 10-25 实测本局最远倒走 2474px，
        //      就是「锚点（本队出生槽位最靠中心的活兵）落在后面 ⇒ 全队槽位都在后面 ⇒ 整队往回走」。
        //   ② 槽位离自己超过 LANE_REGROUP_MAX_DIST ⇒ 不回去，返回 null 交给前方索敌兜底。
        //   ⚠️ 2026-10-03 那套「跟活动锚点必须连续跟随、不能用 8px 死区」的防颤抖算法一个字不动
        //      （返回的仍是同一套槽位坐标，只是方向/距离加了闸，见 LANE_TRACK_EPS 头注）。
        if (stranded) return this.fieldBound(sx, sy);   // 玩家落单：槽位在哪就往哪走（含往回）
        if ((sx - m.x) ** 2 + (sy - m.y) ** 2 > LANE_REGROUP_MAX_DIST ** 2) return null;
        const [fx, fy] = this.noBackStep(m, sx, sy);
        return this.fieldBound(fx, fy);
    }

    /**
     * 🔴 [2026-10-27 主人令「其他士兵也……不要往回找队」] 归队/跟队的目标点去掉往后（逆 advanceVec）的分量：
     *    只许横移或往前，一步都不往回走。取代 10-25 的「身后超过 LANE_REGROUP_MAX_BACK 才就地等」（150px 内照样后退）。
     *    用投影而不是「在后面就站住」：目标点连续变化，不会在前后边界上走走停停（防颤抖链，见 LANE_TRACK_EPS 头注）。
     */
    private noBackStep(m: WarMan, tx: number, ty: number): [number, number] {
        const u = this.advanceVec[m.f];
        const along = (tx - m.x) * u.x + (ty - m.y) * u.y;
        return along < 0 ? [tx - u.x * along, ty - u.y * along] : [tx, ty];
    }

    /**
     * 🔴 [2026-10-20 主人令「两军交战总是拥挤在一起，能不能展开战斗」「按你专业分析的执行」「野战和攻城战分开」]
     * 野战阵位拴绳：接战后每个兵横向（沿 sideVec）只在自己出生槽位 ± LEASH_LAT 内找敌、追敌，
     * 前后不限（战线照常推进），于是左中右各队各打各的，不再全军向接触点中心收拢成一团。
     * 生效范围：
     *   · 野战（含没有城墙的攻城战，与 siegeWithWalls 同一口径）：全场生效；
     *   · 🔴 [2026-10-20 主人令「攻城战分两段，第一波守军在城外，相当于野战，也注意这点」] 有城墙的攻城战**第一段**：
     *     第一波城外列阵的守军（outside1）还有人在城外 ⇒ 这批守军与城外的攻方兵照野战拴绳；
     *     城外守军打光（或退进城）⇒ 第二段攻城，全体解除，照旧走城门 / 绕缺口 / 打墙（原样不动）。
     *     城外守军的阵与最正对攻方的那面城墙平行（见 defOutsideBase），所以他们的横向轴用那面墙的方向，不用 sideVec。
     * 攻城武器、守门兵、残兵队（全图找敌）不拴；🔴 [2026-10-27] 玩家本人与士兵一样受拴绳。
     * `fieldLeash` 只给验收探针做新旧对照用，游戏里恒为 true。
     */
    fieldLeash = false;
    /**
     * 刷新残局清剿分队集合（remnantLanes）：
     *   1) 本队总兵力（场上存活 + 后备池）剩不到开局 REMNANT_FRAC（25%）；
     *   2) 或野战中敌方在场常规分队（lane >= 0）已全灭、场上仅剩敌方伏兵（lane < 0）——
     *      注意此处必须只看「当前场上存活的常规分队」（onFieldRegular），不能加后备池 s.pool！
     *      因为 spawnTick 只有在场上总人口 onField[ef] < 本场 trigger 时才会从 s.pool 刷下一波，
     *      当敌方用【敌】增兵在己方营地刷出 ≥trigger 人口的伏兵（lane=-1）且场上常规敌军被打光时，
     *      s.pool 虽有余兵却因 onField[ef] ≥ trigger 卡住不刷，必须立即让全军转入全图清剿回头消灭伏兵。
     */
    private refreshRemnantLanes(): void {
        const laneAlive = new Map<number, number>();
        const sideTotalAlive = [0, 0];
        const onFieldRegular = [0, 0];
        const onFieldAny = [0, 0];
        for (const s of this.spawns) {
            const poolPop = Math.max(0, s.pool) * s.pop;
            laneAlive.set(s.lane, (laneAlive.get(s.lane) ?? 0) + poolPop);
            sideTotalAlive[s.f] += poolPop;
        }
        for (const m of this.men) {
            if (m.hp <= 0) continue;
            if (!m.siegeW) {
                sideTotalAlive[m.f] += (m.hero && this.skirmish) ? 1 : m.pop;
            }
            if (m.lane >= 0) {
                laneAlive.set(m.lane, (laneAlive.get(m.lane) ?? 0) + m.pop);
                if (!m.siegeW && !m.hero) onFieldRegular[m.f] += m.pop;
            }
            if (!m.siegeW && !m.hero) onFieldAny[m.f] += m.pop;
        }
        if (!this.laneStart && sideTotalAlive[0] > 0 && sideTotalAlive[1] > 0) {
            this.laneStart = new Map(laneAlive);
        }
        if (this.laneStart) {
            this.remnantLanes.clear();
            for (const [l, a] of laneAlive) {
                const st = this.laneStart.get(l) ?? 0;
                const sp = this.spawns[l];
                const ef = sp ? (1 - sp.f) : -1;
                const enemyOnlyAmbush = (this.battleType !== 'siege' || (sp && sp.f === 1)) && ef >= 0 && onFieldRegular[ef] <= 0 && onFieldAny[ef] > 0;
                if ((st > 0 && a <= st * REMNANT_FRAC) || enemyOnlyAmbush) this.remnantLanes.add(l);
            }
        }
    }

    /** 本帧城外还有第一波守军活着（step 开头算一次，见 refreshOutsideWave1） */
    private outsideWave1Alive = false;
    private refreshOutsideWave1(): void {
        this.outsideWave1Alive = false;
        if (!(this.battleType === 'siege' && this.siegeWithWalls)) return;
        this.ensureGateInfo();
        for (const m of this.men) {
            // 🔴 [2026-10-22 查六计时修] 只算**守方**（f===1）的城外第一波：被【并】策反后 f 变 0 的兵
            //    仍带 outside1，旧判据不看阵营 ⇒ 会让 outsideWave1Alive 恒真，攻城第二段解不开拴绳。
            if (m.f === 1 && m.hp > 0 && m.outside1 && !this.insideRing(m.x, m.y)) { this.outsideWave1Alive = true; return; }
        }
    }
    /** 本兵拴绳的横向轴；不拴返回 null */
    private leashAxis(m: WarMan): { x: number; y: number } | null {
        if (!this.fieldLeash) return null;
        if (m.lane < 0 || m.siegeW || m.guardPost || this.remnantLanes.has(m.lane)) return null;   // 🔴 [2026-10-27] 玩家与士兵一样受拴绳
        if (this.battleType === 'siege' && this.siegeWithWalls) {
            if (!this.outsideWave1Alive || this.insideRing(m.x, m.y)) return null;
            if (m.f === 1) return m.outside1 ? this.defOutsideBaseCached().side : null;
        }
        return this.sideVec[m.f];
    }
    private leashHome(m: WarMan): number | null {
        const u = this.leashAxis(m);
        if (!u) return null;
        const sp = this.spawns[m.lane];
        if (!sp || sp.lane !== m.lane) return null;
        let px = sp.x, py = sp.y;
        if (sp.f === 1 && sp.outFwd !== undefined && sp.outSide !== undefined && this.battleType === 'siege' && this.deCity) {
            const B = this.defOutsideBaseCached();
            px = B.x + B.fwd.x * sp.outFwd + B.side.x * sp.outSide;
            py = B.y + B.fwd.y * sp.outFwd + B.side.y * sp.outSide;
        }
        return this.latAlong(u, px, py) + m.slotY;
    }
    /** 横向坐标（沿给定横向轴，以画布中心为原点） */
    private latAlong(u: { x: number; y: number }, x: number, y: number): number {
        return (x - this.worldCX) * u.x + (y - this.worldCY) * u.y;
    }
    /** 把移动目标点横向收回拴绳带内；目标离带太远（带内够不着，slack 之外）则原样放行，免得站在带边干等 */
    private leashPoint(m: WarMan, p: { x: number; y: number }, slack: number): { x: number; y: number } {
        const home = this.leashHome(m);
        if (home === null) return p;
        const u = this.leashAxis(m)!;
        const off = this.latAlong(u, p.x, p.y) - home;
        if (Math.abs(off) <= LEASH_LAT || Math.abs(off) > LEASH_LAT + slack) return p;
        const d = (off > 0 ? LEASH_LAT : -LEASH_LAT) - off;
        return { x: p.x + u.x * d, y: p.y + u.y * d };
    }

    /**
     * 玩家本人**有还没走完的令**（点地面）：这道令优先于一切自动换目标。
     * 🔴 [2026-10-03] 为什么必须单独立这一条：UI 写的是「点战场地面：玩家前往该点」
     *    （`PlayerScene13Control` 的提示原文），可真机实测（`scratch/_probe_lane_regroup_effects.mjs` ③）
     *    点完之后 **25/25 帧**被自动逻辑改写：归队分支把它改成领队槽位、或 `aimAt` 把它改成
     *    敌军重心/巡逻航点 —— 玩家点哪儿都没用。所以「点完没走到」这一整个窗口内，
     *    既不许归队改写、也不许 aimAt 改写（**是调用点的事**：光让 laneSlotTarget 返回 null
     *    不够，那样会掉进 aimAt 分支照样被改）。
     */
    private heroOrderPending(m: WarMan): boolean {
        return m === this.heroMan && this.heroClickOrder !== null;
    }

    /**
     * 把单位推出 DE 地图对象的占地矩形。碰撞尺寸来自 DAT 的地图格口径，
     * 在 2:1 投影中先还原为地图坐标，沿较浅穿透轴推出，因而会沿树/岩石边缘滑行。
     */
    /**
     * [性能 2026-11-23] 障碍物空间索引。实测攻城战「边界收口」每帧 4～8ms：每个兵对全场所有障碍物逐个算，最多四遍。
     * 一个障碍物只有在 |mapX| < limitX+0.15 且 |mapY| < limitY+0.15 时才会对这个兵产生任何作用（含标记接触），
     * 换成像素就是 |dx| < L×TILE_W 且 |dy| < L×TILE_H（L = 占地半径 + 兵身半径 + 0.15）。圈外的一律无作用 ⇒
     * 按格子分桶只取圈内候选，并按原数组下标升序交回，「最深穿透、并列取先出现者」的选法与逐个扫描完全相同。
     * 占地特别大的（或数值异常的）不进格子，每次都查。
     */
    private obsGrid = new Map<number, number[]>();
    private obsLarge: number[] = [];
    private obsMaxExt = 0.58;
    private obsSrc: typeof this.decorSprites = [];
    private obsCandIdx: number[] = [];
    private obsCand: typeof this.decorSprites = [];
    private static readonly OBS_CELL = 192;
    private static readonly OBS_LARGE_EXT = 2.5;
    private buildObstructionIndex(list: typeof this.decorSprites): void {
        this.obsGrid.clear();
        this.obsLarge.length = 0;
        this.obsMaxExt = 0.58;
        this.obsSrc = list;
        const C = Scene13WarLayer.OBS_CELL;
        for (let i = 0; i < list.length; i++) {
            const o = list[i];
            // 城墙件按 0.58 算、其余按自身占地；这里取三者最大，谁是墙都不会算小
            const ext = Math.max(0.58, o.obstruction!.x, o.obstruction!.y);
            if (!(ext <= Scene13WarLayer.OBS_LARGE_EXT) || !Number.isFinite(o.x) || !Number.isFinite(o.y)) { this.obsLarge.push(i); continue; }
            if (ext > this.obsMaxExt) this.obsMaxExt = ext;
            const k = (Math.floor(o.x / C) + 32768) * 65536 + (Math.floor(o.y / C) + 32768);
            const arr = this.obsGrid.get(k);
            if (arr) arr.push(i); else this.obsGrid.set(k, [i]);
        }
    }
    private obstructionsNear(px: number, py: number, unitTileRadius: number, list: typeof this.decorSprites): typeof this.decorSprites {
        if (list !== this.obsSrc) return list;   // 没建索引（或换了表）就照旧全查
        const C = Scene13WarLayer.OBS_CELL;
        const L = this.obsMaxExt + unitTileRadius + 0.15;
        const hx = L * TAC_TILE_W + 1, hy = L * TAC_TILE_H + 1;
        const idx = this.obsCandIdx;
        idx.length = 0;
        const gx0 = Math.floor((px - hx) / C), gx1 = Math.floor((px + hx) / C);
        const gy0 = Math.floor((py - hy) / C), gy1 = Math.floor((py + hy) / C);
        if (!(gx1 - gx0 < 64 && gy1 - gy0 < 64)) return list;   // 坐标异常（NaN/无穷）时不冒险
        for (let gx = gx0; gx <= gx1; gx++) {
            for (let gy = gy0; gy <= gy1; gy++) {
                const arr = this.obsGrid.get((gx + 32768) * 65536 + (gy + 32768));
                if (arr) for (let i = 0; i < arr.length; i++) idx.push(arr[i]);
            }
        }
        for (let i = 0; i < this.obsLarge.length; i++) idx.push(this.obsLarge[i]);
        idx.sort((a, b) => a - b);
        const out = this.obsCand;
        out.length = idx.length;
        for (let i = 0; i < idx.length; i++) out[i] = list[idx[i]];
        return out;
    }

    private resolveWorldObstructions(m: WarMan, activeObstructions: typeof this.decorSprites): void {
        let px = m.x, py = m.y;
        const unitTileRadius = this.radiusOf(m.key) / 40;
        // 🔴 [2026-10-12] 占地按 DE 原生一格（96×48）换算：物件素材按原生像素画，原用旧网格 64×32 ⇒ 碰撞框只有画面的 2/3
        const TILE_W = TAC_TILE_W, TILE_H = TAC_TILE_H;
        this.ensureGateInfo();
        const isPanicked = this.unitHasPanic(m);
        // 每轮按「最大穿透深度」优先解算：当士兵沿共线相邻墙段（W1→W2）贴墙滑行时，
        // 先由正对的墙面（penX 较小但 min(penX,penY) 最大）把士兵推出墙外表面，此时已不再与 W2 重叠；
        // 避免先碰到 W2 的内部接缝侧边（penY 极小 < penX）而被沿墙面反向弹回，造成贴墙移动时在接缝处高频卡顿闪动。
        for (let pass = 0; pass < 4; pass++) {
            let bestObj: (typeof activeObstructions)[number] | null = null;
            let bestDepth = 0;
            let bestMapX = 0, bestMapY = 0, bestLimitX = 0, bestLimitY = 0;
            for (const object of this.obstructionsNear(px, py, unitTileRadius, activeObstructions)) {
                if (!isPanicked && m.f === 1 && this.gateSpriteSet?.has(object)) continue;   // 🔴 [2026-10-12] 守方从自己城门进出（混乱中不可穿墙/门）
                if (!isPanicked && WALL_PASS_TYPES.has(m.key) && (this.wallBySprite?.has(object) || this.gateSpriteSet?.has(object))) continue;   // 🔴 [2026-10-13 主人令] 穿墙特种兵可以穿墙（混乱中不穿墙）
                const obstruction = object.obstruction!;
                const isWallObj = this.wallBySprite?.has(object);
                const dx = px - object.x, dy = py - object.y;
                const mapX = dx / TILE_W + dy / TILE_H;
                const mapY = dy / TILE_H - dx / TILE_W;
                const limitX = (isWallObj ? 0.58 : obstruction.x) + unitTileRadius;
                const limitY = (isWallObj ? 0.58 : obstruction.y) + unitTileRadius;
                if (pass === 0 && Math.abs(mapX) < limitX + 0.15 && Math.abs(mapY) < limitY + 0.15) {
                    if (object.obstructionReleaseAfterSec !== undefined) object.obstructionTouched = true;
                    // 单位已贴在墙/建筑碰撞边界（<= limit + 0.08）站桩攻击而不再产生穿透时，持续续期接触时间戳，防 0.35s / 1.5s 周期性断锁闪抖
                    if (Math.abs(mapX) <= limitX + 0.08 && Math.abs(mapY) <= limitY + 0.08) {
                        const wbTouch = this.wallBySprite?.get(object);
                        if (wbTouch && wbTouch.f !== m.f && (m.blockedBy === wbTouch || m.foe === wbTouch)) {
                            m.blockedBy = wbTouch;
                            m.blockedAt = this.battleSec;
                        }
                        if (m.lastObsSprite === object || (m.foe && 'sprite' in m.foe && (m.foe.sprite === object || m.foe.extraSprites?.includes(object)))) {
                            m.lastObsSprite = object;
                            m.lastObsAt = this.battleSec;
                        }
                    }
                }
                if (Math.abs(mapX) >= limitX || Math.abs(mapY) >= limitY) continue;
                const penX = limitX - Math.abs(mapX);
                const penY = limitY - Math.abs(mapY);
                const depth = Math.min(penX, penY);
                if (depth > bestDepth) {
                    bestDepth = depth;
                    bestObj = object;
                    bestMapX = mapX;
                    bestMapY = mapY;
                    bestLimitX = limitX;
                    bestLimitY = limitY;
                }
            }
            if (!bestObj) break;
            let mapX = bestMapX, mapY = bestMapY;
            const prevDx = m.prevX - bestObj.x, prevDy = m.prevY - bestObj.y;
            const prevMapX = prevDx / TILE_W + prevDy / TILE_H;
            const prevMapY = prevDy / TILE_H - prevDx / TILE_W;
            const penX = bestLimitX - Math.abs(mapX);
            const penY = bestLimitY - Math.abs(mapY);
            const stableSign = (m.zid & 1) ? 1 : -1;
            const signX = Math.abs(prevMapX) > 0.02 ? Math.sign(prevMapX) : (Math.abs(mapX) > 0.01 ? Math.sign(mapX) : stableSign);
            const signY = Math.abs(prevMapY) > 0.02 ? Math.sign(prevMapY) : (Math.abs(mapY) > 0.01 ? Math.sign(mapY) : stableSign);
            const enteredFromX = Math.abs(prevMapX) >= bestLimitX - 0.05 && Math.abs(prevMapY) < bestLimitY - 0.05;
            const enteredFromY = Math.abs(prevMapY) >= bestLimitY - 0.05 && Math.abs(prevMapX) < bestLimitX - 0.05;
            if (enteredFromX || (!enteredFromY && penX < penY)) {
                mapX = signX * bestLimitX;
            } else {
                mapY = signY * bestLimitY;
            }
            const wb = this.wallBySprite?.get(bestObj);
            if (wb && wb.f !== m.f) {
                m.blockedBy = wb;
                m.blockedAt = this.battleSec;
            }
            // 「碰到什么」单独计时：blockedAt 只给敌方城墙/城门用（blockedWall 靠它判「墙还挡着」），碰树碰房不许刷新它
            m.lastObsSprite = bestObj;
            m.lastObsAt = this.battleSec;
            px = bestObj.x + (mapX - mapY) * (TILE_W / 2);
            py = bestObj.y + (mapX + mapY) * (TILE_H / 2);
        }
        // 有城墙时严禁混乱士兵（或被推挤的士兵）穿墙瞬移进出城内
        if (this.ringBox && this.wallGates.length > 0) {
            const r = this.ringBox;
            const [pa, pb] = this.tileAB(m.prevX, m.prevY);
            const [ca, cb] = this.tileAB(px, py);
            const prevIn = pa > r.a0 && pa < r.a1 && pb > r.b0 && pb < r.b1;
            const curIn = ca > r.a0 && ca < r.a1 && cb > r.b0 && cb < r.b1;
            if (prevIn !== curIn) {
                let blockedCross = false;
                if (isPanicked) {
                    blockedCross = this.wallGates.some((w) => this.wallStanding(w));
                } else if (!WALL_PASS_TYPES.has(m.key)) {
                    // 🔴 [2026-11-04 主人报「守军攻击的时候，会卡在城门」] 原判据：跨墙线时离**任何**立着的墙段 < 95px 就弹回。
                    //    城门碰撞体沿门线只跨 ±80px，紧挨的墙段离门中心约 107px ⇒ 守军偏离门中线 30px 左右就离墙段 < 95px，
                    //    被当成「穿墙」弹回，只剩正中一条缝过得去 ⇒ 全挤在门口。
                    //    改为：看跨线处**离哪一件最近**——最近的是本方城门（守方能过）就放行；最近的是墙段且 < 95px 才挡。
                    // 🔴 [2026-11-07 主人报「战术模式，险要攻城战中，防守军有的士兵会被卡在城门」]
                    //    上一版只把「**还立着**的墙/门」放进候选：门一破就不再是候选，可破门口离两侧仍立着的墙只有 86~90px
                    //    （险要的墙件间距约 107px，碰撞点沿门线只跨 ±72px）⇒ 破门口也被判成「穿墙」，整帧退回 prev。
                    //    实测（探针 scratch/_probe_gate_stuck.mjs，居庸关破门后反攻）：113 个守军各被退回上千次、累计 6.3 万帧回弹，
                    //    每帧「推出去 → 弹回来」，人全部堆在破门口不动 —— 就是主人看到的「卡在城门」。
                    //    现改为：候选放进**所有**墙/门（塌的也算），最后看离得最近的那一件**还立着没有**：
                    //      · 最近的是已破的门 / 已塌的墙段（都是洞）⇒ 放行（走洞不是穿墙）；
                    //      · 最近的是还立着的墙段 ⇒ 照旧挡；
                    //      · 最近的是还立着的城门 ⇒ 只有守方能过（攻方照旧挡）。
                    const mx = (px + m.prevX) / 2, my = (py + m.prevY) / 2;
                    const PASS_R2 = 82 * 82;
                    let onOpenPass = false;
                    let nearStandingWall = false;
                    for (const w of this.wallGates) {
                        const standing = this.wallStanding(w);
                        const isPassable = !standing || (m.f === 1 && w.key === 'STONE_GATE');
                        const pts = w.extraSprites ? [w.sprite, ...w.extraSprites] : [w.sprite];
                        for (const s of pts) {
                            const d2 = (mx - s.x) ** 2 + (my - s.y) ** 2;
                            if (d2 < PASS_R2) {
                                if (isPassable) { onOpenPass = true; break; }
                                nearStandingWall = true;
                            }
                        }
                        if (onOpenPass) break;
                    }
                    blockedCross = !onOpenPass && nearStandingWall;
                    // 🔴 [2026-11-04 主人报「守军刷新出来会刷到墙里，不动的时候一直在闪」] 上一帧本就嵌在墙件碰撞框里的守军
                    //    （出生点压在墙上），被推出墙时可能跨过墙线 ⇒ 若照样弹回，就每帧「推出→弹回」卡在墙里闪。这种情况放行。
                    if (blockedCross && m.f === 1) {
                        for (const object of activeObstructions) {
                            if (!this.wallBySprite?.has(object)) continue;
                            const ob = object.obstruction!;
                            const dx = m.prevX - object.x, dy = m.prevY - object.y;
                            if (Math.abs(dx / TILE_W + dy / TILE_H) < ob.x + unitTileRadius && Math.abs(dy / TILE_H - dx / TILE_W) < ob.y + unitTileRadius) {
                                blockedCross = false;
                                break;
                            }
                        }
                    }
                }
                if (blockedCross) {
                    px = m.prevX;
                    py = m.prevY;
                    if (m.panicAng !== undefined) {
                        m.panicAng += Math.PI + (Math.random() - 0.5) * 0.6;
                    }
                }
            }
        }
        m.x = px;
        m.y = py;
    }

    /**
     * 接触交战音景（land_contact）的开关：**只跟近战接触走**。
     *
     * 🔴 [2026-09-15 主人定]「这个音效主要是近战音效，战斗到后期往往只剩下远程兵了，
     *    可以停吗？渐隐。」——改前它是一次性循环，起了就垫到演出退场，
     *    近战全死光只剩弓弩对射时绞杀声还在响。
     *
     * 判据：本帧 `meleeContactCount > 0`（有近战兵够得着活人）就开；
     * 连续 MELEE_QUIET_SEC 秒一个都没有才淡出 —— 给一段缓冲是必要的，
     * 近战对砍本来就会短暂脱离、换目标、被推开，按「这一帧有没有」直接开关会一秒抽好几次。
     * 淡入淡出由 AudioManager 的 startLoop/stopLoop 自带（FADE.loop），
     * 且两者互相撤销：淡出途中又接上近战，会当场回到正常音量，不会先静音再重来。
     * 🔴 [2026-11-20 主人定] 播报与接触音景可重叠；重叠时由 AudioManager 把音景压到 0.35，此处不再因播报停轨。
     */
    private tickContactSfx(dt: number): void {
        if (this.skirmish) {
            if (this.contactSfxOn) {
                this.contactSfxOn = false;
                audioManager.stopSceneLoop('land_contact');
            }
            return;
        }

        if (this.meleeContactCount > 0) {
            this.meleeQuietSec = 0;
            if (!this.contactSfxOn) {
                this.contactSfxOn = true;
                audioManager.startSceneLoop('land_contact');
            }
            return;
        }
        if (!this.contactSfxOn) return;
        this.meleeQuietSec += dt;
        if (this.meleeQuietSec >= MELEE_QUIET_SEC) {
            this.contactSfxOn = false;
            audioManager.stopSceneLoop('land_contact');
        }
    }

    private step(dt: number): void {
        if (this.over) return;
        // 近战接触音景：每帧重新数，本帧的计数在下面的兵种循环里累加，循环跑完在 tickContactSfx 里结账
        this.meleeContactCount = 0;
        // ── 打不完的检测（当前只观察不动手，见 STALL_GUARD_ENFORCE）──
        this.battleSec += dt;
        if (this.pendingWallFalls.length) {
            const due = this.pendingWallFalls.filter((p) => p.at <= this.battleSec);
            if (due.length) {
                this.pendingWallFalls = this.pendingWallFalls.filter((p) => p.at > this.battleSec);
                for (const p of due) this.collapseOneWall(p.b, true);
            }
        }
        const hardStop = this.battleSec > HARD_STOP_SEC;
        // lastKillSec > 0 = 本场已经死过人；第一滴血之前不启用这条（开局双方还在相向而行）
        const noKill = this.lastKillSec > 0 && this.battleSec - this.lastKillSec > NO_KILL_SEC;
        if ((hardStop || noKill) && !this.stallReported) {
            this.stallReported = true;
            const why = hardStop ? 'hardStop' : 'noKillStall';
            const quietSec = +(this.battleSec - this.lastKillSec).toFixed(1);
            console.warn(
                `⚠️ [Scene13War] 这一局判定为「打不完」（${why}）：已打 ${this.battleSec.toFixed(0)}s、`
                + `${quietSec}s 没人阵亡。当前放行不收场（STALL_GUARD_ENFORCE=false），已落一条 stallDetected 记录。`,
            );
            this.diagPush(why, { sec: +this.battleSec.toFixed(1), quietSec });
            this.diagReport('stallDetected:' + why);   // 挂死也留档（不占最终那条记录的名额）
            if (STALL_GUARD_ENFORCE) {
                this.forceResultByRatio(0.85);
                return;
            }
        }
        this.spawnTick(dt);
        // 🔴 [2026-09-09 主人定] 玩家 / 维序者阵亡 10 秒复活倒计时
        if (this.heroRespawnTimer > 0) {
            this.heroRespawnTimer -= dt;
            if (this.heroRespawnTimer <= 0) {
                this.heroRespawnTimer = 0;
                this.respawnHero();
            }
        }
        if (this.keeperRespawnTimer > 0) {
            this.keeperRespawnTimer -= dt;
            if (this.keeperRespawnTimer <= 0) {
                this.keeperRespawnTimer = 0;
                this.respawnKeeper();
            }
        }
        // 🔴 [2026-08-29 主人需求] 城墙内侧箭塔开火（射程内最近攻方士兵 → 射箭 + 开火火花；纯视觉）
        // 🔴 [2026-10-20 主人令「删除战术模式中的10秒，30秒自动坍塌，改为，城门坍塌后，城门一边的城墙也自动坍塌，并可以通行」]
        //    城墙不再定时自动坍塌（原「受伤城墙每 10 秒塌一处」已删）；30 秒「非墙装饰去碰撞」也删 —— 开局就已全部可通行。
        //    现行两条：① 墙被打到各自随机破口档即塌（`collapseOneWall`）；② 城门 0 血倒塌 → 门旁至城垛那一段城墙同塌（`collapseGateSideSegment`）。
        if (this.battleType === 'siege' && this.siegeWithWalls) this.ensureGateInfo();
        if (this.battleType === 'siege' && this.siegeWithWalls && this.deployT <= 0 && this.battleSec - this.flowBuiltAt >= 1) this.buildFlowField();
        // 🔴 [2026-10-18 主人定] 当城门被摧毁后，守方集体发动反攻：立即解除城内原位驻守限制（guardPost 与 holdLanes），全军主动出击
        if (this.battleType === 'siege' && this.isDefenderGateDestroyed()) {
            this.holdLanes.clear();
            for (const u of this.men) {
                if (u.f === 1 && u.guardPost) {
                    u.guardPost = undefined;
                    u.stuckT = 0;
                    u.aimT = 0;
                }
            }
        }
        this.stepArrowTowers(dt);
        // 开场列阵待命倒计时：阶段内全军静止渐显，结束才开打（主人 2026-08-16）
        if (this.deployT > 0) {
            this.deployT -= dt;
            if (this.deployT <= 0) {
                // 🔴 [2026-08-30 修·滑步] 部署期全军静止，stuckT 累计到几秒高位；
                //    部署结束开始移动时 stuckT 仍 > STUCK_IDLE_SEC，渲染层误播待命帧 = 人平移脚不迈（滑步）。
                //    部署结束这一帧清空 stuckT，移动立刻切回走路帧。
                for (const m of this.men) m.stuckT = 0;
                if (!this.battleBriefingSpeaking && !audioManager.isSpeechDucking() && !speechAnnouncer.isSpeaking()) {
                    audioManager.play('battle_horn', { fadeInMs: 150 });
                }
            }
        }
        const deploying = this.deployT > 0;
        this.tickScene13Skills(dt, deploying);
        // 敌军重心（每帧 O(n)，供 aimAt 兜底）
        const cx = [0, 0], cy = [0, 0], cn = [0, 0];
        for (const m of this.men) { cx[m.f] += m.x; cy[m.f] += m.y; cn[m.f]++; }
        this.enemyCen = [0, 1].map(f => cn[f] ? { x: cx[f] / cn[f], y: cy[f] / cn[f] } : null);
        this.phaseMark('pre');
        this.marchTick(dt, deploying);
        this.phaseMark('march');

        this.rebuild();
        this.phaseMark('rebuild');
        this.refreshOutsideWave1();// 🔴 [2026-10-20] 攻城战第一段（城外守军在）照野战拴绳，见 leashAxis
        if (!deploying) {
            this.syncHeroToLiveSquad();
            this.refreshRemnantLanes();
            this.updateLaneTargets();
        }
        this.phaseMark('laneTargets');
        // 先登记全体有效锁定，新索敌者才能看见排在自己后面的同伴已占用的名额。
        this.reserveExistingTargets(deploying);
        this.phaseMark('reserve');

        // 🔴【分队机制：战斗时分散，移动时回归队形】每帧选出存活分队的**锚点**（＝队员归队时的队形原点）。
        //    🔴 [2026-10-03 主人令「换成中心兵」] 锚点＝**本队出生槽位最靠阵列中心的那位存活兵**
        //       （原规则：优先存活旗手，否则本队最早出生的存活兵）。
        //       他阵亡 → 下一帧自动换成「剩下的里面最靠中心的」，不需要计时器或额外状态。
        //    ⚠️ 打分只用**出生槽位**（`dep` / `slotY`，出生时定死、终身不变）与阵列几何，
        //       **与"现在谁还活着"无关** —— 这是实测逼出来的：第一版按「存活成员的槽位重心」取最近者，
        //       重心会随阵亡微移，而 48 与 72 两格离重心几乎等距 ⇒ 锚点在并列候选间来回翻
        //       （真机实测 87 次换锚点 / 38s，其中只有 4 次是真阵亡），全队跟着反复改坐标：
        //       跟随断档率 0.93% → 2.24%、反转率 0.024 → 0.034（量具 scratch/_probe_center_anchor.mjs）。
        //       改成固定打分后，**只在中心兵阵亡（或有更靠中心的新兵到位）时才换人**。
        //    ⚠️ 绝不用实时坐标：实时坐标每帧都在动，那样算出来的"中心"会带着全队一起抖 ——
        //       2026-10-03 刚修完「锚点抖 → 全队跟着抖」那一整条链（见 LANE_TRACK_EPS 与 _probe_tremble_trace.mjs）。
        //    ⚠️ 玩家本人永不担任锚点：他是被锚定的一方（绑到本队），不能反过来当锚点把整队拖在身后；
        //       他 slotY=0、站在相同兵种出兵口位置（dep=0，见 start 里 heroDep）正是阵列中心，所以这条排除必须留着。
        const laneLeaders = new Map<number, WarMan>();
        const laneLeaderScore = new Map<number, number>();
        for (const m of this.men) {
            if (m.hp <= 0 || m.lane < 0 || m.hero || m.guardPost || this.remnantLanes.has(m.lane)) continue;
            // 阵列几何：出生槽位 = 第 rank 排（间距 spDep）× 第 file 列（间距 sp），
            // 每批每口 sideCap÷SIDE_LANES 人口（默认 500÷10=50）→ 排数 = 配额 ÷ 列数
            const sp = marchSpacingOf(m.key);
            const spDep = marchDepthSpacingOf(m.key);   // 与出兵排阵同一式（行距＝列距）
            const ranks = Math.max(1, Math.ceil((this.sideCap / SIDE_LANES) / this.filesOfSide(m.key, m.f as 0 | 1)));
            const depC = ((ranks - 1) / 2) * spDep;
            const ey = m.slotY / sp;
            const ex = (m.dep - depC) / spDep;
            const score = ex * ex + ey * ey;
            const best = laneLeaderScore.get(m.lane);
            if (best === undefined || score < best) {   // 平手时先遇到的（＝出生更早的）胜出，确定且稳定
                laneLeaders.set(m.lane, m);
                laneLeaderScore.set(m.lane, score);
            }
        }
        // 🔴 [2026-10-03 主人令]「攻城就是不归队才没事，野战有归队所以颤抖。如果野战归队少，不就颤抖也少了。
        //    附近有敌人就不用归队。」
        //    → **净空判据**：本队锚点周围 MARCH_R（300px，现成的「行军索敌半径」，含义本来就是
        //      「这个圈里出现敌兵就算遇敌」，不新造尺度）内有活敌 → 这队**本帧不设锚点** →
        //      `laneSlotTarget` 拿不到锚点直接返回 null → 全队照旧各自索敌/散开，整队不归队。
        // [性能 2026-11-23] 原为每个领队各扫一遍全场（20 队 × 两三千人）；这一段里没有任何人改血量/目标/分队，整帧扫一遍记下即可
        let fightingLanes: Set<number> | null = null;
        for (const [lane, L] of laneLeaders) {
            const lt = this.laneTargets.get(lane);
            const ltClose = !!lt && (lt.x - L.x) ** 2 + (lt.y - L.y) ** 2 < 450 * 450;
            let laneFighting = ltClose;
            if (!laneFighting) {
                if (!fightingLanes) {
                    fightingLanes = new Set<number>();
                    for (const u of this.men) if (u.hp > 0 && u.lane >= 0 && u.foe && u.foe.hp > 0) fightingLanes.add(u.lane * 2 + u.f);
                }
                laneFighting = fightingLanes.has(lane * 2 + L.f);
            }
            if (laneFighting || this.search(L, MARCH_R, 0, false)) laneLeaders.delete(lane);
        }

        // 🔴 [2026-10-26 主人令「战斗临时结束，本队保持阵型前进」] 暂时脱战且没有队级目标的野战分队：
        //    领队前进、队员跟随各自槽位；整队速度取本队最低值，玩家自动跟队时也不能用英雄移速超过队伍。
        //    laneLeaders 的净空判据保持不变：本队有人交战或领队附近发现敌人时不建表，照旧散开接战。
        const laneFormationSpeeds = new Map<number, number>();
        if (!this.marching && this.battleType !== 'siege') {
            for (const m of this.men) {
                if (m.hp <= 0 || m.siegeW || !laneLeaders.has(m.lane)
                    || this.laneTargets.has(m.lane) || this.remnantLanes.has(m.lane)) continue;
                const spd = this.statsFor(m.key, m.f, false).spd;
                laneFormationSpeeds.set(m.lane, Math.min(laneFormationSpeeds.get(m.lane) ?? Infinity, spd));
            }
        }
        // 野战无队级目标的分队：整队朝「离本队最近的敌兵」推进（每队每帧算一次）。
        // 改前固定沿开局推进方向走 ⇒ 两军错开后前方已无敌人，整队一路走到地图边。
        const standbyGoals = new Map<number, { x: number; y: number } | null>();
        const standbyGoal = (m: WarMan): [number, number] => {
            let g = standbyGoals.get(m.lane);
            if (g === undefined) {
                const ref = laneLeaders.get(m.lane) ?? m;
                let best: WarMan | null = null, bd = Infinity;
                for (const o of this.men) {
                    if (o.f === m.f || o.hp <= 0) continue;
                    const d = (o.x - ref.x) ** 2 + (o.y - ref.y) ** 2;
                    if (d < bd) { bd = d; best = o; }
                }
                g = best ? { x: best.x, y: best.y } : null;
                standbyGoals.set(m.lane, g);
            }
            if (g) return this.fieldBound(g.x + m.jx, g.y + m.jy);
            const u = this.advanceVec[m.f];
            return this.fieldBound(m.x + u.x * MARCH_R, m.y + u.y * MARCH_R);
        };

        this.phaseMark('laneSetup');
        for (const m of this.men) this.stepMan(m, dt, deploying, laneLeaders, laneFormationSpeeds, standbyGoal);

        this.phaseMark('menLoop');
        // [诊断 2026-10-25] 每秒给「往后走」记一次账（只统计、不改行为，见 sampleBackwardIntent）
        if (this.battleSec - this.backStatAt >= 1) {
            this.backStatAt = this.battleSec;
            this.sampleBackwardIntent(laneLeaders);
        }
        // 围殴计数结转：本帧数到的攻击者数留给下一帧用（同帧边遍历边结算，只能数到一半）
        for (const m of this.men) { m.atkers = m.atkNext; m.atkNext = 0; }
        for (const b of this.wallGates) { b.atkers = b.atkNext; b.atkNext = 0; }
        for (const b of this.defBuildings) { b.atkers = b.atkNext; b.atkNext = 0; }
        // 按本帧最终锁定关系核对计数；下一帧会从零重新登记追击名额。
        for (const m of this.men) { m.claimsNext = 0; }
        for (const b of this.wallGates) { b.claimsNext = 0; }
        for (const b of this.defBuildings) { b.claimsNext = 0; }
        for (const m of this.men) { if (m.foe && m.foe.hp > 0) m.foe.claimsNext++; }
        for (const m of this.men) { m.claims = m.claimsNext; }
        for (const b of this.wallGates) { b.claims = b.claimsNext; }
        for (const b of this.defBuildings) { b.claims = b.claimsNext; }

        this.phaseMark('claims');
        this.separate(dt, laneLeaders);
        this.phaseMark('separate');
        // 边界收口：追目标/风筝/推挤都可能把兵推出屏幕，统一 clamp 回场内（见 fieldBound）
        const activeObstructions: typeof this.decorSprites = [];
        for (const object of this.decorSprites) {
            object.obstructionTouched = false;
            if (object.layer === 'world' && object.obstruction && !object.obstructionDisabled && !object.destroyed) {
                activeObstructions.push(object);
            }
        }
        // 🔴 [2026-10-11 主人「你删除旧的13战术模式的战场界限了吗」] **这里才是真正每帧生效的旧 13 界限**：
        //    原为按**屏幕宽高**夹取（fieldW/fieldH ± 半身），注释却写着「见 fieldBound」——名不副实。
        //    现在统一走 `fieldBound`（= 120×120 格地图矩形 ±TAC_MAP_HALF_W / ±TAC_MAP_HALF_H）。
        if (activeObstructions.length > 0) this.buildObstructionIndex(activeObstructions);
        for (const m of this.men) {
            [m.x, m.y] = this.fieldBound(m.x, m.y);
            if (activeObstructions.length > 0) {
                this.resolveWorldObstructions(m, activeObstructions);
                [m.x, m.y] = this.fieldBound(m.x, m.y);
            }
        }
        for (const object of this.decorSprites) {
            const releaseAfter = object.obstructionReleaseAfterSec;
            if (releaseAfter === undefined || object.obstructionDisabled) continue;
            object.obstructionContactSec = object.obstructionTouched ? object.obstructionContactSec + dt : 0;
            if (object.obstructionContactSec >= releaseAfter) object.obstructionDisabled = true;
        }
        // 🔴 [2026-08-17] 结算「这一帧到底挪了没有」——推挤和边界都收口之后才算得准。
        //    想走却被前面的人堵住时位移≈0，此时再播移动帧就是**原地迈腿**（主人实锤）。
        //    这里只记录，渲染层据此改播待命帧；用累计时间而不是单帧，避免在走/停边界上每帧切动画。
        for (const m of this.men) {
            // 🔴 [2026-10-21 主人令「朝向统一按 DE 修」] 走路朝向 = 平滑后的**实际位移**方向（推挤、侧滑、边界都已收口）。
            //    DE 本体：陆军 max_yaw_per_second = FLT_MAX（转身不限速，869 个战斗单位里只有船与投石机限速）；
            //    MovingObject 把位移按「新 0.2 + 旧 0.8」指数平滑（二进制实证文档 §3.3）。平滑本身就是防抖，
            //    所以这里只留 8 向扇区边界迟滞（dir8Hyst），不再用确认/冷却锁。
            if (m.walked) {
                const fdx = m.x - m.prevX, fdy = m.y - m.prevY;
                m.mvX = (m.mvX ?? fdx) * 0.8 + fdx * 0.2;
                m.mvY = (m.mvY ?? fdy) * 0.8 + fdy * 0.2;
                const spdF = (this.statsFor(m.key, m.f, m.hero === true).spd || 0) * dt;
                if (spdF > 0 && m.mvX * m.mvX + m.mvY * m.mvY > (spdF * 0.3) ** 2) {
                    const nd = this.dir8Hyst(m.dir, m.mvX, m.mvY);
                    if (nd !== m.dir) { m.dir = nd; m.dirCd = 0; m.pendingDir = nd; m.pendingDirT = 0; }
                }
                m.walked = false;
            } else {
                m.mvX = undefined; m.mvY = undefined;
            }
            // 🔴 [2026-10-03 修·冲锋静止] 列阵推进中等待槽位不属于卡死堵路，不累加 stuckT；
            //    🔴 [2026-11-07 修·开局镜头不跟乱入者] 列阵推进（!deploying && m.march）时士兵实际在走，
            //       必须照实写入 stepMax（原先误置 0，且 m.x 已踏上 m.tx 导致 hypot(tx-x,ty-y)=0，isMoving 恒假，镜头在开局行军期完全不跟）
            if (deploying || m.march) {
                m.stuckT = 0;
                m.netT = 0;
                m.stepMax = deploying ? 0 : Math.max(Math.abs(m.x - m.prevX), Math.abs(m.y - m.prevY));
                m.idlePose = false;
                m.prevX = m.x; m.prevY = m.y;
                continue;
            }
            const dx = m.x - m.prevX, dy = m.y - m.prevY;
            m.stepMax = Math.max(Math.abs(dx), Math.abs(dy));
            const spd = this.statsFor(m.key, m.f, m.hero === true).spd || 0;
            const want = spd * dt;
            // ① 单帧判定：被前面的人堵死、位移≈0（响应快，原逻辑不动）
            const frameStuck = m.st === 0 && want > 0 && (dx * dx + dy * dy) < (want * 0.25) ** 2;
            // ② 净位移判定（2026-08-26 主人「战车、大象疯狂颤抖，像卡在一个地方」）：
            //    被推挤来回震荡时**单帧位移并不小**（推开又被推回），①永远判不出来，
            //    stuckT 被一路清零 → 一直播移动帧配来回跳的坐标 = 原地抽搐。
            //    改看「一个窗口内净往前挪了多少」：净位移同样不到应走距离的 1/4，就按卡住处理。
            let netStuck = false;
            m.netT += dt;
            if (m.netT >= NET_STUCK_WINDOW) {
                const ndx = m.x - m.anchorX, ndy = m.y - m.anchorY;
                const wantNet = spd * m.netT;
                netStuck = m.st === 0 && wantNet > 0 && (ndx * ndx + ndy * ndy) < (wantNet * 0.25) ** 2;
                m.anchorX = m.x; m.anchorY = m.y; m.netT = 0;
            }
            if (netStuck) {
                m.stuckT = Math.max(m.stuckT, STUCK_IDLE_SEC + NET_STUCK_WINDOW);
            } else if (frameStuck) {
                m.stuckT += dt;
            } else {
                // 当旁边的队友软推挤或贴墙反弹产生瞬时单帧位移（>0.25*want）但距 anchor 的净位移仍不足 5px 时，
                // 平滑衰减 stuckT 而非瞬时归零，防止 netStuck 在下一帧立即失效造成 idle ⇄ move 每帧闪烁；
                // 一旦真正走出拥挤区（距 anchor > 5px），立即清零切回走路帧。
                const adx = m.x - m.anchorX, ady = m.y - m.anchorY;
                if (adx * adx + ady * ady > 25) {
                    m.stuckT = 0;
                } else {
                    m.stuckT = Math.max(0, m.stuckT - dt * 1.5);
                }
            }
            // 待命/移动姿态切换双阈值迟滞：进入 idle 需 stuckT > STUCK_IDLE_SEC 且 stepMax < 0.45，
            // 维持 idle 允许微小推挤（stepMax < 1.1 且 stuckT > 0.1），彻底杜绝在贴墙/贴队友时逐帧闪切贴图集
            if (m.st !== 0) {
                m.idlePose = false;
            } else if (m.idlePose) {
                m.idlePose = m.stuckT > 0.1 && m.stepMax < 1.1;
            } else {
                m.idlePose = m.stuckT > STUCK_IDLE_SEC && m.stepMax < 0.45;
            }
            m.prevX = m.x; m.prevY = m.y;
        }
        // 旗手战死 → 原地留下一面倒下的军旗。men 数组只在这一处出人，死亡侦测放这里最稳。
        for (const m of this.men) {
            if (m.hp <= 0 && m.flag) this.fallenFlags.push({ x: m.x, y: m.y, f: m.f, t: 0, fo: m.fo });
        }
        this.men = this.men.filter(m => m.hp > 0);
        // 🔴 [2026-10-11 主人令] 陆战口径：水/树林/建筑一律可通行 ⇒ 删去「逐帧把落水的士兵推回岸上」
        //    （原逻辑等于把水体当成不可通行区域，与新令冲突）
        for (const ff of this.fallenFlags) ff.t += dt;
        this.fallenFlags = this.fallenFlags.filter(ff => ff.t < FLAG_FALL);
        this.phaseMark('bounds');
        this.stepEffects(dt);
        // 🔴 [2026-08-29] 倒塌动画推进：collapse.t 累加，播完切 rubble 残骸常驻、清掉 collapse 状态
        for (const s of this.collapsibleSprites()) {
            const c = s.collapse;
            if (!c) continue;
            c.t += dt;
            if (c.t >= c.dur) {
                if (c.rubbleAsset) {
                    s.asset = c.rubbleAsset;
                    s.frame = 0;
                } else {
                    s.destroyed = true;
                }
                s.collapse = undefined;
            }
        }
        // 云漂移：一律左→右（攻方→守方），飘出右边就从左边绕回来
        // （用原图宽当余量，保证是整朵飘出去、整朵飘进来，绝不在画面里半途闪现）
        if (this.clouds.length && this.canvas) {
            for (const c of this.clouds) {
                c.x += c.vx * dt;
                const w = (c.img?.naturalWidth ?? 600) * c.scale;
                if (c.x > this.worldCX + TAC_MAP_HALF_W + w) c.x = this.worldCX - TAC_MAP_HALF_W - w;
            }
        }
        // 留下的尸体：死亡动画播完 → 烙进地面图永久保留（不再逐帧重画、不再参与排序）
        this.stepCorpses(dt);
        // 溃逃兵：反向移动 + 渐隐，跑完即消失（主人 2026-08-16）；穿林涉水同受地形减速
        for (const f of this.fleers) {
            const fSpdK = this.terrainSpeedAt(f.x, f.y) * this.uphillSpeedK(f.x, f.y, f.vx, f.vy);
            f.t += dt;
            f.x += f.vx * fSpdK * dt;
            f.y += f.vy * fSpdK * dt;
            f.ph += dt * 8;
        }
        this.fleers = this.fleers.filter(f => f.t < FLEE_DUR);

        // 平时按六档自动跟随；手动拖拽可停留 9 秒（含玩家交战时），但当前目标失效会立即恢复跟随。
        //    本块只在新战术模式跑（useGroundGL）；旧 13 无平移/缩放，不受影响。
        if (this.useGroundGL && this.canvas) {
            let targetFocusX = 0, targetFocusY = 0, count = 0;
            if (this.heroMan) {
                // 每帧先仲裁六档目标，即使手动停留也继续处理阵亡顺延与玩家交战打断。
                const tm = this.resolveHeroCamTarget(this.heroMan, dt);
                if (tm) {
                    targetFocusX = tm.x;
                    targetFocusY = tm.y;
                    this.lastCamFocusX = tm.x;
                    this.lastCamFocusY = tm.y;
                    this.hasLastCamFocus = true;
                    count = 1;
                } else if (this.camHoldT > 0 && this.hasLastCamFocus) {
                    // 目标半路阵亡处于 4.5 秒保底停留期：继续滑完到该目标倒下的最后位置并稳住，防止半路急刹停在空地上
                    targetFocusX = this.lastCamFocusX;
                    targetFocusY = this.lastCamFocusY;
                    count = 1;
                }
            }
            if (this.camSwitchLockTimer > 0) {
                this.camSwitchLockTimer = Math.max(0, this.camSwitchLockTimer - dt);
            }
            if (this.skillCamReturn > 0) {
                this.skillCamReturn = Math.max(0, this.skillCamReturn - dt);
            }
            if (this.userInteractingTimer > 0) {
                this.userInteractingTimer -= dt;
            } else {
                if (this.skillCamTimer > 0) {
                    // 放计后先看计策落点 SKILL_CAM_HOLD_SEC 场景秒（真实 4.5 秒，与特效/配乐同长，优先于六档跟随），看完回到跟随目标并进入 4.5 秒保底锁定。
                    // 敌战计伏兵从斜后方冲锋时，镜头实时跟随存活伏兵的重心一起推进。
                    this.skillCamTimer -= dt;
                    if (this.skillCamFollowUnits.length > 0) {
                        const alive = this.skillCamFollowUnits.filter((u) => u.hp > 0);
                        if (alive.length > 0) {
                            const [fx, fy] = this.denseClusterCenter(alive, this.skillCamX, this.skillCamY);
                            this.skillCamX = fx;
                            this.skillCamY = fy;
                        }
                    }
                    if (this.skillCamTimer <= 0) {
                        this.skillCamFollowUnits = [];
                        this.camSwitchLockTimer = CAM_HOLD_SEC;
                        this.skillCamReturn = SKILL_CAM_RETURN_SEC;
                    }
                    targetFocusX = this.skillCamX;
                    targetFocusY = this.skillCamY;
                    count = 1;
                } else if (count === 0 && !this.heroMan) {
                    if (this.battleType === 'siege' || this.deCity) {
                        // 无玩家观战攻城战：保持城心居中。
                        targetFocusX = this.worldCX;
                        targetFocusY = this.worldCY;
                        count = 1;
                    } else {
                        // 无玩家观战野战：沿用「跟随交战最激烈处」。
                        let sumX = 0, sumY = 0;
                        for (const m of this.men) {
                            if (m.hp > 0 && m.foe) {
                                sumX += m.x;
                                sumY += m.y;
                                count++;
                            }
                        }
                        if (count === 0) {
                            for (const m of this.men) {
                                if (m.hp > 0) {
                                    sumX += m.x;
                                    sumY += m.y;
                                    count++;
                                }
                            }
                        }
                        if (count > 0) { targetFocusX = sumX / count; targetFocusY = sumY / count; }
                    }
                }
                if (count > 0) {
                    const desiredPanX = (this.worldCX - targetFocusX) * this.tacticalZoom;
                    const desiredPanY = (this.worldCY - targetFocusY) * this.tacticalZoom;
                    const returnFrac = this.camSwitchLockTimer > 0 ? (1 - this.camSwitchLockTimer / CAM_HOLD_SEC) : 1;
                    // 放计去程 SKILL_CAM_SPEED；放计回程走 1.4→0.53 的 ease-out（只给放计用）；
                    // 其余（平时跟拍 / 换锁新目标）仍走原曲线，观感不变。
                    const returnRatio = this.skillCamReturn > 0 ? (this.skillCamReturn / SKILL_CAM_RETURN_SEC) : 0;
                    const camSpeed = this.skillCamTimer > 0
                        ? SKILL_CAM_SPEED
                        : (this.skillCamReturn > 0
                            ? (0.53 + 0.87 * returnRatio * returnRatio)
                            : (this.camSwitchLockTimer > 0 ? (0.45 + 1.05 * returnFrac * returnFrac) : 1.5));
                    const smooth = Math.min(1.0, camSpeed * dt);
                    // 最大屏幕速度按**真实像素/秒**算：dt 已乘场景倍速，先换算回真实秒再限
                    const maxStep = CAM_MAX_PX_PER_SEC * dt / GameConfig.COMBAT.SCENE13_TIME_SCALE;
                    let stepX = (desiredPanX - this.tacticalPanX) * smooth;
                    let stepY = (desiredPanY - this.tacticalPanY) * smooth;
                    const stepLen = Math.hypot(stepX, stepY);
                    if (maxStep > 0 && stepLen > maxStep) {
                        const k = maxStep / stepLen;
                        stepX *= k;
                        stepY *= k;
                    }
                    this.tacticalPanX += stepX;
                    this.tacticalPanY += stepY;
                    this.clampTacticalPan();
                }
            }
        }

        // 胜负：一方兵力枯竭（池 + 场上全灭）才算输（2026-08-11 主人修复后口径）
        const alive = [0, 0];
        for (const s of this.spawns) alive[s.f] += Math.max(0, s.pool) * s.pop;
        // 🔴 [2026-10-16 主人令「攻方没兵力了，攻方应该算输呀，攻城武器和乱入者不算兵力」]
        //    攻城武器（siegeW）不计兵力；乱入者/维序者首条命即为本队那 1 名普通兵（pop=s.pop），首次阵亡（heroDown）即置 pop=0，复活后永不占判负兵力。
        //    🔴 [2026-10-22] 小队模式例外：玩家本人算一个兵（「一个人先追」时全靠他，他倒下就算输）。
        for (const m of this.men) if (m.hp > 0 && !m.siegeW) alive[m.f] += (m.hero && this.skirmish) ? 1 : m.pop;
        this.refreshRemnantLanes();
        if (this.centerBld === undefined) this.centerBld = this.pickCenterBuilding();
        // 🔴 [2026-10-15 主人令「请等中间建筑坍塌后，再退出战术模式」] 中心建筑血归零 = 攻方已胜（centerKilled），
        //    但要等倒塌动画（COLLAPSE_ANIM_DUR）播完切成残骸才结束（centerDown）；等待期间不因攻方打光 / 到点改判。
        //    残骸素材没加载时 sprite 不会切残骸 ⇒ 最多再等 COLLAPSE_ANIM_DUR + 1.5 秒兜底。
        const centerKilled = !!this.centerBld && this.centerBld.hp <= 0;
        if (centerKilled && this.centerKilledAt < 0) this.centerKilledAt = this.battleSec;
        const cs = this.centerBld?.sprite;
        const centerDown = centerKilled && ((!cs?.collapse && (!!cs?.destroyed || !!cs?.asset.includes('_RUBBLE')))
            || this.battleSec - this.centerKilledAt >= COLLAPSE_ANIM_DUR + 1.5);
        const centerRule = this.battleType === 'siege' && !!this.centerBld;
        const timeUp = this.battleSec >= BATTLE_LIMIT_SEC;
        const waitCollapse = centerRule && centerKilled && !centerDown;
        if (waitCollapse) {
            this.meleeContactCount = 0;
            this.meleeQuietSec = MELEE_QUIET_SEC;
        }
        // 武将技交战判据：与音景同一个数，但不看播报（见 engagedQuietSec）
        this.engagedQuietSec = this.meleeContactCount > 0 ? 0 : this.engagedQuietSec + dt;
        // 近战接触音景结账：本帧兵种循环已把 meleeContactCount 数完，这里决定淡入还是淡出。
        this.tickContactSfx(dt);
        // 🔴 [2026-10-26 主人令「双方有一方无兵即算输」] 野战与攻城统一：池＋场上可计兵力任一方便是零，立即判该方负；
        //    不再要求攻城守方必须中心建筑被拆才败，也不让中心建筑倒塌动画推迟无兵判负。
        const noTroopDecision = !(centerRule && centerKilled) && (alive[0] <= 0 || alive[1] <= 0);
        if (noTroopDecision || (!waitCollapse && (centerDown || timeUp))) {
            this.over = true;
            // 🔴 [2026-11-20 主人令] 判负不掐战术播报；退场由 BattleSceneLayer 等 isBattleBriefingSpeaking 变假后再 exit
            if (this.contactSfxOn) {
                this.contactSfxOn = false;
                audioManager.stopSceneLoop('land_contact');
            }
            // 🔴 [2026-10-15 主人令] 300 秒倒计时到点仍未攻下城池（攻方未全灭且未拆掉中心建筑）⇒ 此次战斗算打平（'draw'）；野战无城池超时按残兵多少判胜负
            // 🔴 双方同时无兵（且中心建筑未倒）= 平局；中心建筑已倒塌 = 攻方胜（不被「攻方打光」改判）
            const isDraw = !centerDown && ((alive[0] <= 0 && alive[1] <= 0 && centerRule) || (timeUp && !noTroopDecision && centerRule));
            const attackerLost = !centerDown && (alive[0] <= 0 || (alive[1] > 0 && centerRule) || (timeUp && !centerRule && alive[0] <= alive[1]));
            const resultWinner: 'attacker' | 'defender' | 'draw' = isDraw
                ? 'draw'
                : (attackerLost ? 'defender' : 'attacker');
            // [2026-08-11 诊断] 主人报「兵没死光就结束」。这条日志证明是不是演出自己判的：
            // 若这条没打、场景却退了，说明是外部路径（自愈 exit / 引擎结算）提前收的场。
            // 🔴 用 console.warn 不用 gameLog：gameLog 要频道开启才打印，上一版诊断因此一条没出来
            console.warn(`🏁 [Scene13War] 演出判负(${resultWinner})：攻方余 ${alive[0]} 守方余 ${alive[1]} 精灵（1精灵=${this.troopsPerSprite}兵）`);
            this.diagPush('decision', { winner: resultWinner, alive });
            this.diagFlush('decision');
            // 胜负已定时先锁住残局与退场计时，再做战略结算，避免结算回调提前切图。
            // 停留期间士兵待命、旗帜继续飘；到期由 BattleSceneLayer.exit() 走现有画布渐变。
            this.beginLinger();
            (window as any).game?.battleScene?.beginLingerAfterDefeat?.();
            this.onDecision?.(
                resultWinner,
                { attacker: Math.round(alive[0] * this.troopsPerSprite), defender: Math.round(alive[1] * this.troopsPerSprite) },
            );
        }
        // 🔴 [2026-10-11 主人报「有的地图中，士兵不出现在出兵口，出兵口应该是营地的建筑」]
        //    开场待命期（deployT>0，实测 2.5 秒渐显倒计时）结束前，把列阵兵**钉回各自的出生点**
        //    （＝出兵口＝营地建筑所在格）。放在 step() 最末尾：本帧所有位移过程（逐兵推进/推挤/
        //    障碍推出/边界收口）都跑完之后再复位，渲染拿到的就是出生点坐标。
        //    起因（实测）：兵**生成位置本身是对的**（`anchorY` = 出兵口 y，实测 −450），
        //    但同一帧就被推离出兵口 —— 离自己出兵口的距离：步兵 485px、弩兵 684px、虎骑 884px，
        //    即越快的推得越远；而营地建筑留在出兵口上，画面就是「士兵不从营帐里出来」。
        //    待命期的既定口径本就是「全军静止渐显」（见上面 deploying 分支），故此处只是把它钉死。
        if (this.deployT > 0) {
            for (const m of this.men) {
                if (m.hp <= 0) continue;
                m.x = m.anchorX;
                m.y = m.anchorY;
                m.prevX = m.anchorX;
                m.prevY = m.anchorY;
                m.sepX = 0;
                m.sepY = 0;
            }
        }
        // 🔴 [2026-11-07 主人报「战术模式中，探马者不和其他军团站一起」] 玩家与本军的归属检查放在最末尾：
        //    这时本帧所有位移都已结算完，判定用的是真实站位；渐显期落位也已经在上面钉回 anchor 之后，
        //    本方法改 anchor 不会被同帧覆盖。
        this.heroRejoinT -= dt;
        if (this.heroRejoinT <= 0) {
            this.heroRejoinT = HERO_REJOIN_SEC;
            this.keepHeroWithTroops();
        }
        this.updateTacticalAnimals(dt);
    }

    /**
     * 逐兵推进一帧：step 逐兵循环的循环体原样搬过来，只把属于这层循环的 `continue` 换成 `return`。
     * 🔴 [2026-11-30 性能] step 原来 1600 多行，超过 V8 优化编译的函数体积上限（约 60KB 字节码），
     *    浏览器从头到尾只用基线模式跑它；拆成两段后都能被优化。无头交替对照（普拉提亚之战 1852 人）推演每帧 6.4 → 4.6ms，
     *    见 docs/03-runtime/lag-casebook.md 案例 P。以后往这里或 step 里加代码，别再把两段合回一个函数，也别再塞几百行进去。
     */
    private stepMan(
        m: WarMan,
        dt: number,
        deploying: boolean,
        laneLeaders: Map<number, WarMan>,
        laneFormationSpeeds: Map<number, number>,
        standbyGoal: (m: WarMan) => [number, number],
    ): void {
        this.releaseReservedTarget(m);
        if (m.hp <= 0) return;
        m.rideShot = false;   // 骑射（边走边射）每帧现判：只有下面骑射分支这一帧真的在跑才置位，渲染层据此播跑动帧
        if ((m.dirCd ?? 0) > 0) m.dirCd = Math.max(0, (m.dirCd ?? 0) - dt);
        if ((m.defectInvulnTimer ?? 0) > 0) m.defectInvulnTimer = Math.max(0, (m.defectInvulnTimer ?? 0) - dt);
        // 开场列阵待命：静止渐显，不索敌、不移动、不攻击（主人 2026-08-16）
        if (deploying) {
            m.st = 0;
            m.foe = null;
            m.fightT = 0;
            if (m.fadeT > 0) m.fadeT -= dt;
            m.ph += dt * 8 / 1.5;   // 待命动画（与残局待命同速）
            return;
        }
        // 🔴 [2026-10-14 主人令「看到敌人再发起进攻，或者挨打发起进攻」「想一个让守方不分兵的方法」]
        // 🔴 [2026-10-15 主人令「改为看到敌人就发起反击」「攻守双方开战的距离太近了，敌人都冲到眼前了，才开战，请拉开点距离」]
        //    注意此处在 `m.next -= dt`（10165 行）之前，故须用 `m.next <= dt` 判断本帧索敌到点（原写 `m.next <= 0` 因下方的重置恒为 false 导致远距索敌从未执行）；
        //    目视迎战距离拉大至 600px，敌军进入阵前 600px 即全军迎战。
        if (this.holdLanes.size && m.lane >= 0 && this.holdLanes.has(m.lane)
            && (!this.marching || m.foe || (m.hurtAt !== undefined && this.battleSec - m.hurtAt < 1) || (m.next <= dt && this.search(m, 600, 0, false)))) {
            this.holdLanes.clear();
            if (this.marching) {
                this.marching = false;
                for (const u of this.men) {
                    u.march = false;
                    u.noFoeSec = LANE_REGROUP_SEC;
                    u.stuckT = 0;
                    u.netT = 0;
                }
            }
        }
        // 🔴 [2026-08-23 → 2026-10-15 规则沿革]
        //    · 曾规定「攻城战开局双方按兵不动（30 秒待命），等攻城器把墙砸塌」（2026-08-23/09-09）；
        //    · 2026-10-11 去掉待命闸、2026-10-13「所有都改为开局就动」⇒ **开局待命已作废**
        //      （现在只有上面的 `deploying` 列阵渐显 2.5 秒会让人站住）。
        //    · 墙的坍塌规则现行（2026-10-20 令）：不再定时自动塌；墙打到随机破口档即塌，城门倒 → 门旁至城垛一段同塌
        //      （见 `collapseOneWall` / `collapseGateSideSegment`）；攻城武器照旧优先砸最近的门/墙。
        // 【胜】固己防：10 秒无敌期间，全军真实血量（m.hp）持续往上涨（对称混战计，折合己方全军初始 10% 总血量）
        if (this.unitHasShield(m) && !m.siegeW) {
            const baseMaxHp = m.hero ? this.heroMaxHp(m.key, m.f) : this.statsFor(m.key, m.f).hp;
            const capHp = Math.max(baseMaxHp, m.skillMaxHp ?? baseMaxHp);
            const healPerSec = m.skillHealPerSec ?? ((capHp - m.hp) / SKILL_SHIELD_SEC);
            if (m.hp < capHp && healPerSec > 0) {
                m.hp = Math.min(capHp, m.hp + healPerSec * dt);
            }
        }
        // [2026-09-05 玩家] 玩家有键盘输入 → 本帧只走不打；受控编队「待命」= 不动、够得着照打
        if (m === this.heroMan && this.stepHeroInput(m, dt)) return;
        // 玩家的点地面令：走到就作废（之后归队/索敌照旧接管）
        if (m === this.heroMan && this.heroClickOrder) {
            const cd = Math.hypot(m.x - this.heroClickOrder.x, m.y - this.heroClickOrder.y);
            if (cd <= ARRIVE_EPS) {
                this.heroClickOrder = null;
            } else if (cd < this.heroClickBest - HERO_CLICK_PROGRESS_PX) {
                this.heroClickBest = cd;
                this.heroClickStallT = 0;
            } else if (!m.foe) {
                // 🔴 [2026-10-27 主人报「玩家寻敌有问题，不是站着不动，但也不动，跟卡住一样」]
                //    点地面令只有「走到」才作废；走不到（点在墙里 / 被地物或城墙挡住）时令永远挂着，
                //    heroOrderPending 一直为真 ⇒ 既不归队也不索敌（aimAt 被拦），人在原地使劲走却一动不动。
                //    连续 HERO_CLICK_STALL_SEC 秒没往点上靠近 HERO_CLICK_PROGRESS_PX 就作废，交还自动索敌 / 归队。
                //    正在打架（m.foe）不计时：令保留，打完接着走。
                this.heroClickStallT += dt;
                if (this.heroClickStallT >= HERO_CLICK_STALL_SEC) this.heroClickOrder = null;
            }
        }
        // 🔴 [2026-10-18 主人定] 攻城战第二波以后出门点还是9建筑，刷新后看城门是否被击毁，没有的话原地待命，被击毁城门发起反攻
        const isGuard = !!m.guardPost;
        // 🔴 [2026-10-27 主人令「自动模式下玩家走士兵同一套逻辑，守方本队在城里待命时玩家也一起待命」]
        //    原 heroHunt（玩家在「自动」下不吃列阵待敌 holdLanes 与分队待命 laneStandby、一直自己找敌人）已删，取代 10-20 / 10-21 的两条例外。
        //    玩家本队全灭时没有锚点 / 队级目标：与士兵一样落到下面的 aimAt（③ 本队目标 → ④ 全图最近敌人），不会原地站死。
        // 🔴 [2026-10-15 → 2026-10-26] 每个目标最多 4 队攻击；超出 4 队且场上已无其他可打目标的分队不设队级目标，野战仍继续前进
        const laneStandby = !this.marching && !m.march && m.lane >= 0 && !this.heroOrderPending(m) && !m.siegeW && !isGuard
            && !this.remnantLanes.has(m.lane) && !this.laneTargets.has(m.lane);
        // 🔴 [2026-09-09 主人定「两个选项：自动 / 待命」] 待命要把**玩家本人**也算进去，
        //    原来写的是 `!m.hero`，本人被排除在待命之外。
        const holdCmd = this.playerCmd === 'hold' && (m === this.heroMan || this.playerCtlLanes.has(m.lane));
        if (holdCmd || isGuard) { m.tx = m.x; m.ty = m.y; }
        const wt = this.statsFor(m.key, m.f, m.hero === true);
        const stats = wt;
        // 地形细分减速（水体减65% ×0.35、沼泽减20% ×0.8、树林减30% ×0.7、平地 ×1.0）；【攻】振己威狂暴移速 ×1.20
        const spdK = this.terrainSpeedAt(m.x, m.y) * (this.unitHasFrenzy(m) ? SKILL_FRENZY_MOVE : 1.0) * (m.hero ? HERO_SPEED_MULT : 1);
        // 【混】乱阵：处于混乱期的敌军胡乱走动 10 秒并持续掉血（期间停止攻击，受一切伤害 ×2.5）；
        //    守城站岗的兵原地发愣、不还手、不离岗，同样持续掉血
        if (this.unitHasPanic(m)) {
            m.st = 0;
            m.foe = null;
            m.fightT = 0;
            m.lock = 0;
            const bleedRate = this.skillPanicBleedRate[m.f] ?? (0.30 / SKILL_PANIC_SEC);   // 全场在场敌兵在 10 秒内平摊掉「全军初始总兵力 10%」的血量，最多扣至一丝血（0.01），须被攻击才死
            if (m.hp > 0.01) {
                m.hp = Math.max(0.01, m.hp - stats.hp * bleedRate * dt * this.shieldTakenMul(m));
            }
            if (m.hp <= 0.01 && m.casterConvertF !== undefined && m.casterConvertF !== m.f && !m.hero && !m.siegeW && !this.spawns[m.lane]?.commander) {
                this.convertSoldierByCaster(m, m.casterConvertF);
                return;
            }
            if (isGuard) {
                m.tx = m.x; m.ty = m.y;
                if (m.fadeT > 0) m.fadeT -= dt;
                m.ph += dt * (8 / LOOP_WINDOW_IDLE_SEC);
                return;
            }
            if (m.panicAng === undefined || m.panicTurnT === undefined || m.panicTurnT <= 0 || m.stuckT > 0.20) {
                // 换向时叠加强烈的向外扩散分量（远离周围同伴密集中心与城墙）+ 大角度随机乱窜，让混乱士兵四散奔逃不再扎堆或撞墙
                let rx = 0, ry = 0;
                const gx0 = (m.x / CELL_S) | 0, gy0 = (m.y / CELL_S) | 0;
                for (let gx = gx0 - 2; gx <= gx0 + 2; gx++) {
                    for (let gy = gy0 - 2; gy <= gy0 + 2; gy++) {
                        const cellArr = this.gs.get(HKEY(gx, gy));
                        if (!cellArr) continue;
                        for (const o of cellArr) {
                            if (o === m || o.hp <= 0) continue;
                            const dx = m.x - o.x, dy = m.y - o.y;
                            const d2 = dx * dx + dy * dy;
                            if (d2 > 1e-3 && d2 < 140 * 140) {
                                const inv = 1 / Math.sqrt(d2);
                                rx += dx * inv; ry += dy * inv;
                            }
                        }
                    }
                }
                let wallRepel = false;
                for (const wb of this.wallGates) {
                    if (!this.wallStanding(wb)) continue;
                    const wdx = m.x - wb.x, wdy = m.y - wb.y;
                    const wd2 = wdx * wdx + wdy * wdy;
                    if (wd2 > 1e-3 && wd2 < 160 * 160) {
                        const wd = Math.sqrt(wd2);
                        const wWeight = ((160 - wd) / 28) * 3.5;
                        rx += (wdx / wd) * wWeight;
                        ry += (wdy / wd) * wWeight;
                        wallRepel = true;
                    }
                }
                const hasRepel = rx * rx + ry * ry > 0.04;
                const baseAng = (m.panicAng !== undefined && m.stuckT > 0.20 && !wallRepel)
                    ? m.panicAng + Math.PI * (0.65 + Math.random() * 0.7)
                    : (hasRepel ? Math.atan2(ry, rx) + (Math.random() - 0.5) * (wallRepel ? 1.2 : 2.1) : Math.random() * Math.PI * 2);
                m.panicAng = baseAng;
                m.panicTurnT = 0.45 + Math.random() * 0.55;
                m.stuckT = 0;
            } else {
                m.panicTurnT -= dt;
                m.panicAng += Math.sin(this.battleSec * 6.5 + m.zid * 1.73) * 1.8 * dt;
            }
            let ux = Math.cos(m.panicAng);
            let uy = Math.sin(m.panicAng);
            const panicSpdK = this.terrainSpeedAt(m.x, m.y) * SKILL_PANIC_MOVE;
            const step = stats.spd * panicSpdK * this.uphillSpeedK(m.x, m.y, ux, uy) * dt;
            if (step > 0) {
                const nx = m.x + ux * step;
                const ny = m.y + uy * step;
                let hitWall: WarBuilding | null = null;
                for (const wb of this.wallGates) {
                    if (!this.wallStanding(wb)) continue;
                    const curD2 = (m.x - wb.x) ** 2 + (m.y - wb.y) ** 2;
                    const nextD2 = (nx - wb.x) ** 2 + (ny - wb.y) ** 2;
                    if (nextD2 < 72 * 72 && nextD2 < curD2) {
                        hitWall = wb;
                        break;
                    }
                }
                if (hitWall) {
                    m.panicAng = Math.atan2(m.y - hitWall.y, m.x - hitWall.x) + (Math.random() - 0.5) * 1.1;
                    m.panicTurnT = 0.45 + Math.random() * 0.45;
                    ux = Math.cos(m.panicAng);
                    uy = Math.sin(m.panicAng);
                } else {
                    m.x = nx;
                    m.y = ny;
                    m.walked = true;   // 朝向由 step 末尾按实际位移定（DE 口径）
                }
            }
            m.tx = m.x + ux * 60;
            m.ty = m.y + uy * 60;
            if (m.fadeT > 0) m.fadeT -= dt;
            m.ph += dt * (m.idlePose ? (8 / LOOP_WINDOW_IDLE_SEC) : 8);
            return;
        } else if (m.panicTurnT !== undefined && m.panicTurnT > 0) {
            m.panicTurnT = 0;
        }
        // 🔴 [2026-10-13 全面体检抓出·已修] 贴身距离必须**补偿单位自身碰撞半径**，否则大型攻城器永远打不到墙：
        //    墙/门的碰撞半宽 0.95 格，松开后停在 `53.67×(0.95 + radiusOf/40)` px 处
        //    （53.67 = √(TAC_TILE_W²/4 + TAC_TILE_H²/4) 的等轴换算，见 resolveWorldObstructions）。
        //    实测：步兵 r=8 → 61.7px、骑兵 r=10 → 64.4px（都 <65 ✅），
        //    但**攻城槌 r=18 → 75.1px、重型攻城 r=20 → 77.8px（恒 >65 ❌）** ⇒ 这两类对墙/门的攻击
        //    整条链（扣血、D25/D50/D75 破损档、`hitAt` 十秒坍塌排序）**从未生效过**，只剩定时坍塌在动。
        //    加回自身半径后攻城槌 65+18=83px > 75.1 ⇒ 够得着；步兵/骑兵仍然按 65 且远大于 61.7/64.4 ⇒ 行为不变。
        // 🔴 [2026-10-15 DE 高地机制] 射程随高地平滑提升：高打低每高 1 级射程 +5%（最高 +35%）；低打高不减
        const myElev = this.elevationLevelAt(m.x, m.y);
        const foeElev = m.foe ? this.elevationLevelAt(m.foe.x, m.foe.y) : 0;
        const dElev = myElev - foeElev;
        const elevRangeMul = (stats.rng > 65 && dElev > 0.2) ? (1.0 + Math.min(7, dElev) * 0.05) : 1.0;
        const REACH = Math.max(stats.rng * elevRangeMul, 65) + this.radiusOf(m.key);   // 出手扣血（近战贴身 65 + 自身半径 / 远程 rng）
        // 🔴 [2026-10-18 主人定] 城门还没破的第二波以后守军（isGuard）不要动、只原地攻击 ⇒ 索敌半径严格等于自身攻击距离 REACH
        const SIGHT = isGuard ? REACH : Math.max(stats.sight ?? 160, stats.rng > 65 ? Math.round(stats.rng * 1.15) + 40 : 0);   // 寻敌/丢目标迟滞（DE LOS，已含羽箭/锥头/护腕视野科技；保证远程视野始终大于最大射程）
        // 火矛手充能冷却递减（DE 30 秒充能，出生即满 → 首次进战就喷）
        if (FIRE_LANCER_TYPES.has(m.key)) m.chargeCd = Math.max(0, (m.chargeCd ?? 0) - dt);

        // 目标每 0.2s 重找（错开相位）；目标死/跑远保持不换
        // 🔴 [2026-08-25 已实测否决「去掉这 0.2s 空窗」] 别再动它，两次改法都试过了：
        //    ① 丢目标当帧立即重找（NOGAP=1）：真·索敌失败 3.1%→2.9%，几乎无收益；
        //       且连带多消耗一次 aimT，SEED 23 用时 275s→**900s 打满**。
        //    ② 只补一次 search、不碰 aim/next 节奏（NOGAP=2，隔离变量）：3.1%→3.0%，
        //       仍无收益，SEED 11 打满 900s。
        //    根因：那 3.1%「视野内有敌人却无目标」的兵，实测 **100% 都卡在这个节流窗内**
        //    （m.next>0，下次到点就锁上），没有一个是真找不到目标 —— search 的
        //    `free ?? best` 兜底保证了视野内有敌人就一定有目标。而且窗内的兵**照常朝
        //    aimAt 落点走**，不是站着发呆（那是已删的 claims 闸造成的，见下面 keep）。
        //    → 这 3.1% 就是 0.2s 节流的占空比本身，不是缺陷。
        //    ⚠️ DE 本体**没有**「索敌间隔/目标重获延迟」这种字段（已查 empires2_x2_p1.dat：
        //      只有 bird.search_radius 索敌半径、type_50.frame_delay 出手帧延迟、line_of_sight），
        //      所以别拿「DE 也有反应延迟」当理由——那是编的。留着的理由只有一条：实测去掉没收益还有害。
        //    复现：PROBE=1 [NOGAP=1|2] SEED=<n> node tools/war_sim.mjs
        m.next -= dt;
        // 🔴 [2026-08-23 修·攻方撞墙蹭] 攻城战攻方锁定的正面 linked 墙/门：打墙不封顶——
        //    DE 攻方人挤人攻墙，墙是长条，separate 软推挤会沿墙铺开不会挤一个点；
        //    否则 300+ 攻方兵只有 ~85 名额锁到墙，其余每帧锁不到墙 → 丢目标 → 穿墙蹭。
        // 🔴 [2026-08-23 主人定·重设计] 攻城武器凿墙：锁定的墙 hp 归零（视觉破损到顶 D75）也继续凿到
        //    40 秒墙塌（obstructionDisabled → siegeWallKeep 失效）才丢目标——防攻城锤打空一段后
        //    转追墙内守兵、撞墙（墙 40 秒前仍阻挡）来回蹭。
        // 🔴 [2026-08-25 修·「看得见敌人却站着不打」] keep 里**绝不能**再加
        //    `m.foe.claims < SPREAD_CAP`（原来有，已删）。两条理由：
        //    ① 与 search 的兜底自相矛盾：search 是 `free ?? best` —— 找不到空闲目标时
        //       **照旧返回最近的那个**。keep 说「你的目标满员了，走开」，search 下一句
        //       又把同一个人还给它 → 挤掉→重找→再挤掉，无限循环。
        //    ② 挤掉的那一帧若 m.next 还没归零（刚 search 过），走的是下面
        //       `else if (!keep) m.foe = null` —— 目标直接清空，**最多原地发呆 0.2 秒**。
        //    实测（war_sim，500 对镜，SEED 7/11/23 方向一致，口径已对齐游戏层的实时 claims）：
        //         带这道闸 → 真·索敌失败（视野内有敌人却无目标）8.4~12.2%，打/走切换 0.83~1.24 次/人·秒
        //         去掉      → 3.1~3.2%，0.24~0.25 次/人·秒；换目标次数几乎不变（0.26→0.24）
        //       —— 说明代价全在「丢目标后的空窗」，不在「换目标」。铺开 317→388px，用时持平。
        //    SPREAD_CAP 的设计本意是**分配新目标时**分流（search 里的 free 分支：
        //    「让第 5 个人去找次近的空闲目标」），不是把已经在交战的人赶走。DE 同理：
        //    单位锁定目标后打到目标死，不会因为「这人已经被 4 个人打了」自己走开。
        const previousTarget = m.foe;
        // 🔴 [2026-10-12 主人令「士兵优先攻击士兵」] 普通士兵正在打墙/建筑时，每个索敌周期重搜一次：
        //    视野里出现敌兵就改打兵（search 已是兵优先；没兵会重新选回墙）。
        // 🔴 [2026-10-15 主人令「让每一队有一个统一的攻击目标」] 若本兵锁定的敌兵不属于本队统一的 targetLane（且不在 <75px 贴身肉搏），
        //    在索敌周期到点（m.next <= 0）时允许重搜，归拢回本队目标。
        // 🔴 [2026-10-20 主人报「武将贴着墙的时候，为什么不打墙呢」]
        //    攻方近战兵（含乱入者）锁着墙后的敌兵、被一段敌墙顶住超过 0.35 秒、敌兵又不在挥刀距离内 ⇒ 放掉这个目标重新索敌，
        //    search 攻方段据此改砍挡着自己的这段墙。
        const wallStuckBw = (m.next <= 0 && m.f === 0 && this.battleType === 'siege' && this.siegeWithWalls && !m.siegeW
            && m.foe && !('sprite' in m.foe) && stats.rng <= 65 && (m.stuckT ?? 0) > 0.35
            && (m.foe.x - m.x) ** 2 + (m.foe.y - m.y) ** 2 > (REACH + 18) ** 2) ? this.blockedWall(m) : null;
        const wallStuck = !!wallStuckBw && wallStuckBw.f !== m.f;
        // 🔴 [2026-10-30 主人定「先把当前目标打掉，再去下一个目标」] 锁住目标就打到底，去掉中途因分队偏差/身后入城者强制打断换人的旧分支
        //    例外：当目标处于【混】乱跑状态且跑出近战挥刀范围时，就近改砍身边的混乱敌兵，不再死追同一个人满场来回跑
        const panicFoeRan = m.next <= 0 && stats.rng <= 65 && m.foe && !('sprite' in m.foe)
            && this.unitHasPanic(m.foe)
            && (m.foe.x - m.x) ** 2 + (m.foe.y - m.y) ** 2 > (REACH + 24) ** 2;
        const keep = this.canKeepTarget(m, SIGHT)
            && !(m.siegeW && m.foe && !('sprite' in m.foe) && m.next <= 0)
            && !wallStuck
            && !panicFoeRan;
        // 被墙顶住时也不回头锁墙后放箭的人（否则又锁回墙后目标、继续贴墙干顶）
        const hb = (m.siegeW && this.battleType === 'siege') || wallStuck ? null : this.recentAttacker(m, SIGHT);   // 🔴 [2026-10-12] 攻城武器不回头打人，只认城门/箭塔/中心建筑
        const reactWhileChasing = keep && previousTarget && hb
            && ('sprite' in previousTarget ? !m.siegeW : (previousTarget.x - m.x) ** 2 + (previousTarget.y - m.y) ** 2 >= REACH * REACH)
            && (hb.x - m.x) ** 2 + (hb.y - m.y) ** 2 < 65 * 65;
        if (!keep) m.rangeWait = 0;
        if (reactWhileChasing) {
            // 正在追赶打不到的敌人时，优先反击贴身攻击者；已能交战则保持原目标。
            m.foe = hb;
            hb.claims++;
            m.next = 0.2;
        } else if (keep && m.foe) {
            m.foe.claims++;
        } else if (m.next <= 0) {
            if (hb) {
                m.foe = hb;
                hb.claims++;
            } else {
                m.foe = this.search(m, SIGHT, MIN_RANGE_TYPES[m.key] ?? 0);
            }
            m.next = 0.2;
        } else if (!keep) m.foe = null;
        if (m.foe !== previousTarget) {
            m.fightT = 0;
            m.rangeWait = 0;
        }
        // 🔴 [2026-10-03] 无目标计时（归队门槛的唯一数据源，见 LANE_REGROUP_SEC）：
        //    放在索敌结算之后 —— 这里 m.foe 已是本帧最终值；有目标当帧清零，无目标才累加。
        m.noFoeSec = m.foe ? 0 : (m.noFoeSec ?? 0) + dt;

        // DE Attack Move：没有发现敌人时保持编队推进；个人视野内一旦锁敌，立即脱离编队交战。
        // 🔴 [2026-09-16 主人定]「野战的时候，玩家不要擅自先独立冲锋，第一波要跟着大部队，一起前进。」
        //    野战大部队第一波推进（this.marching）期间，玩家严格跟随大部队行军队列前进；
        //    除非大部队整体接战（!this.marching），或敌人近身贴脸（<65px）受到攻击，玩家不擅自脱队冲锋。
        // 🔴 [2026-10-11 主人报「开战全挤成一排」] **城墙不算锁敌**：攻城战 search 会把 wallGates 当目标，
        //    若按「锁敌即脱队」，全队 50 人第一轮索敌就锁定同一段墙、集体脱队压成一排。
        //    Attack Move 的脱队只对**真敌兵**生效（建筑目标用 'sprite' in foe 区分，见上方交战时计数那段）。
        if (m.march && m.foe && !('sprite' in m.foe) && m.foe.hp > 0) {
            // 🔴 [2026-10-27 主人令「保持同速阵型，直至看到敌方」] 列阵推进中一旦有士兵在自身视野（SIGHT）内看到敌兵，全军立即解除同速阵型展开接战
            this.marching = false;
            this.holdLanes.clear();
            for (const u of this.men) {
                u.march = false;
                u.port = null;
                u.noFoeSec = LANE_REGROUP_SEC;
                u.stuckT = 0;
                u.netT = 0;
            }
            const _d2 = (m.foe.x - m.x) ** 2 + (m.foe.y - m.y) ** 2;
            if (stats.rng > 65 && _d2 <= REACH * REACH) {
                m.tx = m.x;
                m.ty = m.y;
            }
        }

        // 列阵推进期间：移动目标恒为「本口锚点 + 自己的槽位」，每帧跟着阵型走，不走 aimAt。
        // 玩家与普通士兵完全同一套推进槽位公式，不再单走 laneSlotTarget 分支。
        if (m.march && m.port && !holdCmd) {
            const uFwd = this.advanceVec[m.f];
            const uSide = this.sideVec[m.f];
            const fwdDist = this.adv[m.f] - m.dep;
            const sx = m.port.x + uFwd.x * fwdDist + uSide.x * m.slotY;
            const sy = m.port.y + uFwd.y * fwdDist + uSide.y * m.slotY;
            // 🔴 [2026-10-11 主人令] 陆战口径：水/树林/建筑一律可通行 ⇒ 推进槽位不再避水（原「落水则收窄 slotY」已删）
            [m.tx, m.ty] = this.fieldBound(sx, sy);
        } else if (!m.foe && !holdCmd && !isGuard && !(m.lane >= 0 && this.holdLanes.has(m.lane))) {   // 城外列阵待敌与城内未破门守军：原地不动
            // 没在打架就持续更新移动目标走过去（0.5s 刷新一次）
            // 🔴 [2026-08-22] 守方破墙前待命远程：不更新移动目标（原地站桩射击，不追击）
            if (this.heroOrderPending(m)) {
                // 🔴 玩家本人点了地面还没走到：这道令优先 —— 既不归队、也不许 aimAt 改写他的目标点。
            } else if (laneStandby) {
                // 🔴 [2026-10-26 → 2026-10-30] 4 队集火上限只限制队级目标分配；
                //    队员优先回各自槽位（slot）；领队或无槽位时：攻城守方回城防区，野战/攻城攻方统一按 0.5s 周期走 aimAt 寻敌/攻门（不再每帧无节流乱跳或盲目沿 advanceVec 走到地图边）
                const slot = this.laneSlotTarget(m, laneLeaders);
                if (slot) {
                    [m.tx, m.ty] = slot;
                } else if (this.battleType === 'siege' && m.f === 1 && !this.men.some(o => o.f !== m.f && o.hp > 0 && !o.hero && !this.isInsideAttackerCamp(o.x, o.y))) {
                    const ret = this.defenderCityReturnGoal(m);
                    if ((m.x - ret.x) ** 2 + (m.y - ret.y) ** 2 > 180 * 180) {
                        const aim = this.gateExit(m, ret) ?? ret;
                        [m.tx, m.ty] = this.fieldBound(aim.x, aim.y);
                    } else {
                        m.tx = m.x;
                        m.ty = m.y;
                    }
                } else {
                    m.aimT = (m.aimT ?? 0) - dt;
                    if (m.aimT <= 0) {
                        const aim = (m === this.heroMan && this.playerCmd === 'hold')
                            ? null
                            : (this.battleType !== 'siege' ? (() => { const [gx, gy] = standbyGoal(m); return this.leashPoint(m, { x: gx, y: gy }, SIGHT); })() : this.aimAt(m));
                        if (aim && !m.march) { [m.tx, m.ty] = this.fieldBound(aim.x, aim.y); }
                        m.aimT = 0.5;
                    }
                }
            } else {
                const slot = this.laneSlotTarget(m, laneLeaders);
                if (slot) {
                    // 🔴【移动时回归队形】脱战的队员对齐本队领队的阵型槽位
                    [m.tx, m.ty] = slot;
                } else {
                    m.aimT = (m.aimT ?? 0) - dt;
                    if (m.aimT <= 0) {
                        // 🔴 [2026-09-09 主人报障「战术模式中玩家不会自动战斗」]
                        //    原来写死 `m.hero ? null`：玩家本人**永远不索敌**，只能键盘手操。
                        //    现在「自动」命令下本人照常索敌开打；「待命」下才不主动找目标。
                        const aim = (m === this.heroMan && this.playerCmd === 'hold') ? null : this.aimAt(m);
                        // 🔴 [2026-10-11 主人报「战斗刚开始士兵全挤成一排」] 列阵推进期间（m.march）
                        //    **不拿寻敌结果覆盖阵位** —— 这正是本文件 2928 行写的口径「够不着不追」。
                        //    改前无条件覆盖 ⇒ 同一口 50 人奔向同一个点 ⇒ 一排。
                        if (aim && !m.march) { [m.tx, m.ty] = this.fieldBound(aim.x, aim.y); }
                        m.aimT = 0.5;
                    }
                }
            }
        }

        let foe = m.foe;
        if (foe) {
            // 🔴 [2026-09-11] 这里**没有**最小射程出口：只剩贴脸目标时照常出手扣血，
            //    只是不生成弹丸（见下面 tooClose）。理由见 canKeepTarget 头注。
            let fd2 = 'sprite' in foe ? this.bldDist2(m.x, m.y, foe) : (foe.x - m.x) ** 2 + (foe.y - m.y) ** 2;
            const touchingFoeBld = 'sprite' in foe && (
                (m.blockedBy === foe && this.battleSec - (m.blockedAt ?? -99) < 0.35)
                || ((m.lastObsSprite === foe.sprite || (foe.extraSprites ? foe.extraSprites.includes(m.lastObsSprite as any) : false))
                    && this.battleSec - (m.lastObsAt ?? -99) < 0.35));
            /* ── 【骑射·边走边射】🔴 [2026-11-23 主人令「弓骑兵能改成一边移动一边攻击吗？要设定一个移动限制吗」] ──────
             * 取代 08-22 的段落式放风筝：那一版「跑的那一帧不出手」，主人报「弓骑兵一直跑、不战斗」；
             * 之后又加了「跑一段甩不开就本场放弃」（kiteGaveUp）⇒ 实际成了站撸：
             * 无头实测白登之战（同一随机种子），攻方 1400 名弓骑被近战砍中的帧里 92% 是站着挨砍。
             * 现在：近战敌兵逼进 kite 距离（表值 70 × DE_RULER_K ≈ 94px ≈ 1.75 格，刚在对方挥刀距离外）就拨马后撤，
             *   · 跑的同时照常按装填节奏放箭、照常结算伤害：不 continue，落到下面的攻击分支（准确率照 DE，不另扣）；
             *   · 画面：马头朝跑的方向、播跑动帧（渲染层认 rideShot），箭照样朝目标飞 = 回马射；
             *   · 拉开到 kite + RIDE_SHOT_GAP（≈ 3.75 格，仍在弓程内）就停下回身站射，敌人再逼近再跑。
             * 移动限制（防「一直跑」）：
             *   ① 跑不掉不跑：追兵移速不比自己慢（轻骑、骆驼等）⇒ 回身射，不背对着白挨砍（DE 里轻骑克骑射手那一环保留）；
             *   ② 跑的总量封顶（2026-12-01 主人报「弓骑兵能一直跑」改）：本场边跑边射累计路程（不分方向）满 RIDE_SHOT_RUN_MAX（8 格）
             *      就再也不跑、原地回身射到底。原先量的是「离到过的最前位置往后退多少」：往前/侧前跑不计数、还会把基准往前推，等于无限；
             *   ③ 不出地图、不退过本方出生基座后方 120px（原有）；撞墙、被挤住跑不动 ⇒ 原地站射 RIDE_SHOT_HOLD_SEC 再试；
             *   ④ 跑完还得够得着自己的目标：锁住的目标照打到底（10-30 主人定），不为躲人把目标跑丢。
             * 追兵 = 当前目标若是近战兵就是它；否则是半秒内砍过自己的近战兵（只躲他，箭照射原目标）。
             * 只躲近战（远程对射不跑，08-23 主人定）；守城待命兵、玩家「待命」令、玩家点地面令未走完、列阵推进中都不跑。
             * ⚠️ 这不是 DE 还原：DE 骑射手必须停下才能射。这是按史实（帕提亚回马射、草原骑射）做的我们的设计。
             */
            const kiteR = wt.kite;
            if (kiteR && !isGuard && !holdCmd && !m.march && !this.heroOrderPending(m)) {
                const uB = this.advanceVec[m.f];
                if ((m.rideHoldT ?? 0) > 0) m.rideHoldT = Math.max(0, (m.rideHoldT ?? 0) - dt);
                let threat: WarMan | null = null;
                if (!('sprite' in foe) && foe.hp > 0 && this.statsFor(foe.key, foe.f, foe.hero === true).dmgType === 'melee') threat = foe;
                // 半秒内砍过自己的近战兵比目标更近 ⇒ 躲他（无头实测：目标是远处的近战兵、贴身砍的是另一个人，原先只认目标就不跑）
                const hit = m.hurtBy;
                if (hit && hit !== threat && hit.hp > 0 && hit.f !== m.f && m.hurtAt !== undefined && this.battleSec - m.hurtAt < 0.5
                    && this.statsFor(hit.key, hit.f, hit.hero === true).dmgType === 'melee'
                    && (!threat || (hit.x - m.x) ** 2 + (hit.y - m.y) ** 2 < (threat.x - m.x) ** 2 + (threat.y - m.y) ** 2)) threat = hit;
                if (threat) {
                    const kd = Math.hypot(m.x - threat.x, m.y - threat.y);
                    const mySpd = stats.spd * (this.unitHasFrenzy(m) ? SKILL_FRENZY_MOVE : 1) * (m.hero ? HERO_SPEED_MULT : 1);
                    const thSpd = this.statsFor(threat.key, threat.f, threat.hero === true).spd
                        * (this.unitHasFrenzy(threat) ? SKILL_FRENZY_MOVE : 1) * (threat.hero ? HERO_SPEED_MULT : 1);
                    // 上一帧在跑、实际几乎没挪窝（撞墙、被挤住）⇒ 跑不动，原地站射一阵再试（防「原地跑」）
                    if (m.kiting && m.mvX !== undefined && m.mvY !== undefined
                        && m.mvX * m.mvX + m.mvY * m.mvY < (0.3 * stats.spd * dt) ** 2) m.rideHoldT = RIDE_SHOT_HOLD_SEC;
                    if (thSpd >= mySpd || (m.rideHoldT ?? 0) > 0) m.kiting = false;
                    else if (!m.kiting && kd < kiteR) m.kiting = true;
                    else if (m.kiting && kd > kiteR + RIDE_SHOT_GAP) m.kiting = false;
                    if (m.kiting) {
                        // 背离追兵、偏向本方后方：追兵在正面 ⇒ 正后撤；在侧面 ⇒ 斜着往回撤；在身后 ⇒ 只能背离它跑
                        const rx = (m.x - threat.x) / (kd || 1), ry = (m.y - threat.y) / (kd || 1);
                        let dx = rx, dy = ry;
                        if (rx * -uB.x + ry * -uB.y > -0.2) {
                            dx = rx - uB.x; dy = ry - uB.y;
                            const dl = Math.hypot(dx, dy) || 1;
                            dx /= dl; dy /= dl;
                        }
                        const step = stats.spd * spdK * this.uphillSpeedK(m.x, m.y, dx, dy) * dt;
                        const nx = m.x + dx * step, ny = m.y + dy * step;
                        const [bx, by] = this.fieldBound(nx, ny);
                        const hb = this.spawnBases[m.f];
                        const pastBase = !!hb && ((nx - hb.x) * uB.x + (ny - hb.y) * uB.y < -120);
                        const pastLeash = (m.rideRun ?? 0) + step > RIDE_SHOT_RUN_MAX;   // 本场边跑边射的路程用完
                        let nfd2 = 'sprite' in foe ? this.bldDist2(nx, ny, foe) : (foe.x - nx) ** 2 + (foe.y - ny) ** 2;
                        // 躲的是砍过自己的人、一跑原目标就出了射程 ⇒ 改射追自己的这个人（回马射本来就是射追兵）。
                        if (threat !== foe && nfd2 >= REACH * REACH) {
                            m.foe = threat;
                            foe = threat;
                            nfd2 = (threat.x - nx) ** 2 + (threat.y - ny) ** 2;
                        }
                        if (Math.abs(bx - nx) > 0.5 || Math.abs(by - ny) > 0.5 || pastBase || pastLeash || nfd2 >= REACH * REACH) {
                            m.kiting = false;   // 退无可退（或再退就够不着目标）：原地回身射
                        } else {
                            m.x = bx; m.y = by;
                            m.rideRun = (m.rideRun ?? 0) + step;
                            m.walked = true;    // 朝向 = 实际跑的方向（step 末尾按位移定）
                            m.rideShot = true;  // 渲染层：播跑动帧（马在跑），不播站射帧
                            m.ridePh = (m.ridePh ?? 0) + dt * 8;
                            fd2 = nfd2;
                        }
                    }
                } else m.kiting = false;
            } else m.kiting = false;
            const close = fd2 < 65 * 65 || touchingFoeBld;
            const minR = MIN_RANGE_TYPES[m.key] ?? 0;
            const tooClose = minR > 0 && fd2 < minR * minR;
            // 🔴 [2026-08-17 修·「动作切换时的颤抖」] 够得着的判定必须带迟滞。
            //    没有迟滞时，站在射程/贴身边缘上的兵会每帧翻面：
            //      够得着 → 站桩出手（st=1，播攻击帧）→ 被 separate 推开半步 → 够不着
            //      → 转身追击（st=0，播移动帧）→ 走半步又够着 → ……
            //    每帧在「攻击帧/移动帧」之间来回切 = 主人看到的动作抖。近战最明显：
            //    贴身圈 65px，而推挤力 120px/s 与移动速度同量级，边界上必然反复穿越。
            //    🔴 迟滞**只用来稳住姿势，绝不放宽出手距离**：
            //    直接把 REACH 乘 1.2 会让远程白得 20% 射程（火焰弓 400→480），那是改数值不是修画面。
            //    所以出手判据 inReach 保持严格，另设一条「迟滞带」：
            //    刚被推出攻击距离、但还没退出 1.2 倍的兵，既不追也不打，**站住保持原姿势**，
            //    等真的被拉开了才转身去追。伤害一分不多给（迟滞带里本来就够不着，不结算）。
            const engaged = m.st !== 0;                       // m.st 此刻仍是上一帧的值
            const panicExtraReach = (stats.rng <= 65 && !('sprite' in foe) && this.unitHasPanic(foe)) ? 24 : 0;
            const effReach = REACH + panicExtraReach;
            const inReach = fd2 < effReach * effReach || touchingFoeBld;   // 严格：出手/扣血用这个（贴住宽体城门/建筑碰撞框同样算够着）
            // 🔴 [2026-08-17 再修] 迟滞带宽度取「20% 射程」与「25px」的**较小值**。
            //    原来只按比例算，远程兵会宽得离谱：射程 400 的火焰弓，400~480px 之间
            //    既不放箭也不挪窝 —— 主人反馈「离敌军很近还在待命」就有这一份。
            //    抖动来自贴身互推（每帧一两个像素），25px 足够盖住，不需要更宽。
            const hystBand = REACH + Math.min(REACH * 0.2, 25);
            const inHystBand = !inReach && engaged && fd2 < hystBand ** 2;
            const waitInHystBand = this.waitAtRangeEdge(m, inHystBand, dt);
            // 缠斗 4 秒脱离。
            // 🔴 [2026-08-17 修] 只在**够得着**的时候计时——把「跑过去的路上」也算进这 4 秒，
            //    会让慢速大视野兵种永远打不到人：象兵 LOS 280、贴身 65、速度 40，
            //    从视野边缘跑到跟前要 5.4s（精锐战象 320/6.4s），4 秒一到就丢目标重找，
            //    再锁再跑再丢，一刀都砍不出去。实测这样的兵种共 6 个（全是象 + 桑纳亚）。
            if (inReach) {
                // 🔴 [2026-10-15 主人令「在刚达最大射程时立即停步脱队射击，不再往敌人脸上多冲一段」]
                if (stats.rng > 65) {
                    if (m.march) { m.march = false; m.port = null; }
                    m.tx = m.x;
                    m.ty = m.y;
                }
                // 接触交战音景的**唯一数据源**：这一帧有多少近战兵正够得着活人。
                // 三条排除，都是为了让这声音只代表「两军绞杀」：
                //   · stats.rng > 65 的远程兵不算 —— 它是近战音效，后期只剩对射时就该静下来；
                //   · 攻城武器不算 —— 砸墙有 siege_impact 管；
                //   · 目标是建筑（'sprite' in foe）不算 —— 打墙不是绞杀。
                // 不在列阵期计数（deploying 分支已 continue）。
                // 🔴 [2026-11-08 主人定「应该只有近战算战斗」] 仅近战兵（stats.rng <= 65）与敌军士兵贴身肉搏时才计入近战接触并播放自制战斗音效（land_contact）；射箭/远程与打建筑不算。
                if (!m.siegeW && stats.rng <= 65 && !('sprite' in foe) && foe.hp > 0) this.meleeContactCount++;
                m.fightT = (m.fightT || 0) + dt;
            }
            // 列阵推进期间**够不着就不追**（帝国 DE 的 Stand Ground 行军）：回自己的槽位随队压上。
            // 放在迟滞带之前：迟滞带会让人站住不动，那是接战后的防抖装置，列阵段必须继续走。
            // 够得着的照常落到下面的攻击分支 —— 远程在队形里放箭，不禁火。
            if (m.march && !inReach && !holdCmd) {
                m.st = 0;
                const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy);
                const step = stats.spd * dt;
                if (stats.spd > 0 && d > LANE_TRACK_EPS) {
                    const mv = Math.min(step, d);
                    m.x += (dx / d) * mv;
                    m.y += (dy / d) * mv;
                    const uFwd = this.advanceVec[m.f];
                    const fwdDir = this.dir8(uFwd.x, uFwd.y);
                    // 距离迟滞（进入 <24px、维持 <36px），避免 d 在 24px 附近因队友推挤每帧切换朝向参考系
                    if (d < (m.dir === fwdDir ? 36 : 24)) {
                        this.commitManDir(m, fwdDir, dt);
                    } else {
                        m.walked = true;
                    }
                }
                // 🔴 这里 continue 会跳过循环尾部的渐显与动画推进，必须就地补上
                //    （不补 = 贴地滑行不迈腿 + 新兵一路半透明，见追击分支同款血训）
                if (m.fadeT > 0) m.fadeT -= dt;
                m.ph += dt * 8;
                return;
            }
            // 够不着 → 追击（DE「看见就冲上去」；近战从 LOS 圈走向贴身，远程够射程前走位）
            if (waitInHystBand) {
                // 迟滞带：被推挤挤出攻击距离一点点，站住别动，姿势保持不变（见上面的说明）。
                // 不改 m.st，所以渲染继续用上一帧那套帧，不会在攻击帧/移动帧之间来回跳。
                if (m.fadeT > 0) m.fadeT -= dt;
                m.ph += dt * (m.st ? 8 / 1.5 : (8 / LOOP_WINDOW_IDLE_SEC));
                return;
            }
            // 🔴 [2026-08-23] 双方待命期 / 城门未破的第二波以后守军（isGuard）：够不着**不追**——原地站桩等目标进射程
            if ((holdCmd || isGuard) && !inReach) {
                m.st = 0;
                m.fightT = 0;
                if (m.fadeT > 0) m.fadeT -= dt;
                m.ph += dt * (8 / LOOP_WINDOW_IDLE_SEC);
                return;
            }
            if (!inReach) {
                m.st = 0;
                // 🔴 [2026-11-02 对齐 DE 0x140B72010 + 0x141060090 接触环包抄]
                //    原实现用出生定死的随机方位角 atan2(m.jy, m.jx)，导致左翼来的兵可能瞄准敌人右后方而横穿人群；
                //    现改为按「当前自身相对目标的来向角」取目标外围接触环上的点（并照常走 leashPoint 保持本路拴绳），
                //    当后排兵被前排挡住向侧翼滑开时，来向角随之绕目标自然旋转，一进 REACH 即停步挥砍。
                let rawChase: { x: number; y: number };
                if ('sprite' in foe) {
                    rawChase = { x: foe.x, y: foe.y };
                } else {
                    const afDx = m.x - foe.x, afDy = m.y - foe.y;
                    const afD = Math.hypot(afDx, afDy);
                    const baseAng = afD > 1e-3 ? Math.atan2(afDy, afDx) : Math.atan2(m.jy, m.jx);
                    const fanBias = afD > REACH + 35 ? ((m.zid % 7) - 3) * 0.1 : 0;
                    const ra = baseAng + fanBias;
                    const ringR = Math.min(CHASE_RING, Math.max(this.radiusOf(m.key) + this.radiusOf(foe.key) + 2, REACH * 0.65));
                    rawChase = this.leashPoint(m, { x: foe.x + Math.cos(ra) * ringR, y: foe.y + Math.sin(ra) * ringR }, REACH);
                }
                const chasePt = isGuard
                    ? rawChase
                    : (('sprite' in foe && !foe.bld) ? rawChase : (this.gateExit(m, this.flowRedirect(m, rawChase)) ?? rawChase));
                const fdx = chasePt.x - m.x;
                const fdy = chasePt.y - m.y;
                const fd = Math.hypot(fdx, fdy);
                const invFd = fd > 1e-4 ? 1 / fd : 0;
                // ── 前方被己方兵挡住 → 比较左右两翼拥挤度，往更空的一侧绕过去（DE 0x141056D40 / 0x141060090）──
                const [ux, uy] = this.wadeDir(m, fdx * invFd, fdy * invFd, fd, dt);
                const rm = this.radiusOf(m.key);
                const px = m.x + ux * CELL_S, py = m.y + uy * CELL_S;
                const bcx = (px / CELL_S) | 0, bcy = (py / CELL_S) | 0;
                let blocked = false;
                let costPos = 0, costNeg = 0;
                for (let gx = bcx - 1; gx <= bcx + 1; gx++) {
                    for (let gy = bcy - 1; gy <= bcy + 1; gy++) {
                        const a = this.gs.get(HKEY(gx, gy));
                        if (!a) continue;
                        for (const o of a) {
                            if (o === m || o.f !== m.f || o.hp <= 0) continue;
                            const ro = o.sepR!;
                            const rr = rm + ro;
                            const dx = o.x - m.x, dy = o.y - m.y;
                            const fwd = dx * ux + dy * uy;
                            const lat = dx * (-uy) + dy * ux;
                            if (fwd > -rm * 0.5 && fwd < rr + 42 && Math.abs(lat) < rr + 38) {
                                const w = (o.st !== 0 ? 2.0 : 1.0) * (1 - Math.min(1, Math.abs(lat) / (rr + 38)));
                                if (lat >= 0) costPos += w;
                                else costNeg += w;
                            }
                            const odx = px - o.x, ody = py - o.y;
                            if (odx * odx + ody * ody < rr * rr) {
                                blocked = true;
                                if (lat > 1) costPos += 0.8;
                                else if (lat < -1) costNeg += 0.8;
                            }
                        }
                    }
                }
                const prevAvoid = m.avoidT ?? 0;
                const prevAbs = Math.abs(prevAvoid);
                let side: 1 | -1 = prevAbs > 0 ? (prevAvoid >= 0 ? 1 : -1) : (m.jy >= 0 ? 1 : -1);
                if (blocked) {
                    if (prevAbs <= 0.05) {
                        side = costPos < costNeg - 0.05 ? 1 : costNeg < costPos - 0.05 ? -1 : (m.jy >= 0 ? 1 : -1);
                    }
                    m.avoidT = side * 0.28;
                } else if (prevAbs > 0) {
                    const nextAbs = Math.max(0, prevAbs - dt);
                    m.avoidT = nextAbs > 0 ? side * nextAbs : 0;
                }
                const avoiding = blocked || Math.abs(m.avoidT ?? 0) > 0;
                let mvx = ux, mvy = uy;
                if (avoiding) {
                    // 🔴 **绕行必须保留前进分量**：纯侧滑=全军绕圈不接敌，实测步兵对镜 184s→467s、
                    //    骑兵 159s→260s（war_sim 扫 SLIDE_W=0/0.35/0.6/1）。取 0.4 一档实测与不绕行持平甚至略快。
                    const bx = ux * (1 - SLIDE_W) + (-uy * side) * SLIDE_W;
                    const by = uy * (1 - SLIDE_W) + (ux * side) * SLIDE_W;
                    const bl = Math.hypot(bx, by) || 1;
                    mvx = bx / bl; mvy = by / bl;
                }
                // 🔴 [2026-10-31 主人令「战术模式中，玩家移动速度特别慢，请修复」]
                //    追击同理：玩家用自己的兵模移速（原按所在出兵口兵种移速，被绑到慢兵那一口就整场追不上人）。
                const chaseSpd = stats.spd;
                const step = chaseSpd * spdK * this.uphillSpeedK(m.x, m.y, mvx, mvy) * (avoiding ? SLIDE_RATE : 1) * dt;
                const mv = Math.min(step, fd);   // 限制单步不超过剩余距离 fd，彻底杜绝跨过航点后每帧 180° 往返闪动
                m.x += mvx * mv;
                m.y += mvy * mv;
                // 🔴 [2026-10-18 主人报「士兵在行进过程中，有的时候会频繁改变朝向，出现颤抖的感觉」]
                //    追击朝向对准追击目标方向 (fdx, fdy) 而非瞬态侧滑向量 (mvx, mvy)，并走带确认与冷却锁的 steerManDir。
                // 🔴 [2026-10-21 主人报「攻城塔往北走朝向不对」「士兵也不能朝向不对」] 改按 DE：
                //    朝向 = 实际行进方向（含侧滑绕行），由 step 末尾按平滑位移统一定，不再对准追击目标。
                if (fd > ARRIVE_EPS) {
                    m.walked = true;
                } else {
                    this.steerManDir(m, foe.x - m.x, foe.y - m.y, dt);
                }
                // 🔴 [2026-08-17 修] 这里 continue 会跳过循环尾部的渐显与动画推进，
                //    所以必须就地补上：不补的话，追击中的兵**踏步动画冻结**（贴地滑行），
                //    刚出生就开始追的兵还会**一直半透明**（fadeT 不递减）。
                if (m.fadeT > 0) m.fadeT -= dt;
                m.ph += dt * 8;          // st=0 走路节奏，与尾部同式
                return;
            }
            // 炸药自爆兵（DE 爆破兵/火焰骆驼：冲入敌阵一旦近身引爆，造成毁灭性范围 AoE 伤害并自爆牺牲）
            // 🔴 [2026-10-13 主人报「自爆骆驼不爆炸」] 原判据 `close`（固定 65px）与追击停步用的 `inReach`（= max(射程,65) + **自身半径**）不是同一把尺：
            //    骆驼体型大，追到 inReach（>65px）就停步转入攻击姿态，而 `close` 永远 <65 才成立 ⇒ 停在 65~78px 之间既不追也不炸（与攻城槌够不着墙同一病根，见 REACH 注释）。
            //    改用 inReach：停步的那一刻就引爆。爆破兵体型小、radius 本就 ≤ 贴身圈，行为不变。
            if (SUICIDE_TYPES.has(m.key) && inReach && m.hp > 0) {
                this.explode('FX_PETARD', m.x, m.y);
                // 自爆兵 key 出生时已校验在 WAR_TYPES（原 petard 兜底不会触发；statsFor 内部有 light_infantry 防崩）
                // [性能] 复用本轮已取的 wt，别再查一遍分表（同一循环内同一个兵，结果必然相同）
                const shooter = wt;
                this.splash(m, 75, shooter, 1.0);
                m.hp = 0;
                this.lastKillSec = this.battleSec;
                return;
            }
            m.st = (stats.rng && close && this.bank[m.key]?.realMelee) ? 2 : 1;
            // 交战中同样走带确认与冷却锁的 steerManDir：贴身互推时目标方位每帧摆动，禁止贴图在两个朝向间高频跳变
            // 骑射（边走边射）这一帧马头朝跑的方向（step 末尾按位移定），不扭回去对着目标
            if (!m.rideShot) this.steerManDir(m, foe.x - m.x, foe.y - m.y, dt);
            m.lock = (m.lock ?? 0) - dt;
            // 玩家本人出手更快（见 HERO_ATTACK_RATE）：装填缩短，攻击动画随之加快；【攻】振己威攻速加成
            const heroRate = m.hero ? HERO_ATTACK_RATE : 1;
            const frenzyAtkSpd = this.frenzyAtkSpdMul(m);
            // 🔴 [2026-11-08 主人令「法术兵释放的频率请降低」] 法术兵（非英雄）施法周期 × CASTER_RELOAD_MULT；
            //    只改出手/动画/音效的节奏，不改伤害（伤害是连续 DPS，见本函数下方的 dps 行）。
            const reloadTime = (stats.reload || 2.0) * (CASTER_TYPES.has(m.key) && !m.hero ? CASTER_RELOAD_MULT : 1) / (heroRate * frenzyAtkSpd);
            if (m.lock <= 0) {
                m.lock = reloadTime; m.ph = 0;
                m.shot = false;   // 新一轮：等攻击动画播到放箭相位再射
                m.slashed = false;
                // DE accuracy（准确率）：远程每轮出手 roll 命中，miss 则这一轮不扣伤害。
                // 近战/飞斧/投石（dmgType melee）恒命中；pierce 投射物按 DE accuracy 判定。
                m.accHit = (stats.dmgType === 'melee') || (Math.random() * 100 < accuracyOf(m.key, wt));
                m.hussiteSecondaryHits = (m.key === 'hussite_wagon' || m.key === 'elite_hussite_wagon')
                    ? Array.from({ length: 5 }, () => Math.random() * 100 < 75)
                    : undefined;
                // 攻击动作交替（主人 2026-08-11 拍板）：有冲锋组的兵种（象兵/弓骑）每轮出手翻转，
                // 在「攻击帧/冲锋帧」两套动作间轮播，丰富表现；无冲锋组的兵种不受影响。
                if (this.bank[m.key]?.sets.charge?.[m.f]?.length) m.atkFlip = !m.atkFlip;
                // 火矛手充能喷火（DE：进战先喷 3 发短程火枪弹，30 秒充能）
                if (FIRE_LANCER_TYPES.has(m.key) && (m.chargeCd ?? 0) <= 0 && foe && !('sprite' in foe)) {
                    m.chargeCd = FIRE_LANCER_CHARGE;
                    this.fireLanceVolley(m, foe);
                }
            } else {
                // 攻击动画推进：
                // 动作以自然节奏（~1.2-1.5s）播满 8 相位后收势，长装填兵种（火炮 6.5s、火枪 3.45s 等）在发射后等待装填完毕。
                // 🔴 [2026-08-17 定] 职责划分：**ph 只管计时，"播一遍还是循环"由渲染层决定**。
                //    所以这里不再给 ph 封顶（封顶会让装填期的待命帧定格在第 0 帧不动）：
                //      · 攻击类帧（atk/charge/melee）渲染时 clamp 到末帧 → 播满自然停住；
                //      · 待命/移动帧渲染时取模循环 → ph 继续涨才能动起来。
                //    动作节奏固定 ~1.5s 播完一遍，装填时间另算（长装填兵种播完就回待命站姿）。
                /* 🔴 [2026-08-20 查证定案·别再改这里] 主人问「战场上发呆正常吗」，查到底的结论：
                 *   ① **DE 原版没有装填动作**。直接查 empires2_x2_p1.dat：每个单位只有一段
                 *      attack_graphic、attack_graphic_2 = -1，graphic 字段里根本没有装填这一项。
                 *      装填期 = reload − 攻击动画时长，DE 引擎在这段时间里播的就是 idle 站姿。
                 *      火枪手 HCANR 动画 0.70s / 装填 3.45s（站 2.75s）；投石车 MANGO 1.00s / 6.0s；
                 *      投石机 TREBU 2.20s / 10.0s（站 7.8s）。素材里没有可提取的装填帧，不是我们漏提。
                 *   ② **这个 1.5s 封顶不是「截断慢射动画」，而是在压缩站立时间**：多数远程的 DE 动画
                 *      短于 1.5s（火枪 0.7s、投石车 1.0s），封顶把它们拉长 → 站立时间反而比 DE 原版更短。
                 *      改回 DE 真值时长看着「更还原」，实际是让发呆更多（火枪站立 1.95s → 2.75s）。
                 *   ③ 试过的另一条路 `animDur = reloadTime`（动作铺满装填期、彻底没有站立段）：
                 *      放箭/开火是动画里的固定相位，拉长后开火时刻同比例延后 —— 火枪 0.75s → 1.7s、
                 *      投石机抛石 0.88s → 4.0s，**被放慢四五倍的恰恰是最该干脆的那一下**，比站着更假；
                 *      且帧率掉到 9~15fps，顿挫正落在开火瞬间。已否决。
                 *   → 结论：维持现状。要真做装填动作只能自造素材，违背「用 DE 原素材」的铁律，
                 *     不为 35 个慢射兵种破例。（2026-08-20 主人拍板 A：不改。）
                 */
                const animDur = Math.min(reloadTime, 1.5);
                m.ph += m.ph >= 8 ? dt * (8 / LOOP_WINDOW_IDLE_SEC) : dt * 8 / animDur;
                // 放箭/开火：动画播到该兵种专属发射相位（shootPhase）才射出，和动作对齐。
                // 只有真正在放箭/开火的那一轮才有弹丸：被贴身改白刃（st=2）或处于攻城盲区（minRange）时不射。
                // 🔴 2026-08-16 主人定：抛射物按兵种一一对应 DE 素材（箭/标枪/飞镖/飞斧/火箭/炮弹/弹丸），
                //    连弩（诸葛弩）连发多支（普通 3、精锐 5，AoE2 wiki），风琴炮 5 弹，火箭车 5 支，其余每轮 1 支。
                const shootPhase = SHOOT_PHASE_BY_TYPE[m.key] ?? DEFAULT_SHOOT_PHASE;
                if (!m.shot && m.ph >= shootPhase && stats.rng > 65 && m.st === 1 && !tooClose) {
                    m.shot = true;
                    // 🔴 [2026-08-24] 远程攻城器械（投石车/弩炮/火箭车）发射声与弹丸同相位射出。
                    //    弹丸命中另有 explosion，这里只管「配重砸下 / 弩炮弹射」那一下。
                    if (m.siegeW) audioManager.play('siege_launch');
                    const ax = foe.x - m.x, ay = foe.y - m.y;
                    const ad = Math.hypot(ax, ay) || 1;
                    const proj = PROJ_TYPE[m.key] ?? 'PROJ_ARROW';
                    const isHussiteVolley = m.key === 'hussite_wagon' || m.key === 'elite_hussite_wagon';
                    const volley = isHussiteVolley ? 6 : (PROJ_VOLLEY[m.key] ?? 1);
                    this.ensureProj(proj);
                    if (isHussiteVolley) this.ensureProj('PROJ_GUNPOWDER');
                    const isFirearm = FIREARM_TYPES.has(m.key);
                    // 🔴 [2026-09-16 主人「近战兵没有了也就没有音效了，应该添加 DE 的射箭音效」]
                    //    常规远程兵（弓/弩/标枪/飞斧…）放箭声。攻城器械上面已经播了 siege_launch、
                    //    火器下面 spawnFirearmMuzzle 里播 gun_fire，这里只补剩下那一类 —— 正是
                    //    近战死绝、land_contact 淡出之后唯一还在动的那批兵，原先完全静音。
                    //    限流靠 AudioManager 的 cooldown（arrow_fire 700ms），这里不必自己数人。
                    if (!m.siegeW && !isFirearm) {
                        audioManager.play(
                            CASTER_TYPES.has(m.key)
                                ? 'monk_cast'
                                : proj === 'PROJ_GREEK_FIRE'
                                    ? 'flamethrower_fire'
                                    : 'arrow_fire',
                        );
                    }
                    // 开火点高度：步兵 = 胸口（UNIT_PX*0.45）；塔类攻城器械 = 塔顶弩机（见表头 MUZZLE_LIFT_BY_TYPE）。
                    const muzzleOver = MUZZLE_LIFT_BY_TYPE[m.key];
                    const muzzleLift = muzzleOver !== undefined
                        ? muzzleOver * (WAR_TYPES[m.key]?.sz ?? 1)
                        : UNIT_PX * 0.45;
                    const towerFlight = muzzleOver !== undefined ? {
                        startLift: this.elevationLiftAt(m.x, m.y) + muzzleLift,
                        endLift: this.elevationLiftAt(foe.x, foe.y) + UNIT_PX * 0.45,
                    } : undefined;
                    if (CASTER_TYPES.has(m.key)) {
                        // 法术单位不再发射魔法球，改为一对一轻量混战计（混乱 + 持续掉血）；英雄法师兼带招降标记
                        if (!('sprite' in foe) && !foe.hero && !foe.siegeW && !this.spawns[foe.lane]?.commander) {
                            const isHeroC = this.isHeroCaster(m);
                            const panicSec = isHeroC ? HERO_CASTER_PANIC_SEC : CASTER_PANIC_SEC;
                            foe.playerPanicTimer = Math.max(foe.playerPanicTimer ?? 0, panicSec);
                            this.playerSixPanicMaxTimer = Math.max(this.playerSixPanicMaxTimer, panicSec);
                            foe.casterPanic = true;
                            if (isHeroC) foe.casterConvertF = m.f;
                        }
                    } else for (let v = 0; v < volley; v++) {
                        // DE 胡斯战车每轮 = 1 发专属主弹 + 5 发 p_shot 次级弹。
                        const volleyProj = isHussiteVolley && v > 0 ? 'PROJ_GUNPOWDER' : proj;
                        const exactSpeed = PROJ_SPEED_PX[volleyProj];
                        const baseDur = exactSpeed ? ad / exactSpeed : (PROJ_DUR[volleyProj] ?? ARROW_DUR);
                        // DE accuracy：miss 的这轮箭矢飞偏打空（视觉与伤害一致）；命中则火枪轻微自然散射。
                        const missed = isHussiteVolley && v > 0
                            ? m.hussiteSecondaryHits?.[v - 1] === false
                            : m.accHit === false;
                        const spread = ORGAN_GUN_TYPES.has(m.key)
                            ? Math.atan2((Math.random() * 2 - 1) * ORGAN_GUN_DISPERSION_PX, ad)
                            : missed
                                ? (Math.random() < 0.5 ? -1 : 1) * (0.3 + Math.random() * 0.3)   // miss：明显打空
                                : isFirearm ? (Math.random() - 0.5) * 0.14 : 0;                    // 命中：火枪轻微散射
                        const c = Math.cos(spread), s = Math.sin(spread);
                        const ndx = (ax / ad) * c - (ay / ad) * s;
                        const ndy = (ax / ad) * s + (ay / ad) * c;
                        this.arrows.push({
                            x: m.x,
                            y: towerFlight ? m.y : m.y - muzzleLift,   // 塔类通过 towerFlight 线性平滑插值（基准坐标用地面 m.x, m.y）；步兵维持原值
                            dx: ndx, dy: ndy, len: ad,
                            t: 0, dur: exactSpeed ? baseDur : baseDur + Math.random() * 0.05, f: m.f,
                            proj: volleyProj,
                            delay: v * PROJ_VOLLEY_DELAY,      // 连发：第 v 支延迟 v×80ms 射出
                            ...(towerFlight ? { towerFlight } : {}),
                        });
                    }
                    // 火器炮口焰/枪口焰：发射瞬间喷出 DE 炮口焰特效（音效在 spawnFirearmMuzzle 内）
                    if (isFirearm) this.spawnFirearmMuzzle(m, ax, ay);
                    // 其他没有攻击动画的非火器车辆用素色尘烟提示开火；高丽战车按 DE 原样只发射弩矢。
                    // 🔴 [2026-09-17 主人定] 先秦战车改配精锐连弩的武器 → 一并排除尘烟：连弩开火没有尘烟，
                    //    留着就不叫「和精锐连弩相同」了。它仍在 NO_ATTACK_ANIM 里（DE 素材的攻击图=待命图，
                    //    那是素材事实、不能动），开火提示改由连弩的 5 连发弩矢承担，与高丽战车同理。
                    else if (!CASTER_TYPES.has(m.key) && this.bank[m.key]?.noAttackAnim && m.key !== 'war_wagon' && m.key !== 'elite_war_wagon' && m.key !== 'war_chariot_ranged') {
                        this.muzzleFlash(m, ax, ay, SHOT_DUST_COLORS);
                    }
                    // 其余远程（弓/弩/投石）：箭矢开火音效已关闭（主人 2026-08-19），保留射击动作
                }
            }
            m.atkSt = m.st;
            // 总加成：把战略层强弱（将领/精锐/武将技/文化/运气）带进每一刀
            // 伤害 = DE 公式 dmgVs(攻+加成−防) / reload（装填时间），再乘 sideBonus（八环）与围殴。
            // 相克由 DE 加成伤害 + 近/远防自然涌现（步克骑/弓克步/骑克弓），无全局系数。
            const shooter = wt;   // [性能] 同上，复用本轮已取的分表结果
            const target = this.statsFor(foe.key, foe.f, !('sprite' in foe) && foe.hero === true);
            // ── 迎面拒马：骑兵正面撞长枪/方阵列，冲不进来（见 PIKE_BRACE_* 长注释）──
            let braceTaken = 1;
            if (PIKE_BRACE_ENABLED && !('sprite' in foe)
                && isCavalryType(shooter) && isPikeBraceType(target)) {
                const braced = foe.march === true || foe.st !== 0;   // 阵列中 / 已站定交手（非追击途中）
                if (braced && inFrontArc(foe.dir, m.x - foe.x, m.y - foe.y, PIKE_BRACE_FRONT_DEG)) {
                    braceTaken = PIKE_BRACE_TAKEN;
                }
            }
            // ── 侧击/背击：绕到侧后砍这一刀更重（见 FLANK_* 长注释）──
            //    只认「受害者是兵（建筑无朝向）」+「这一击是近战」两条；范围伤害（aoe → splash）
            //    不走本路径，也不该吃朝向加成——溅射没有「从哪个方向砍进去」可言。
            let flankMul = 1;
            if (FLANK_ENABLED && !('sprite' in foe) && shooter.dmgType === 'melee') {
                flankMul = flankMulOf(foe.dir, m.x - foe.x, m.y - foe.y);
            }
            // DE 当前风琴炮的5/6枚弹丸均使用主弹伤害；逐弹受护甲，因此等价于单弹伤害乘弹数。
            const projectileDamageCount = ORGAN_GUN_TYPES.has(m.key) ? (PROJ_VOLLEY[m.key] ?? 1) : 1;
            // 🔴 [2026-09-18 主人定·攻城武器无法近身攻击]
            //    处于最小射程盲区（tooClose）内时严禁开火，主伤害严格为 0！
            const primaryDamage = (!tooClose && m.accHit !== false) ? dmgVs(shooter, target) * projectileDamageCount * (m.hero ? HERO_DAMAGE_MULT : 1) : 0;
            const secondaryHitCount = (!tooClose && (m.key === 'hussite_wagon' || m.key === 'elite_hussite_wagon'))
                ? (m.hussiteSecondaryHits?.filter(Boolean).length ?? 0)
                : 0;
            const secondaryDamage = secondaryHitCount * dmgVs(HUSSITE_SECONDARY_SHOT, target);
            // 🔴 [2026-10-15 DE 高地机制] 高打低 +25%（×1.25），低打高 -25%（×0.75）
            const elevDmgMul = dElev >= 0.4 ? 1.25 : (dElev <= -0.4 ? 0.75 : 1.0);
            // 【攻】振己威：伤害 × 攻速（连续伤害模型里攻速也折进 DPS）
            const frenzyDmgMul = this.frenzyDmgMul(m) * this.frenzyAtkSpdMul(m);
            const dps = (primaryDamage + secondaryDamage) * heroRate * elevDmgMul * frenzyDmgMul / shooter.reload;
            if ('sprite' in foe) {
                // 🔴 [2026-09-18 主人定·增加所有攻城武器只对建筑破坏力]
                //    目标为建筑时（城墙/城门），无论是否 wt.aoe，主目标均实打实扣血！
                if (!isRangedWeapon(shooter)) foe.atkNext++;   // 远程不计围攻人数（见 isRangedWeapon）
                if (dps > 0) {
                    if (foe.hitAt === undefined) foe.hitAt = this.battleSec;
                    foe.hp -= dps * this.sideBonus[m.f] * gangMulBy(shooter, foe) * this.attritionMul() * dt;
                    // 城门/城墙同样设置基础被摧毁保底时间，防多台攻城槌重叠秒破（见 applyWallGateFloor）
                    this.applyWallGateFloor(foe);
                    // 🔴 [2026-08-23 修·城墙崩塌照 DE] damage stage：城墙被持续打时按 hp/maxHp
                    //   渐进切换破损档（完整 → D25 → D50 → D75，越损越矮），不是破墙瞬间才变残垣。
                    //   城门无 destrAssets（走 destruction 动画）、木栅栏无 destrAssets（直接消失）→ 跳过。
                    // 🔴 [2026-08-23 主人定] 墙 hp 归零也算损 100% → 切 D75（破损到顶），与 40 秒坍塌残垣视觉一致。
                    if (foe.destrAssets && foe.hp > 0 && !foe.sprite.collapse) {
                        const ratio = Math.max(0, foe.hp) / foe.maxHp;
                        let stage = -1;
                        if (ratio <= 0.25) stage = 2;       // D75：损 75%
                        else if (ratio <= 0.5) stage = 1;   // D50：损 50%
                        else if (ratio <= 0.75) stage = 0;  // D25：损 25%
                        if (stage >= 0) {
                            const asset = 'BUILDINGANIM:' + foe.destrAssets[stage];
                            if (foe.sprite.asset !== asset) {
                                foe.sprite.asset = asset;
                                foe.sprite.frame = 0;
                            }
                        }
                    }
                    if (foe.bld) this.onDefBuildingHit(foe);
                    // 墙/木栅栏/篱笆达到破口血量阈值（75%/50%/25%/0% 四档交错；城门恒为 0%）→ 触发 collapseOneWall 定格破损形态并解除阻挡
                    if ((foe.key === 'STONE_WALL' || foe.key === 'FORTIFIED_WALL' || foe.key === 'WOOD_WALL' || foe.key === 'STONE_GATE') && foe.hp <= foe.maxHp * this.wallBreachRatio(foe) && !foe.sprite.obstructionDisabled && !foe.sprite.collapse && !foe.sprite.destroyed) {
                        this.collapseOneWall(foe);
                    }
                }
                // 若同时为 aoe 单位且未在盲区内，对周围士兵照常执行溅射
                if (!tooClose && wt.aoe) this.splash(m, REACH, shooter, dt, heroRate);
            } else if (!tooClose && wt.aoe) {
                this.splash(m, REACH, shooter, dt, heroRate);
            } else {
                if (!isRangedWeapon(shooter)) foe.atkNext++;   // 远程不计围攻人数（见 isRangedWeapon）
                // DE accuracy：miss 的这一轮不打伤害（箭照飞、打空）
                if (dps > 0) {
                    if (!('sprite' in foe)) {
                        foe.hurtBy = m;
                        foe.hurtAt = this.battleSec;
                    }
                    const shieldMul = !('sprite' in foe) ? this.shieldTakenMul(foe) : 1.0;
                    const panicMul = 'sprite' in foe ? 1 : this.panicTakenMul(foe);
                    foe.hp -= dps * this.sideBonus[m.f] * gangMulBy(shooter, foe) * this.attritionMul() * braceTaken * flankMul * shieldMul * panicMul * dt
                        * (!('sprite' in foe) && foe.hero ? HERO_DAMAGE_TAKEN : 1)   // 玩家等效「防」，见 HERO_DAMAGE_TAKEN
                        * ('sprite' in foe ? 1 : this.passWallTaken(foe));
                    if (foe.hp <= 0 && !('sprite' in foe)) {
                        const convertF = (foe.casterConvertF !== undefined && foe.casterConvertF !== foe.f && (foe.playerPanicTimer ?? 0) > 0)
                            ? foe.casterConvertF
                            : (this.isHeroCaster(m) ? m.f : undefined);
                        if (convertF !== undefined && !foe.hero && !foe.siegeW && !this.spawns[foe.lane]?.commander) {
                            this.convertSoldierByCaster(foe, convertF);
                        } else {
                            this.onManKilled(foe, m);   // [2026-09-05 玩家] 玩家落马重整 / 玩家记功，其余留尸
                        }
                    }
                }
            }
            // ── 近战出手：生成刀光剑影（微弯斩击刀痕 / 突刺枪芒）与碰撞金属火花 ──
            const keyStr = m.key.toLowerCase();
            // 冲车/象/战车：重械无刀光，命中播 siege_impact
            const isHeavyNonBlade = keyStr.includes('elephant') || keyStr.includes('ram') || keyStr.includes('wagon');
            // 🔴 [2026-11-19 主人定] 全部攻城塔（含赫勒波利斯）近战砸墙，白刃战特效（刀光+火花）
            const isMeleeSiegeTower = keyStr.includes('siege_tower') || keyStr === 'helepolis';
            const isSiegeMachine = m.siegeW || minR > 0;
            const inMeleeReach = stats.rng <= 65 || m.st === 2 || close;
            const isMeleeAttacking = isMeleeSiegeTower
                ? inMeleeReach
                : (!isHeavyNonBlade && !isSiegeMachine && inMeleeReach);
            // 🔴 [2026-08-24 主人：「战斗开始前 30 秒是攻城武器攻击，但是没有音效」]
            //    凿墙那 30~40 秒此前**完全静音**，只有画面在动。撞击声必须挂在**命中相位**上：
            //    冲车/攻城锤/装甲象被 isHeavyNonBlade 排除在刀光之外（重械不该有刀光），
            //    于是它们没有任何「这一下砸中了」的标记 —— 这里补一个，与刀光同相（ph>=3），
            //    复用 m.slashed 当「本轮已出手」（isMeleeAttacking 为假时它永不置位，不会打架）。
            //    ⚠️ 绝不能写在 `if (m.lock <= 0)` 块外每帧调用：那样攻城武器**走向城墙的路上**
            //    就一直响，真正砸中的那一下反而没对齐（第一版就是这么错的）。
            if (m.siegeW && isHeavyNonBlade && !m.slashed && m.ph >= 3) {
                m.slashed = true;
                audioManager.play('siege_impact');
            } else if (!m.siegeW && keyStr.includes('elephant') && (stats.rng <= 65 || m.st === 2 || close) && !m.slashed && m.ph >= 3) {
                m.slashed = true;
                audioManager.play('elephant_attack');
            }
            if (isMeleeAttacking && !m.slashed && m.ph >= 3) {
                m.slashed = true;
                // 🔴 [2026-11-08 主人令「这几个的声音更重，可以用来近战士兵打击城墙城门，建筑等音效」]
                // 🔴 [2026-11-08 主人令「士兵打建筑的音效改为只用来打城门才响」]
                //    只有目标是**城门**（STONE_GATE / FORTIFIED_GATE）才播 sword_clank；
                //    砍城墙、箭塔、城内建筑一律静音。与刀光同相（ph>=3）触发，每轮出手一声；
                //    攻城器械不在本分支（走上面的 siege_impact）。
                // 🔴 [2026-11-30 主人「把这5个也混到他们中，音量也低一点」] 砍城门的声音池＝剑击 5 个 ＋ 攻城碎裂 siege_destroyed 5 个，
                //    各一半随机；碎裂声压到原音量的 0.45（0.52×0.45≈0.23，与剑击 0.25 相当）。两键共用一道 450ms 限流，混了也不会更密。
                const isGateTarget = 'sprite' in foe && (foe.key === 'STONE_GATE' || foe.key === 'FORTIFIED_GATE');
                const nowMs = performance.now();
                if (isGateTarget && nowMs - this.gateHitSfxAt >= 450) {
                    this.gateHitSfxAt = nowMs;
                    if (Math.random() < 0.5) audioManager.play('sword_clank');
                    else audioManager.play('siege_destroyed', { volumeScale: 0.45 });
                }
                const attackAngle = Math.atan2(foe.y - m.y, foe.x - m.x);
                const contactX = m.x * 0.45 + foe.x * 0.55;
                // 🔴 [2026-10-13 主人令「修」·刀光错位] 接触点的垂直基准必须与士兵/箭矢同一口径：
                //    士兵画在 `m.y - elevationLiftAt(m.x,m.y)`（见 render 的 it.y），箭矢也是
                //    `y = groundY - elevationLiftAt(x, groundY) - arc`；而这里原来只减固定身高 UNIT_PX*0.35、
                //    **没有地形抬升** ⇒ 坡地/高台/城墙上士兵被抬起来、刀光与火花却留在原始 y 上，
                //    看着像砍进脚下的土里。取攻守双方中较高的那个抬升，保证斜坡上也贴着人。
                const contactLift = Math.max(
                    this.elevationLiftAt(m.x, m.y),
                    this.elevationLiftAt(foe.x, foe.y),
                );
                const contactY = (m.y * 0.45 + foe.y * 0.55) - contactLift - UNIT_PX * 0.35;
                const isThrust = keyStr.includes('spear') || keyStr.includes('pike') ||
                    keyStr.includes('lancer') || keyStr.includes('kamayuk') ||
                    keyStr.includes('kuang') || keyStr.includes('hoplite');
                const kind: 'slash' | 'thrust' = isThrust ? 'thrust' : 'slash';
                const slashColors = m.hero
                    ? ['#FFD24C', '#FF8C2B', '#FFF5C0']
                    : ['#FFFFFF', '#FFF8D6', '#FFE58F', '#F0F8FF'];
                const color = slashColors[(Math.random() * slashColors.length) | 0];
                const baseRadius = kind === 'thrust' ? 18 : 22;
                this.slashes.push({
                    x: contactX,
                    y: contactY,
                    angle: attackAngle,
                    kind,
                    t: 0,
                    // [2026-08-20 主人定] 稍微加大刀光弧度与停留时间，增强近战打击感
                    dur: m.hero ? 0.24 : (kind === 'thrust' ? 0.16 : 0.20),
                    radius: m.hero ? baseRadius * 1.45 : baseRadius,
                    color,
                    flip: Math.random() < 0.5,
                });

                // 出手伴随 4~7 颗金属飞溅火花（范围与尺寸适度放大）
                const sparkCount = 4 + ((Math.random() * 4) | 0);
                const sparkColors = ['#FFF9E6', '#FFE066', '#FFB830', '#FFFFFF'];
                for (let i = 0; i < sparkCount; i++) {
                    const spd = 22 + Math.random() * 32;
                    const baseAng = attackAngle + Math.PI * 0.5 * (Math.random() > 0.5 ? 1 : -1);
                    const ang = baseAng + (Math.random() - 0.5) * 0.9;
                    this.sparks.push({
                        x: contactX + (Math.random() - 0.5) * 4,
                        y: contactY + (Math.random() - 0.5) * 4,
                        vx: Math.cos(ang) * spd,
                        vy: Math.sin(ang) * spd - 10,
                        t: 0,
                        dur: 0.16 + Math.random() * 0.12,
                        color: sparkColors[(Math.random() * sparkColors.length) | 0],
                        size: 1.1 + Math.random() * 0.6,
                    });
                }
            }
        } else {
            if ((m.lock ?? 0) > 0) {
                m.lock -= dt;
                m.st = (m.atkSt || 1) as 0 | 1 | 2;
                // 🔴 [2026-08-17 修] 目标消失后收势：攻击动画**播完就停在末帧**，
                //    不再从头无限循环（这就是「像得了羊癫疯」的直接来源）。
                //    停住这件事由渲染层的 clamp 负责，这里照常推进 ph（见上「职责划分」），
                //    ph 继续涨，装填完那一刻若还没敌人就正好接上待命帧循环。
                m.ph += m.ph >= 8 ? dt * (8 / LOOP_WINDOW_IDLE_SEC) : dt * 8 / 1.5;
                if (m.fadeT > 0) m.fadeT -= dt;
                return;
            }
            // 没敌人在打 → 朝目标（最近的敌兵/敌军重心/原位警戒位）走。
            m.st = 0;
            m.fightT = 0;
            const dx = m.tx - m.x, dy = m.ty - m.y;
            const d = Math.hypot(dx, dy);
            // 🔴 到达判定：目标只剩几像素时**停下**，不要照全速冲过去。
            //    没有这一条，目标剩 2px 也走 4px → 冲过头 → 下一帧回头 → 原地来回抖，
            //    朝向又每帧按移动方向重算，就在 8 个方向之间乱跳 = 主人看到的「闪动、颤抖」。
            //    ⚠️ 这一条只管**固定目标**（巡逻航点 / 敌军重心 / 追击点）。
            //    跟着**活动锚点**走的归队队员不能套它 —— 锚点在动，8px 死区会把跟随切成
            //    两帧一循环的碎步（+4px/-0.25px…），就是主人 2026-10-03 报的「士兵不停颤抖」，
            //    见 LANE_TRACK_EPS 头注与 scratch/_probe_tremble_trace.mjs 的逐帧轨迹。
            const slot = isGuard ? null : this.laneSlotTarget(m, laneLeaders);
            // 🔴 [2026-10-27 主人令「玩家走士兵同一套逻辑」] 原 heroTrackMoving（10-25 玩家跟本方重心时的连续跟随口径）已删：
            //    玩家不再单独跟重心走，归队时走 laneSlotTarget 的 slot，与士兵同走 trackSlot。
            const trackSlot = !!slot || m.march || isGuard;
            // 🔴 [2026-10-31 主人令「战术模式中，玩家移动速度特别慢，请修复」]
            //    玩家本人的移速一律按**他自己这一身兵模的移速 × HERO_SPEED_MULT** 算。原来有两处把他按
            //    「所在出兵口的兵种移速」算（他自选的兵模不在军团编制里时会被绑到中军那一口，整场都跟着
            //    那一口的重步/象兵 24~38 走），列阵推进时还把身上的倍率除回去 ⇒ 玩家恒定和全场最慢的兵一个速度。
            //    归队照旧走 trackSlot 的 min(step, d)：槽位本身随队推进，所以跑快了只是尽快补到位，不会脱队乱跑。
            const normalSpd = stats.spd;
            // 脱战整队推进：普通队员不得超过本队最慢兵种；地形、坡度等原有修正照常保留。
            const formationSpd = laneStandby ? laneFormationSpeeds.get(m.lane) : undefined;
            const walkSpd = m.hero ? normalSpd : (formationSpd ?? normalSpd);
            const step = (m.march ? normalSpd : walkSpd * spdK * this.uphillSpeedK(m.x, m.y, dx, dy)) * dt;
            const arriveAt = trackSlot ? LANE_TRACK_EPS : Math.max(ARRIVE_EPS, step);
            if (stats.spd > 0 && d > arriveAt) {
                const mv = trackSlot ? Math.min(step, d) : step;   // 跟随锚点/列阵推进/原位警戒归位：连续跟随，不迈整步
                // 跟槽位走的队员随领队，不各自绕；领队与自由行走的兵走涉水绕行
                const [wx, wy] = trackSlot ? [dx / d, dy / d] : this.wadeDir(m, dx / d, dy / d, d, dt);
                m.x += wx * mv;
                m.y += wy * mv;
                // 连续跟随与领队行进统一走带确认与冷却锁的转向控制；
                // 归队队员已靠近自身槽位（进入 <24px、维持 <36px）仅作微调时，朝向直接对齐领队朝向，绝不因几像素偏差侧转或回头。
                const leader = slot ? laneLeaders.get(m.lane) : undefined;
                if (slot && leader && d < (m.dir === leader.dir ? 36 : 24)) {
                    this.commitManDir(m, leader.dir, dt);
                } else {
                    m.walked = true;
                }
            } else if (isGuard) {
                const uFwd = this.advanceVec[m.f];
                this.commitManDir(m, this.dir8(uFwd.x, uFwd.y), dt, undefined, undefined, true);
            } else if (slot) {
                // 归队入列后朝向与领队保持一致
                const leader = laneLeaders.get(m.lane);
                if (leader) this.commitManDir(m, leader.dir, dt, undefined, undefined, true);
            }
        }
        if (m.fadeT > 0) m.fadeT -= dt;
        // 🔴 [2026-08-17 修] 只有走路（st=0）在循环尾部推进 ph。攻击（st=1/2）的 ph 已在
        //    攻击分支（animDur 速度，见上「攻击动画推进」）或收势分支（foe 消失 lock>0）推进过——
        //    这里再推一次 = 双重推进，攻击动画快近一倍，箭射出的相位和拉弓动作脱节（「远程动作和箭不同步」根因）。
        // 🔴 [2026-10-15 主人问「是只有他这样，还是所有的待命动作都快」]
        //    此前处于待命站姿（卡位待命、列阵待敌 holdLanes、受控待命 holdCmd、分队待命 laneStandby）的士兵仍按走路速度 dt*8（1.0 秒播满一轮）推进 ph，
        //    而非定义的 LOOP_WINDOW_IDLE_SEC(1.6 秒)，导致全场待命动作偏快 60%！此处区分站立待命与行走，待命统一按 8 / LOOP_WINDOW_IDLE_SEC 推进。
        if (m.st === 0) {
            const isIdlePose = !m.march && (
                m.idlePose === true
                || holdCmd
                || isGuard
                || (m.lane >= 0 && this.holdLanes.has(m.lane))
                || (laneStandby && (m.tx - m.x) ** 2 + (m.ty - m.y) ** 2 <= ARRIVE_EPS * ARRIVE_EPS)
            );
            m.ph += dt * (isIdlePose ? (8 / LOOP_WINDOW_IDLE_SEC) : 8);
        }
    }

    /**
     * 🔴 [2026-10-13 主人令「动物逻辑和DE不一样，请核对清楚」＋「尽量真实，游戏合理」]
     * 战术动物 AI —— 五类各按 DE 的行为走（数值全部来自上方 ANIMAL_DE 表，DE 本体实测）：
     *  · prey     胆小猎物：单位进 DE 视野（鹿 2 格＝80px）就逃；脱险后**走回窝**（DE：不被追就回出生点，不是就地停）。
     *  · danger   危险猎物（野猪/犀牛/貘/战象/麋）：不逃（DE 仅被攻击才反击；本模式没有猎杀，故只闲逛）。
     *  · predator 猛兽（狼/熊/狮/虎/豹/鳄/蛇/科莫多）：单位进 DE 视野（狼 12 格＝480px）就扑上去，
     *             贴身每 DE 装填 2 秒咬一口（DE 攻击力，吃近防）；咬的同时被身边士兵捅 —— 扑进阵里活不过两口，与 DE 一致。
     *  · livestock 家畜：不惊；人贴进 DE 视野（3 格＝120px）只是慢慢让开、离家不超 2.5 格，人走回窝。
     *  · bird     飞鸟：DE 原生 1.32 格/秒飞行（fly 振翅 ⇄ hover 滑翔交替），空中持续移动不停滞。
     * 没人时所有地面动物都在窝边慢慢走动吃草（DE 的 idle/walk ＋ 同类松散牵引）。
     */
    private updateTacticalAnimals(dt: number): void {
        if (!this.tacticalAnimals.length) return;
        this.tacticalAnimals = stepTacticalAnimals(
            this.tacticalAnimals,
            this.men,
            this.worldCX,
            this.worldCY,
            dt,
            (dx, dy) => this.dir8(dx, dy),
            (an, want) => this.setAnimalAction(an, want),
            (x, y) => {
                const gl = this.groundLayerGL;
                if (!gl) return true;
                const W = this.worldCX * 2, H = this.worldCY * 2;
                return gl.isWaterAt(x, y, W, H) && !gl.isMoatAt(x, y, W, H);
            },
            (x, y) => {
                const gl = this.groundLayerGL;
                if (!gl) return false;
                const W = this.worldCX * 2, H = this.worldCY * 2;
                return gl.isWaterAt(x, y, W, H) || gl.isMoatAt(x, y, W, H);
            },
        );
        for (let i = 0; i < this.tacticalAnimals.length; i++) {
            const an = this.tacticalAnimals[i];
            if (an.kind !== 'bird') {
                an.sprite.lift = this.elevationLiftAt(an.x, an.y);
            }
        }
    }

    /** 设动物动作：素材没有的动作自动回退（run→walk→idle），绝不请求不存在的帧（否则整只不画） */
    private setAnimalAction(an: TacticalAnimal, want: AnimalAction): void {
        const de = animalDeOf(an.species);
        let act = want;
        if (!de.acts.includes(act)) act = de.acts.includes('walk') ? 'walk' : de.acts[0];
        an.action = act;
        const isTrade = an.species.startsWith('TRADE:');
        const asset = isTrade
            ? `${an.species}/${act === 'idle' ? 'idle' : 'move'}_${an.dir}`
            : `ANIMAL:${an.species}/${act}_${an.dir}`;
        if (an.sprite.asset !== asset) an.sprite.asset = asset;
        this.ensureNatureAsset(asset);
    }

    private clearGround(): void {
        if (this.ground && this.groundCtx) {
            this.groundCtx.clearRect(0, 0, this.ground.width, this.ground.height);
        }
        this.groundHasContent = false;
    }

    /** 兵阵亡去向：累加器裁定留尸体（死亡动画→烙地面）还是溃逃（反向移动渐隐）——主人 2026-08-16 */
    private pushCorpse(m: WarMan): void {
        // 死人打点：唯一的死亡入口，卡死检测（NO_KILL_SEC）就靠它。留尸/溃逃两条路都要记。
        // 各方阵亡人口（败战计、攻城器械也算：士气只看自己死了多少）
        this.deadPop[m.f] += Math.max(1, m.pop || 1);
        this.lastKillSec = this.battleSec;
        // 🔴 自爆单位（火焰骆驼/爆破兵）被击杀：满载火油炸药当场殉爆，绝不留四蹄站立的假尸体，永不逃跑
        if (SUICIDE_TYPES.has(m.key)) {
            this.explode('FX_PETARD', m.x, m.y);
            return;
        }
        const mk = m.key.toLowerCase();
        const isSiegeTower = mk.includes('siege_tower') || mk.includes('helepolis');
        const isSiegeMachine = m.siegeW || mk.includes('ram') || mk.includes('mangonel') || mk.includes('trebuchet') || mk.includes('scorpion') || mk.includes('onager') || mk.includes('cannon') || mk.includes('ballista') || isSiegeTower;
        if (mk.includes('elephant')) {
            audioManager.play('elephant_die');
        } else if (isSiegeMachine || mk.includes('wagon') || mk.includes('chariot')) {
            audioManager.play('siege_destroyed');
        }
        // 🔴 [DE 口径] 攻城器械（尤其攻城塔/赫勒波利斯）坍塌崩解：
        //    DE 原版建筑与高塔摧毁时，在原位瞬间爆发大团木构爆裂与冲天碎石烟尘（FX_TREBUCHET_SMOKE / FX_WALL_DUST）。
        //    🔴 [2026-10-30] 攻城塔倒塌过程由死亡帧自己播（SIEGETOWER / ANTIQUITY_SIEGE_TOWER 的 death_* 已按
        //    DE u_sie_siege_tower_deathA 重提，60 帧：塔身开裂→倒下→残骸堆）；烟尘只 0.45 秒，不挡倒塌。
        if (isSiegeTower) {
            this.spawnFx('FX_TREBUCHET_SMOKE', m.x, m.y - 48, 0);
            this.spawnFx('FX_WALL_DUST', m.x, m.y, 0);
        } else if (isSiegeMachine) {
            this.spawnFx('FX_WALL_DUST', m.x, m.y, 0);
        }
        // 🔴 [2026-09-15 主人定] 攻城武器阵亡不能逃跑，只能留下尸体（残骸），永不进 fleers 通道。
        if (m.siegeW || isSiegeMachine) {
            this.corpses.push({ x: m.x, y: m.y, f: m.f, key: m.key, dir: Math.floor(Math.random() * 8), t: 0 });
            return;
        }
        // 🔴 [2026-10-27 主人令「败战计改为全为尸体」] 被「败」计折损的兵一律留尸体，不走留尸累加器（取代 10-21「溃逃不留尸」）
        const forceCorpse = (m as WarMan & { forceCorpse?: boolean }).forceCorpse === true;
        if (forceCorpse || this.takeCorpseSlot(m)) {
            if (!mk.includes('elephant') && !mk.includes('wagon') && !mk.includes('chariot') && Math.random() < 0.35) {
                audioManager.play(this.statsFor(m.key, m.f).cls === 'cav' ? 'death_horse' : 'death_infantry');
            }
            // 尸体朝向随机：每具倒向不同方向，避免全部同朝向呆板（主人 2026-08-21 定）
            this.corpses.push({ x: m.x, y: m.y, f: m.f, key: m.key, dir: Math.floor(Math.random() * 8), t: 0 });
            return;
        }
        const uBack = { x: -this.advanceVec[m.f].x, y: -this.advanceVec[m.f].y };
        const uSide = this.sideVec[m.f];
        const jitter = (Math.random() - 0.5) * 0.4;
        const spd = FLEE_SPD * (0.9 + Math.random() * 0.2);
        const vx = (uBack.x + uSide.x * jitter) * spd;
        const vy = (uBack.y + uSide.y * jitter) * spd;
        this.fleers.push({
            x: m.x, y: m.y, f: m.f, key: m.key,
            dir: this.dir8(vx, vy),
            ph: Math.random() * 8, t: 0,
            vx, vy,
        });
    }

    /**
     * 这具尸体留不留？[2026-11-11 主人定：前期大多留尸、后期大多溃逃，按各方自己的损失比例] 取代 08-22 的固定 40%。
     * 用**累加器**而不是随机丢弃：每具加本方当时的留尸概率，攒够 1 才留一具 —— 均匀取样，
     * 随机丢弃会让尸体分布斑驳。
     */
    private takeCorpseSlot(m: WarMan): boolean {
        // 🔴 [2026-11-11 主人定] 留尸概率只看这一方自己的损失比例（见 corpseKeepChance），
        //    再按「逃跑传染」压低：附近刚有同袍溃逃，这个兵也更容易跑。
        const f = m.f as 0 | 1;
        let keep = corpseKeepChance(this.deadPop[f] / Math.max(1, this.initPool[f]));
        let near = 0;
        const r2 = FLEE_CONTAGION_R * FLEE_CONTAGION_R;
        for (const fl of this.fleers) {
            if (fl.f !== f || fl.t > FLEE_CONTAGION_SEC) continue;
            const dx = fl.x - m.x, dy = fl.y - m.y;
            if (dx * dx + dy * dy <= r2) near++;
        }
        keep = Math.max(0.25, keep - Math.min(FLEE_CONTAGION_MAX, near * FLEE_CONTAGION_STEP));
        // 累加器取样（不随机丢弃）：攒够 1 留一具，尸体分布均匀不斑驳
        this.corpseAcc[f] += keep;
        if (this.corpseAcc[f] < 1) return false;
        this.corpseAcc[f] -= 1;
        return true;
    }

    /** 某一方三排的兵种（9 个出兵口的兵种去重；不含主将队、玩家精锐口） */
    private sixRowKeys(side: 0 | 1): string[] {
        const keys: string[] = [];
        for (const sp of this.spawns) {
            if (sp.f !== side || sp.playerElite || sp.commander || !sp.key) continue;
            if (!keys.includes(sp.key)) keys.push(sp.key);
        }
        return keys;
    }

    /**
     * 🔴 [2026-11-03 主人令「敌战计请改为增兵是速度快的优先吧，把近战优先取消。」「移速相同，优先近战」]
     * 选兵顺序：
     *   ① 先排除象兵（护甲类 5 / 名称或键含象）；
     *   ② 先取移速（spd）最快的兵种；
     *   ③ 若最高移速有多个兵种并列，优先近战，再从中随机取一个。
     */
    private fastestSixRowKey(side: 0 | 1): string | undefined {
        const keys = this.sixRowKeys(side);
        if (keys.length === 0) return undefined;
        const isElephant = (k: string): boolean => {
            const st = this.statsFor(k, side);
            return k.toLowerCase().includes('elephant')
                || st.name.includes('象')
                || (st.armorTags?.includes(5) ?? false);
        };
        const isMelee = (k: string): boolean => {
            const st = this.statsFor(k, side);
            return st.rng <= 65 && st.cls !== 'ranged';
        };

        const nonElephant = keys.filter((k) => !isElephant(k));
        const pool = nonElephant.length > 0 ? nonElephant : keys;

        let bestSpd = -Infinity;
        let top: string[] = [];
        for (const k of pool) {
            const spd = this.statsFor(k, side).spd;
            if (spd > bestSpd) { bestSpd = spd; top = [k]; }
            else if (spd === bestSpd) top.push(k);
        }
        const meleeTop = top.filter((k) => isMelee(k));
        const finalPool = meleeTop.length > 0 ? meleeTop : top;
        return finalPool[Math.floor(Math.random() * finalPool.length)];
    }

    /**
     * 🔴 [2026-10-30 主人令「并战计夺兵 / 败战计减兵：随机一个三排兵种，伤害集中，不够再用第二兵种凑数」]
     * 选兵顺序：对方三排兵种随机排序，一个兵种取完才轮到下一个；三排以外的兵种（策反来的、伏兵等）排在三排之后。
     * 同一兵种内锚定同一分队、离锚点近的先（集中，不全场散抽）；锚点：玩家按官职放计取离玩家本队最近的，武将放计随机。
     * 主将队一律排在最后（10-27 主人令「主将队有毅力」）。
     */
    private orderSixVictimsByRowType(list: WarMan[], side: 0 | 1, ref: { x: number; y: number } | null): WarMan[] {
        const shuffle = <T,>(a: T[]): T[] => {
            for (let i = a.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
            }
            return a;
        };
        const byKey = new Map<string, WarMan[]>();
        const commanderTail: WarMan[] = [];
        for (const m of list) {
            if (this.spawns[m.lane]?.commander) { commanderTail.push(m); continue; }
            let g = byKey.get(m.key);
            if (!g) { g = []; byKey.set(m.key, g); }
            g.push(m);
        }
        const rowKeys = shuffle(this.sixRowKeys(side).filter((k) => byKey.has(k)));
        const otherKeys = shuffle([...byKey.keys()].filter((k) => !rowKeys.includes(k)));
        const out: WarMan[] = [];
        for (const k of [...rowKeys, ...otherKeys]) {
            const group = byKey.get(k)!;
            const anchor = ref
                ? group.reduce((best, m) =>
                    ((m.x - ref.x) ** 2 + (m.y - ref.y) ** 2 < (best.x - ref.x) ** 2 + (best.y - ref.y) ** 2 ? m : best), group[0])
                : group[Math.floor(Math.random() * group.length)];
            const anchorLane = anchor.lane;
            const ax = anchor.x, ay = anchor.y;
            group.sort((a, b) => {
                const la = a.lane === anchorLane ? 0 : 1;
                const lb = b.lane === anchorLane ? 0 : 1;
                if (la !== lb) return la - lb;
                return ((a.x - ax) ** 2 + (a.y - ay) ** 2) - ((b.x - ax) ** 2 + (b.y - ay) ** 2);
            });
            out.push(...group);
        }
        if (commanderTail.length > 0) {
            const cx = ref?.x ?? commanderTail[0].x, cy = ref?.y ?? commanderTail[0].y;
            commanderTail.sort((a, b) => ((a.x - cx) ** 2 + (a.y - cy) ** 2) - ((b.x - cx) ** 2 + (b.y - cy) ** 2));
            out.push(...commanderTail);
        }
        return out;
    }

    /** 【败】折损队列：到点的兵当场阵亡、一律留尸；期间已战死或被【并】策反换边的跳过 */
    private stepSkillKills(dt: number): void {
        if (this.skillKillQueue.length === 0) return;
        const rest: typeof this.skillKillQueue = [];
        for (const k of this.skillKillQueue) {
            k.t -= dt;
            if (k.t > 0) { rest.push(k); continue; }
            const v = k.m;
            if (v.hp <= 0 || v.f !== k.f) continue;
            v.hp = 0;
            (v as WarMan & { forceCorpse?: boolean }).forceCorpse = true;   // 一律留尸体（见 pushCorpse）
            // 计策折损不是任何单位砍死的，不计单位功（见 2026-10-22 查六计时修）
            this.onManKilled(v, null);
        }
        this.skillKillQueue = rest;
    }

    /** 地形未记录上下游，按整条河的水域主轴确定统一的画面流向。 */
    private getRiverCorpseFlow(ground: Scene13GroundLayerGL): { x: number; y: number } {
        const cached = this.riverCorpseFlow.get(ground);
        if (cached) return cached;
        const { width, height } = ground.data;
        let count = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
        for (let row = 0; row < height; row++) {
            for (let col = 0; col < width; col++) {
                if (ground.smoothWater[row * width + col] < 0.6) continue;
                const x = col * TAC_TILE_W, y = row * TAC_TILE_H;
                count++;
                sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
            }
        }
        const angle = Math.atan2(2 * (count * sxy - sx * sy), count * (sxx - syy) - sx * sx + sy * sy) / 2;
        const x = Math.cos(angle), y = Math.sin(angle);
        const sign = Math.abs(y) > Math.abs(x) && y < 0 ? -1 : 1;
        const flow = { x: x * sign, y: y * sign };
        this.riverCorpseFlow.set(ground, flow);
        return flow;
    }

    /**
     * 尸体推进：死亡动画播完后，部分河中尸体先漂行，再烙进地面。
     * 🔴 [2026-10-27 主人报「释放败战计，就是减兵，会卡一下」] 【败】同一帧折损几百人且全部留尸 ⇒ 3 秒后几百具同帧播完、
     *    同帧 bakeCorpse（每具一次带 filter 的 drawImage）⇒ 一帧卡住。每帧最多烙 CORPSE_BAKE_PER_FRAME 具，
     *    其余照旧按死亡末帧逐帧画着（Scene13Render 里 fr ≥ DEATH_ANIM 冻结末帧），下几帧再烙，画面不变。
     */
    private stepCorpses(dt: number): void {
        let baked = 0;
        let drifting = 0;
        const gl = this.groundLayerGL;
        const river = gl && !gl.isIce && this.environmentPlan?.waterKind === 'river' ? gl : null;
        const w = this.worldCX * 2, h = this.worldCY * 2;
        const hasCurrent = (x: number, y: number): boolean => {
            if (!river) return false;
            const cell = river.screenToCell(x, y, w, h);
            return !!cell && river.getWaterDensityAt(cell.gx, cell.gy) >= 0.6
                && river.isWaterAt(x, y, w, h) && !river.isMoatAt(x, y, w, h) && !river.isBridgeAt(x, y, w, h);
        };
        for (const c of this.corpses) {
            const previousAge = c.t;
            c.t += dt;
            if (c.keep === true || c.t < DEATH_ANIM) continue;

            if (c.drift === undefined) {
                c.drift = false;
                if (river && hasCurrent(c.x, c.y) && ++this.riverCorpseCount % RIVER_CORPSE_DRIFT_INTERVAL === 0
                    && drifting < RIVER_CORPSE_DRIFT_LIMIT) {
                    const driftIndex = this.riverCorpseCount / RIVER_CORPSE_DRIFT_INTERVAL - 1;
                    const duration = RIVER_CORPSE_DRIFT_MIN_SEC + driftIndex % (RIVER_CORPSE_DRIFT_MAX_SEC - RIVER_CORPSE_DRIFT_MIN_SEC + 1);
                    const stopAge = DEATH_ANIM + duration;
                    // 局部方向贴合河弯，但始终取与全河流向一致的一端。
                    const flow = this.getRiverCorpseFlow(river);
                    let bestLength = 1;
                    let bestAlignment = 0;
                    for (const axis of RIVER_CORPSE_AXES) {
                        const dot = axis.x * flow.x + axis.y * flow.y;
                        const alignment = Math.abs(dot);
                        if (alignment < 0.5) continue;
                        const sign = Math.sign(dot);
                        const x = axis.x * sign, y = axis.y * sign;
                        if (!hasCurrent(c.x + x * 24, c.y + y * 24)) continue;
                        let length = 0;
                        for (const probeSide of [-1, 1]) {
                            for (let distance = 24; distance <= 720; distance += 48) {
                                if (!hasCurrent(c.x + probeSide * x * distance, c.y + probeSide * y * distance)) break;
                                length++;
                            }
                        }
                        if (length > bestLength || (length === bestLength && alignment > bestAlignment)) {
                            bestLength = length;
                            bestAlignment = alignment;
                            c.drift = { x, y, stopAge };
                        }
                    }
                }
            }

            if (c.drift) {
                const { stopAge } = c.drift;
                const distance = Math.max(0, Math.min(c.t, stopAge) - Math.max(previousAge, DEATH_ANIM)) * RIVER_CORPSE_DRIFT_SPEED;
                const x = c.x + c.drift.x * distance, y = c.y + c.drift.y * distance;
                if (hasCurrent(x, y)) {
                    c.x = x;
                    c.y = y;
                    if (c.t < stopAge) {
                        drifting++;
                        continue;
                    }
                }
                c.drift = false;
            }

            if (baked < CORPSE_BAKE_PER_FRAME) {
                if (this.bakeCorpse(c)) { c.keep = true; baked++; }   // 烙成功才标记；DE meta 未就绪返回 false，下帧重试
            }
        }
        if (baked > 0) this.corpses = this.corpses.filter(c => c.keep !== true);
    }

    private static readonly corpseBakeStampCache = new WeakMap<
        CanvasImageSource,
        [HTMLCanvasElement | undefined, HTMLCanvasElement | undefined]
    >();

    /** 把一具尸体的死亡末帧永久烙进地面图（留不留已由 takeCorpseSlot 裁定） */
    private bakeCorpse(c: WarCorpse): boolean {
        this.lastBakeCorpseAt = performance.now();
        const g = this.groundCtx;
        if (!g) return false;
        const b = this.bank[c.key];
        if (!b) return false;
        const img = b.sets.die?.[c.f]?.[c.dir];
        if (!img) return false;
        const wt = WAR_TYPES[c.key];
        const dieN = b.frames.die ?? 8;
        const drawY = c.y - this.elevationLiftAt(c.x, c.y);
        const dm = b.dyn?.die?.[c.dir];
        // 🔴 DE 素材 meta 未就绪：延迟烙尸，等 dyn 到位再画，绝不走 S10DB 正方形 fallback 切出错位碎片
        if (!dm && b.isDE) return false;

        const inWater = this.isWaterAt(c.x, c.y);
        const srcW = dm ? dm.fw : b.fh;
        const srcH = dm ? dm.fh : b.fh;
        if (srcW <= 0 || srcH <= 0) return false;

        let pair = Scene13WarLayer.corpseBakeStampCache.get(img);
        if (!pair) {
            pair = [undefined, undefined];
            Scene13WarLayer.corpseBakeStampCache.set(img, pair);
        }
        const slotIdx = inWater ? 1 : 0;
        let stamp = pair[slotIdx];
        if (!stamp) {
            stamp = document.createElement('canvas');
            stamp.width = srcW;
            stamp.height = srcH;
            const sctx = stamp.getContext('2d')!;
            sctx.filter = inWater
                ? 'sepia(35%) hue-rotate(165deg) saturate(160%) brightness(62%) contrast(90%)'
                : 'brightness(80%) contrast(95%)';
            sctx.drawImage(img, (dieN - 1) * srcW, 0, srcW, srcH, 0, 0, srcW, srcH);
            pair[slotIdx] = stamp;
        }

        const gx = c.x - (this.worldCX - TAC_MAP_HALF_W);
        const gy = drawY - (this.worldCY - TAC_MAP_HALF_H);
        let dx: number, dy: number, dw: number, dh: number;
        if (dm) {
            // 🔴 AoE2 DE 动态帧框（2026-08-15 修复「尸体一个都留不下」）：
            //   这里与渲染循环同一套 hotspot 对齐 + 动态帧框。
            // 🔴 [2026-10-11 检查回滚] 尸体尺寸必须与兵模同一把尺子（UNIT_PX * sz / 64）。
            const s = UNIT_PX * (wt?.sz ?? 1) / 64;
            dx = gx - dm.hx * s;
            dy = gy - dm.hy * s;
            dw = dm.fw * s;
            dh = dm.fh * s;
        } else {
            // S10DB 正方形帧（原逻辑不变）
            const px = UNIT_PX * (wt?.sz ?? 1) * (b.fh / 64);
            dx = gx - px / 2;
            dy = gy - px * 0.9;
            dw = px;
            dh = px;
        }

        if (inWater) {
            // 🔴 [2026-10-15 主人令「尸体能做成在水下吗」] 水域尸体沉入水下：
            //   ① 先用 destination-out 擦除同位置旧尸体的重叠不透明度，防止密集叠死把水面叠成 100% 不透明；
            //   ② 再以水下蓝青滤镜 + 0.38 半透明烙入，让蓝色水体透出，视觉上呈沉入水底效果。
            g.save();
            g.globalCompositeOperation = 'destination-out';
            g.globalAlpha = 1.0;
            g.drawImage(stamp, 0, 0, srcW, srcH, dx, dy, dw, dh);
            g.globalCompositeOperation = 'source-over';
            g.globalAlpha = 0.38;
            g.drawImage(stamp, 0, 0, srcW, srcH, dx, dy, dw, dh);
            g.restore();
        } else {
            // [环境融入] 仅做轻微压暗。去除 sepia（战场底色因地貌多变），保持 100% 不透明
            g.drawImage(stamp, 0, 0, srcW, srcH, dx, dy, dw, dh);
        }
        this.groundHasContent = true;
        return true;
    }

    /** 每帧推进（GameAppLoop 场景激活分支调用；dt = 真实秒） */
    public tick(dt: number): void {
        // 残局待命：战斗已结束、场景还没退（5 秒切换延迟）——继续跑，只是不打仗
        if (!this.active && this.lingering) {
            this.lingerStep(dt);
            render.call(this);
            return;
        }
        if (!this.active) return;
        // 🔴 [2026-08-17 修·根治「加载什么都会卡一下」] 这道等素材的闸**只在开战前**有效。
        //    开战后再有任何素材没就绪，都不许冻结整场：`return` 掉的是 step + render，
        //    也就是全场静止一下 —— 主人反复报的「刚一交战卡一下」「打到一半卡一下」都是它。
        //    开战后缺图不影响推演：抛射物渲染本来就是「img 未就绪跳过不画」，顶多少画几支箭。
        //    （这一版还顺手把抛射物挪到开场预载了，正常已经不会走到这条；留着是防下一次有人再加懒加载。）
        if (this.pending > 0 && !this.assetsReadyOnce) {
            // 先显示已经就绪的战场，素材等待不再迫使浏览器反复合成底下的战略地图。
            // 此处只绘制，部队部署与战斗计时仍等必需素材全部就绪才开始。
            if (this.useGroundGL) render.call(this);
            // 🔴 [2026-08-11 实锤] 素材 pending 卡死 = 演出冻结 + 引擎冻结（scene13Frozen）
            //    → 跟随军团永远不动、战斗面板数字不动（主人截图实锤）。
            //    素材若 30 秒内没加载完（404/跨域/异常），强制判负退出，绝不永冻：
            //    按当前兵力比判（池+场上），守方（f=1）吃 0.85 城防/主场折扣。
            if (this.pendingStartedAt === 0) this.pendingStartedAt = performance.now();
            if (performance.now() - this.pendingStartedAt > 30000) {
                console.warn(`🏁 [Scene13War] 素材 30s 未就绪（pending=${this.pending}），强制判负防死锁`);
                this.diagPush('assetTimeout', { pending: this.pending });
                this.forceResultByRatio(0.85);
            }
            return;
        }
        // 🔴 [2026-08-17 修·「打到一半突然卡一下就退场」] 计时器必须在素材就绪时归零。
        //    原来只在 start() 里置 0，于是它记的是**开战时刻**而不是「本次卡住的时刻」：
        //      t=0 首批素材加载 → pendingStartedAt=t0；t≈2.4s 全部就绪（pending=0）但计时器不清；
        //      战斗打到 30s 后，任何一次**中途懒加载**（ensureProj 首次放某种抛射物 / ensureType 新兵种）
        //      把 pending 抬回 1 → 上面那段立刻算出「已卡 30 秒」→ 当场强制判负退场。
        //    实测证据 scratch/scene13_probe_log.jsonl（2026-08-17T07:57Z 那条，主人当场报「卡顿退出」）：
        //      assetsReady 在 2.42s，assetTimeout 在 30.2s 且 pending 只有 1，
        //      双方场上还各有 291/288 精灵、池里还有 1050/1203 —— 图其实是秒回的，纯属计时器记错了起点。
        //    归零后：30 秒只用来兜「这一次真的卡住不动」，正常懒加载几毫秒就过去，不再误杀。
        this.pendingStartedAt = 0;
        // 首批素材齐了 → 从此这场仗不再为任何素材停下（见上面那道闸）
        if (this.pending <= 0) this.assetsReadyOnce = true;
        if (this.assetsReadyOnce && this.deferredAssetLoads.length) {
            // 🔴 [2026-11-26 性能优化] 分帧放行延后动作组（死亡/近战/冲锋/待机），避免单帧同时启动数百个加载与染色闭包产生尖峰
            const batch = this.deferredAssetLoads.splice(0, 24);
            for (const load of batch) load();
        }
        if (!this.diagAssetsReady) {   // 素材就绪的那一刻打点（诊断用，见 diagPush）
            this.diagAssetsReady = true;
            this.diagPush('assetsReady');
        }
        // [性能探针 2026-08-18] step/render 分开计时，落盘时随诊断一起发（DEV 才采）
        const t0 = import.meta.env.DEV ? performance.now() : 0;
        if (import.meta.env.DEV) this.perfPhaseT = t0;
        // 倍速重复使用正常步长，避免单步位移过大导致穿过目标。画面每帧仍只绘制一次。
        // 🔴 2026-12-03 主人录屏要 60 帧：多算的几步只在 STEP_BUDGET_MS 内做，超时就留到下一帧（实测 737 人一步约 8ms，大仗只到 2～3 倍）
        const budgetEnd = performance.now() + Scene13WarLayer.STEP_BUDGET_MS;
        let ran = 0;
        while (ran < this.battleSpeed && this.active && !this.over && (ran === 0 || performance.now() < budgetEnd)) {
            this.step(dt);
            ran++;
        }
        this.effSpeed = Math.max(1, ran);
        if (import.meta.env.DEV) {
            const t1 = performance.now();
            this.phaseMark('tail');
            render.call(this);
            const t2 = performance.now();
            const stepMs = t1 - t0, renderMs = t2 - t1;
            const gapMs = this.lastTickWall ? t0 - this.lastTickWall : 0;
            this.lastTickWall = t0;
            const cw = this.castWatch;
            if (cw) {
                cw.frames++;
                cw.maxGap = Math.max(cw.maxGap, gapMs);
                cw.maxStep = Math.max(cw.maxStep, stepMs);
                cw.maxRender = Math.max(cw.maxRender, renderMs);
                if (gapMs > 50) cw.slow50++;
                if (t2 >= cw.until) {
                    this.castWatch = null;
                    const { until: _u, ...rest } = cw;
                    const base = this.castWatchBase;
                    const per = (now: number, was: number | undefined) => +((now - (was ?? 0)) / Math.max(1, cw.frames)).toFixed(2);
                    const ph = base ? Object.fromEntries(Object.entries(this.perfPhase).map(([k, v]) => [k, per(v, base.ph[k])])) : {};
                    (rest as Record<string, unknown>).loaf = this.castLoafSummary();
                    this.diagPush('skillCast', { ...rest, maxGap: +cw.maxGap.toFixed(1), maxStep: +cw.maxStep.toFixed(1), maxRender: +cw.maxRender.toFixed(1), menEnd: this.men.length, ph });
                }
            }
            this.perfStep.push(stepMs);
            this.perfRender.push(renderMs);
            this.perfFrames++;
            if (this.perfStep.length > 1800) { this.perfStep.shift(); this.perfRender.shift(); }
            // [诊断 2026-08-29] 尖峰帧快照：>20ms 记下战场状态与最近重绘/坍塌/烙地时刻，定位「无水也卡」。
            if (stepMs > 20 || renderMs > 20) {
                this.spikeLog.push({
                    t: +this.battleSec.toFixed(2),
                    stepMs: +stepMs.toFixed(1), renderMs: +renderMs.toFixed(1),
                    men: this.men.length, corpses: this.corpses.length,
                    arrows: this.arrows.length, slashes: this.slashes.length,
                    wallGates: this.wallGates.length,
                    decorSprites: this.decorSprites.length,
                    sinceCollapse: this.lastCollapseAt ? Math.round(t2 - this.lastCollapseAt) : -1,
                    sinceBake: this.lastBakeCorpseAt ? Math.round(t2 - this.lastBakeCorpseAt) : -1,
                    heapMB: +(((performance as any).memory?.usedJSHeapSize ?? 0) / 1048576).toFixed(1),
                });
                if (this.spikeLog.length > 30) this.spikeLog.shift();
            }
        } else {
            render.call(this);
        }
    }

    /**
     * 画旗面（不含旗杆——杆在士兵层**之下**另画，见 render 里的旗杆趟）。
     *
     * 🔴 分层与大地图完全一致（GlobalUnitRenderer 的注释原话）：
     *    `drawPole` = Behind Soldiers，`drawFlag` = On Top of Soldiers。
     *    我一开始把杆和旗面一起画在了兵之上，杆就压在人身上了（主人 2026-08-12 实锤）。
     * 🔴 白色光晕已按主人要求去掉（2026-08-12），只画一趟，不要再加回描边/阴影。
     * 🔴 飘向固定 row 5，与大地图统一 —— 别再改成跟行军方向联动（试过，主人否决）。
     *
     * 🔴 **旗面文字必须保留**（2026-08-12 主人指出，我一度关掉是错的）：
     *    势力固定色两两中位距离只有 8.0，**势力色相近是常态**（葡萄牙 vs 杜罗两边都是蓝的），
     *    光靠颜色区分不了敌我。而且旗上的字**不需要被读懂、只需要作为图案能区分**，
     *    所以小尺寸也成立 —— 这个门槛比「读清楚」低得多。
     *
     * @param tick 已含本面旗的相位偏移，别再在里面加（见 WarMan.fo）
     */
    drawOneFlag(ctx: CanvasRenderingContext2D, x: number, y: number, f: 0 | 1, tick: number): void {
        const faction = this.displayFaction(f);
        LegionFlagDrawer.drawFlag(ctx, { x, y }, 5, FLAG_SCALE, tick, faction, -999, FLAG_POLE_RATIO, FLAG_POLE_LIFT);
    }

    // ── 绘制：只画精灵 + 尸体（出兵口 UI 不渲染）──
    /** 采样统计：返回 {n, avg, p50, p95, max}，全部保留两位 */
    private perfStat(a: number[]): Record<string, number> | null {
        if (!a.length) return null;
        const s = [...a].sort((x, y) => x - y);
        const sum = a.reduce((p, c) => p + c, 0);
        const q = (f: number) => +s[Math.min(s.length - 1, Math.floor(s.length * f))].toFixed(2);
        return { n: a.length, avg: +(sum / a.length).toFixed(2), p50: q(0.5), p95: q(0.95), max: +s[s.length - 1].toFixed(2) };
    }

}
