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
 *   - Scene13Skills.ts           ：六计——集计槽、AI 选计、放计结算、伏兵援兵，六计数值也在里面
 *   - Scene13PlayerUnits.ts      ：玩家（乱入者）与维序者的入场、走位、重生、并队
 *   - Scene13CityFight.ts        ：城墙城门倒塌、箭塔与城内建筑射击
 *   - Scene13Corpses.ts          ：尸体倒地、随河漂走、慢慢淡没
 *   - Scene13UnitAssets.ts       ：兵模、抛射物、特效素材加载
 *   - Scene13NatureAssets.ts     ：树木、建筑、动物、车船素材加载
 *   - Scene13DecorDraw.ts        ：地物绘制（Scene13Render.ts 调用）
 *   - Scene13SiegeFlow.ts        ：攻城战流场（绕缺口进城、走城门出城）
 *   - Scene13Obstruction.ts      ：障碍碰撞与碰撞索引
 */

import { getCultureTier, getFactionCompositionSlots, getFactionLegionComposition, getRegionLegionComposition, getCultureLegionName, inferFormationModeFromSlots, resolveGeneralLegionName, resolveCityLegionName, resolveCityLegionComposition, type FormationMode } from '../types/CultureFormations';
import { arrangeLegionRows, rowClassOf } from '../types/LegionRowOrder';
import { placeFieldFormation as placeFieldFormationUnits, type FieldFormationUnit } from './scene13/Scene13FieldFormation';
import { Scene13GroundLayerGL, TAC_MAP_HALF_W, TAC_MAP_HALF_H, TAC_TILE_W, TAC_TILE_H } from './scene13/Scene13GroundLayerGL';
import { planSpawns } from '../systems/battlefield/spawnPlan.mjs';
import { strategicCityHtmlNative, type StrategicCityHtml } from './scene13/Scene13StrategicCity';
import { outsideFaces } from './scene13/Scene13SiegeApproach';
import { passGateOf, gateShape, GATE_HALF, type GateClearing, type GateShape, type PassGate } from '../systems/passGate';
import { type TroopBlock, clearOf, fieldWings, gateSites, siegeSites, FORMATION_HALF_W, FORMATION_HALF_H } from './scene13/Scene13CampSite';
import { FACTION_COMPOSITIONS } from '../data/FactionCompositions';
import { expandCompositionSlots } from '../types/LegionComposition';
import { FactionTintSystem } from '../systems/tinting/FactionTintSystem';
import { tintMaskPixels } from '../systems/tinting/MaskTintPixels';
import { CityAssetManager } from '../assets/CityAssetManager';
import { contrastColorFor, paintId } from '../data/AwayColors';
import { HISTORICAL_FACTION_COLORS } from '../data/HistoricalFactionColors';
import { LegionFlagDrawer } from '../map/legion/LegionFlagDrawer';
import { snowGroundAtBattleStart, queryWeatherAt, syncTacticalWeatherAt, type TacticalWeatherContext } from '../map/WeatherLayer';
import { type RegionType } from '../systems/RegionSystem';
import { resolveCastleAsset } from '../config/deCastleAssets';
import { CITIES_V2 } from '../data/cities_v2';
import { getStockadeFenceKeyByStyle } from '../systems/cityWallShared';
import { timberAvailabilityAt } from '../world/environment/forestModel';
import { REGION_TO_DE_STYLE, resolveCityDeBuildingStyle } from '../systems/cityDeStyle';
import type { BattleType } from '../combat/CombatSystem';
import type { CityType } from '../types/core';
import { resolveEnvironmentClimate, freezeWaterOnSnow, SNOW_GROUND_RE, type Scene13ClimatePlan, type Scene13ClimateInput } from './scene13/Scene13EnvironmentGenerator';
import { fillFlags, passFlags, raiseStandards } from './scene13/Scene13SquadFlag';
import { nextCommander } from '../legion/CorpsLineup';
import { BATCH_FULL, planGeneralWaves, poolPop, sharePool, waveCountOf } from './scene13/Scene13Relay';
import type { LineupGeneral } from '../legion/MeleeCorps';
import { stepVolley } from './scene13/Scene13Volley';
import { backPrey, flankFree, flankSpot, hunting, mustAnswer, stepCavalryFlank, type FlankPlan, leadSquad } from './scene13/Scene13CavalryFlank';
import { type CloseOrder, closeSpot, holdFoot, stepCloseOrder } from './scene13/Scene13CloseOrder';
import { fieldReport } from './scene13/Scene13FieldReport';
import { freshSquads, joinSquadNear, squadOf, stepSquads } from './scene13/Scene13Squads';
import { newRegroupState, regroupSpot, stepRegroup, type Regroup, type RegroupState } from './scene13/Scene13Regroup';
import { resolveTimeOfDay, isNightBattle, Scene13TimeOfDayGrader } from './scene13/Scene13TimeOfDay';
import { selectLegionTechs, applyTechsToStats, normalizeTechCulture66 } from '../systems/MilitaryTechState';
import type { MilitaryTech, TechCulture } from '../data/MilitaryTechs';
import { getGeneralCulture } from '../data/GeneralCulture';
import { getFactionCultureAt } from '../data/FactionCulture';
import { popCostOf } from '../data/UnitPopCost';
import { GameConfig } from '../config/GameConfig';
import { getSiegeWeaponsForCulture } from '../data/SiegeWeaponsByCulture';
import { getGameMode } from '../data/generalOnStage';
import { audioManager, type SoundKey } from '../audio/AudioManager';
import { speechAnnouncer } from '../audio/SpeechAnnouncer';
import type { TournamentLive } from '../quickbattle/TournamentCommentary';
import type { MeleeLive } from '../player/MeleeCommentary';
import { WAR_TYPES, type WarType } from '../data/WarTypes';
import type { Scene13PlayerSetup } from '../player/PlayerHero';
import { withPlayerPeakStats } from '../player/PlayerGrowth';
import { withCommander } from '../data/generalHeroUnits';
import { currentChronicleEvent } from '../data/chronicle/ChronicleDirector';
import { isGeneralOnStage } from '../data/generalOnStage';
import { isBattlefieldCharacter } from '../data/BattlefieldCharacters';
import { getGeneralProfile } from '../data/GeneralSkills';
import { getFactionGeneral, getFactionIdOfGeneral, getGeneralOwnFactionId, getGeneralRecordByGeneralId } from '../data/FactionGenerals';
import { isBlankRebelFaction } from '../data/RebelFaction';
import { getFactionEliteConfig, getCityEliteConfig, getGeneralEliteConfig } from '../data/ExpeditionLegions';
import { type TacticalSixSet } from '../data/TacticalSkillCatalog';

import {
    PASS_VALLEY_DIRS_8,
    type PassValleyDir,
    isNinja,
    shapeMan,
    type WarBuilding, type ArrowTower, type CityBuildingEntry, type WarSpawn, type WarMan, type ViewerTroop, type ViewerTroopSource, type WarArrow,
    type ProjAsset, type WarFallenFlag, type SceneCloud, type NatureAsset, type DecorSprite,
    type AnimalAction, type TacticalAnimal, type WarSlash, type WarSpark, type WarGunSmoke, type WarFx, type FxAsset,
    type WarCorpse, type WarFleer, type WarBank, type Scene13WarInit, type PassMountainConfig,
} from './scene13/Scene13Types';
import type { Scene13SkillVfx, Scene13SkillVisualState } from './scene13/Scene13SkillVfx';
export type { TechBrief, Scene13WarInit, PassMountainConfig } from './scene13/Scene13Types';

import {
    getCachedViennaMapData,
} from './scene13/Scene13SpriteCache';

import {
    RANGED_TYPES, WALL_GATE_STATS, deBuildingStats, SIGHT_MAP, 
    SIDE_LANES, REGION_BUILDING_STYLE,
    FACTION_BUILDING_STYLE,
    marchFilesOf, marchFilesForSide, MARCH_FILES_DEFAULT, MARCH_SP, MARCH_SP_DEPTH_MAX, ROW_DEPTH, ROW_PITCH, COL_SPACING, marchSpacingOf, marchDepthSpacingOf,
    UNIT_RADIUS, LOOP_WINDOW_IDLE_SEC, spacingClassOf,
} from './scene13/Scene13UnitTables';

import {
    ARROW_DUR, SHOOT_PHASE_BY_TYPE, DEFAULT_SHOOT_PHASE, MUZZLE_LIFT_BY_TYPE,
    PROJ_TYPE,
    SHOT_DUST_COLORS, CASTER_TYPES,
    GREEK_FIRE_COLORS, FIREARM_TYPES, PROJ_VOLLEY, ORGAN_GUN_TYPES,
    ORGAN_GUN_DISPERSION_PX, PROJ_VOLLEY_DELAY, PROJ_DUR, PROJ_SPEED_PX,
    SUICIDE_TYPES, SUICIDE_BLD_MULT, MIN_RANGE_TYPES, FIRE_LANCER_TYPES, FIRE_LANCER_VOLLEY,
    FIRE_LANCER_CHARGE, WALL_PASS_TYPES, FX_SCALE, FX_DUR, FIREARM_MUZZLE,
} from './scene13/Scene13ProjectilesAndFx';

import {
    COLLAPSE_ANIM_DUR, HERO_ATTACK_RATE, HERO_HP_MULT, HERO_DAMAGE_TAKEN, HERO_SPEED_MULT, HERO_DAMAGE_MULT, dmgVs,
    HUSSITE_SECONDARY_SHOT, UNIT_PX, DE_RULER_K, DE_TILE_PX, ANSWER_SHOT_R, AIM_JITTER, CHASE_RING, STALL_GUARD_ENFORCE,
    MELEE_QUIET_SEC, RANGED_STORM_WINDOW, RANGED_STORM_SHOTS, RANGED_STORM_EVERY, NO_KILL_SEC, HARD_STOP_SEC, BATTLE_LIMIT_SEC, TOURNAMENT_LIMIT_SEC, TOURNAMENT_WAVE_FORCE_SEC, WAVE_FORCE_SEC, TOURNAMENT_SIEGE_CONVERT_R, SIEGE_CONVERT_MEN,
    FLOW_SUB, PASS_INSIDE_DAMAGE_TAKEN, REMNANT_FRAC,
    DEF_WALL_GAP, CLOUD_BASE_URL, CLOUD_FILES, CLOUD_COUNT_MIN,
    CLOUD_COUNT_MAX, CLOUD_SCALE_MAX, CLOUD_SCALE_MIN, CLOUD_SPD_MIN, CLOUD_SPD_MAX,
    CLOUD_ALPHA_MIN, CLOUD_ALPHA_MAX, BUILDING_BASE_URL,
    SIDE_CAP, TRIGGER, SIEGE_FIELD_GAP, SIEGE_FRONT_HALF, SPRITE_TROOPS, WAVE_TROOPS, TOURNAMENT_SIX, TOURNAMENT_BLAST_GAP_SEC, VIEWER_TROOPS, VIEWER_FIELD_CAP, FLEE_DUR, FLAG_EVERY,
    FLAG_SCALE, FLAG_FALL, FLAG_POLE_RATIO, FLAG_POLE_LIFT, BATCH_COOLDOWN, FADE_IN,
    DEPLOY_SECS, DEPLOY_FADE, ARRIVE_EPS, MARCH_REL, LANE_REGROUP_SEC, LANE_TRACK_EPS, LANE_RESTART_EPS, LANE_BEHIND_FREE, LANE_BEHIND_PEN,
    LANE_REGROUP_MAX_DIST,
    LANE_W, MARCH_R, SPREAD_CAP, SEP_DIST, SEP_PAD_CAVALRY, SEP_PAD_FOOT, SEP_PAD_LARGE, SEP_LARGE_RADIUS,
    SEP_SMOOTH, SEP_SPD, SEP_FIGHT, LEASH_LAT, CELL_S, STUCK_IDLE_SEC, NET_STUCK_WINDOW,
    SLIDE_RATE, SLIDE_W, RANGED_ARC_OFFS, RANGED_ARC_LOOK, RANGED_ARC_REST, WADE_PROBE, WADE_MIN_DIST, WADE_OFFSETS, KEEP_TARGET_HP,
    WATER_FOE_WET_DMG, WATER_SELF_WET_DMG, WINTER_WATER_BLEED, WINTER_WATER_FLOOR, RIDE_SHOT_GAP, RIDE_SHOT_RUN_MAX, RIDE_SHOT_REST_SPD, RIDE_SHOT_HOLD_SEC,
    ATTRITION_START_SEC, ATTRITION_RAMP_SEC, ATTRITION_CAP, HKEY, CELL_M, CELL_R,
    SCENE13_SKILL_FILL_SEC,
    gangMulBy, isRangedWeapon, CAVALRY_CHARGE_MOVE, canCharge, isHorseArcher, DE_BLAST_TILES, PIKE_BRACE_ENABLED, PIKE_BRACE_FRONT_DEG, PIKE_BRACE_TAKEN,
    isPikeBraceType, isCavalryType, attackArcDeg, inFrontArc,
    FLANK_ENABLED, flankMulOf,
} from './scene13/Scene13CombatMath';
export { isPikeBraceType, isCavalryType, faceAngleDeg, attackArcDeg, inFrontArc, flankMulOf } from './scene13/Scene13CombatMath';

import { animalDeOf, stepTacticalAnimals } from './scene13/Scene13Animals';
import { relocateTemplateWater, adaptMapDataSeaOrientation } from './scene13/Scene13MapWaterAdapter';
import { MOAT_BANKS, applySpawnBuildings, moatCells } from './scene13/Scene13CityLayout';
import { requestGroundLayerGL } from './scene13/Scene13GroundSetup';
import { TerrainRouter } from './scene13/Scene13TerrainRouter';
import { rollTournamentGates, TOURNAMENT_FORT_X, TOURNAMENT_FORT_Y, type TournamentGatePlan } from './scene13/Scene13TournamentGround';
import { TournamentCamera } from './scene13/Scene13TournamentCamera';
import { FINALE_LINGER_MS, LAST_FEW, TournamentFinale, fewLeft } from './scene13/Scene13Finale';
import { CLASH_DUST, FOOT_DUST, stepBattleDust, stepFireSmoke, battleLookOn, type FireSmokePuff, type FireSmokeSource } from './scene13/Scene13BattleLook';
import { BattleScarGround, type ScorchKind } from './scene13/Scene13BattleScars';
import { pickCrewInfantryKey } from './scene13/Scene13SiegeCrew';
import { FireVeil } from './scene13/Scene13FireLight';
import { rollTournamentVenue, tournamentGroundKind } from './scene13/Scene13TournamentVenue';
import { coerceWeatherKindForLocation } from '../world/environment/weatherCatalog';
import { CLEAR_LAND_WEATHER, hitPercent, landWeatherOf, weatherStats } from './scene13/Scene13LandWeather';
import { Scene13WallIndex, WALL_NEAR_REACH } from './scene13/Scene13WallIndex';
import { PerformanceMonitor } from '../debug/PerformanceMonitor';
import { render } from './scene13/Scene13Render';
import { initScene13SkillSystem, resolveAutoNextSkill, getScene13SkillState, tickScene13Skills, denseClusterCenter, drainSidePool, ambushFlankAnchors, spawnImmediateSkillReinforcements, triggerScene13Skill, castLoafSummary, stepSkillKills, SKILL_FRENZY_DMG, SKILL_FRENZY_ATKSPD, SKILL_SHIELD_TAKEN, SKILL_DEFECT_INVULN_SEC, SKILL_PANIC_TAKEN, SKILL_PANIC_SEC, SKILL_SHIELD_SEC, SKILL_FRENZY_MOVE, SKILL_PANIC_MOVE } from './scene13/Scene13Skills';
import { rebuildPlayerCtlLanes, setHeroMoveToScreen, setupPlayerUnits, stepHeroInput, heroDown, syncRepToLiveSquad, respawnRepUnit, keepRepWithTroops } from './scene13/Scene13PlayerUnits';
import { loadDynMeta, preserveCompletedBank, ensureType, ensureProj, ensureFx } from './scene13/Scene13UnitAssets';
import { bindWallSections, isWallPost, buildingDefense, hitBuilding, collapseOneWall, collapsibleSprites, ensureDestrAssetsFor, collapseToRubble, pickCenterBuilding, trackCityBuilding, stepArrowTowers, fireDefBuildingVolley } from './scene13/Scene13CityFight';
import { perfDoctor } from '../debug/PerfDoctor';
import { loadNatureAsset, natureAssetBytes, trimNatureCache, NATURE_CACHE_MAX_BYTES } from './scene13/Scene13NatureAssets';
import { distAt, endpoint, Scene13SiegeFlow, stepsAt, waypoint } from './scene13/Scene13SiegeFlow';
import { ObstructionIndex, resolveWorldObstructions } from './scene13/Scene13Obstruction';
import { CorpseGround } from './scene13/Scene13CorpseGround';
import { UnitShadeLayer } from './scene13/Scene13UnitShade';
import { pushCorpse, takeCorpseSlot, stepCorpses } from './scene13/Scene13Corpses';
import { LegionTally, saveBattleRecord } from './scene13/LegionTally';
import { FACTIONS } from '../data/factions';

/** 🔴 [2026-10-27 主人令「寻敌优先前方」] search 前方加权：横向距离按 ×1.5、身后距离按 ×2 计（正前方按原距离） */
const SEARCH_LAT_K = 1.5;
/** 晋级赛远程器械的射击盲区外再多让这么多像素才锁门，免得刚站定又被挤回盲区 */
const SIEGE_BLIND_PAD = 8;

/** 上面那条的检查周期（秒）：每半秒看一次，落单半秒就并队，不会来回抖 */
const HERO_REJOIN_SEC = 0.5;
const SEARCH_BACK_K = 2;
/** 本队目标敌队的人比眼前最近的敌兵远这么多倍以内，才先打他；再远就先打眼前的（2026-12-30 主人报「不在当下战斗，去打新杀出的敌人」） */
const SQUAD_PREF_K = 1.5;
/** 一支分队中途改过目标，隔这么久才许再改（原目标打光不受限） */
const SQUAD_SWITCH_SEC = 4;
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
/** 🔴 [2026-12-23 主人定] 英雄法师放倒的敌兵只有一半倒戈，另一半照常阵亡 */
const CASTER_CONVERT_CHANCE = 0.5;

/** 玩家点地面令：连续这么多秒没往点上靠近 HERO_CLICK_PROGRESS_PX 像素就作废（走不到的令不许一直挂着） */
const HERO_CLICK_STALL_SEC = 1.5;
const HERO_CLICK_PROGRESS_PX = 10;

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
    camera = new TournamentCamera();
    finale = new TournamentFinale();
    spawns: WarSpawn[] = [];
    /** 场上只保留当前两将的出兵口。后续各将预排原有阵型，共享同一场的总兵力与战斗时钟。 */
    tournament: {
        pools: WarSpawn[];
        reserves: { generalId: string; ports: WarSpawn[] }[][];
        /** 本场双方各批出兵基座（上门/下门与落点随机，开局抽定） */
        gates: TournamentGatePlan;
        /** 双方各自的 69 文化（用于左右两座三层要塞分别套用各自文明的 DE 建筑风格） */
        cultures: [string, string];
        /** 双方各自已上场到第几批（开局首批 = 1，每出一批 +1；判到点该出第几批用，见 spawnTick） */
        waveOut: [number, number];
        /** 双方已领兵上场、还没掌过帅的武将，按上场先后，见 tickTournamentCommand */
        heirs: [string[], string[]];
        /** 双方主将队此刻还有人的武将；主将队死光（＝阵亡）的武将，按先后 */
        standing: [Set<string>, Set<string>];
        fallen: [string[], string[]];
        /** 双方第五批还在警戒岗上的兵数（出生 +1；全军出击时清零，见 releaseTournamentSentries） */
        sentries: [number, number];
        /** 双方要塞城中心的空落点（第五批出生用，首次用到时按当时的墙与建筑算，见 tournamentSentrySpot） */
        sentrySpots?: { x: number; y: number; used: boolean }[][];
    } | null = null;
    /** 晋级赛以外的陆战（乱斗、史实战役、单将对单将）都走这里：出兵先后、换将、阵亡照晋级赛（字段含义同 tournament）；没给名单就是双方各一员 */
    relay: {
        pools: WarSpawn[];
        reserves: { generalId: string; ports: WarSpawn[]; deployWave?: number }[][];
        waveOut: [number, number];
        heirs: [string[], string[]];
        standing: [Set<string>, Set<string>];
        fallen: [string[], string[]];
        /** 没带新兵、接过场上余部的武将 */
        risen: [string[], string[]];
    } | null = null;
    /** 武将逐批上场的战斗：晋级赛或乱斗接力 */
    get lineup() { return this.tournament ?? this.relay; }
    /**
     * 这一仗收不收观众的援兵：晋级赛、乱斗的普通陆战收，经典战、剧本仗不收（null）。
     * squads＝双方已上阵的观众兵，按上阵先后；lines＝还没上阵的，只计数，见 countViewerLine。
     * 🔴 [2026-12-28 主人「可以，先把晋级赛的出兵搬进乱斗」]
     */
    viewerAid: { squads: [ViewerTroop[], ViewerTroop[]]; lines: WarSpawn[] } | null = null;
    /** 士兵变出的攻城器械 → 出自哪一队（分队 lane；观众兵为其 vt）。每队场上同时只许一件，见 convertSiegeEngines */
    private siegeTeamOf = new WeakMap<WarMan, unknown>();
    /** 攻城战器械 → 变成它的那几个兵合计多少人口，得胜时算回残兵 */
    private siegeCrewPop = new WeakMap<WarMan, number>();
    /** 双方当前武将已经变过哪些自爆兵、下一个最早几时能变，见 convertSiegeEngines */
    private siegeBlasts: { gid: string | null; used: string[]; nextSec: number }[] = [];
    /** 观众的援兵从这里领（ViewerLive 接上） */
    viewerTroopSource: ViewerTroopSource | null = null;

    get troopPools(): WarSpawn[] {
        const own = this.lineup?.pools ?? this.spawns;
        return this.viewerAid?.lines.length ? [...own, ...this.viewerAid.lines] : own;
    }
    /** 战斗类型（siege 攻城 / field 野战）——决定出兵口建筑是否双方都布 */
    battleType: BattleType = 'field';
    /** [2026-08-22] 攻城战守方城等级（big_city/medium_city/small_city/pass）——决定守城建筑池时代 */
    defenderCityType: CityType | null = null;    /** [2026-08-24] 攻城战守方据点 cityId（名城挂世界奇观，守方城中央立奇观地标） */
    defenderCityId: string | null = null;
    /** 地图编辑器改动的存档键（地面就绪时定，见 Scene13MapEdits） */
    mapEditKey: string | null = null;
    /** 🔴 [2026-12-08 主人令「该改就改」] 要塞、漠北大营有战略陆路时山谷对准道路（passValleyAxisFromRoads），没有路才按 8 朝向随机；关隘的谷道和关城同向（见 passGate）。此处的随机值只是没有路时的兜底，进图铺地面时有路就改写成道路轴线。 */
    defenderPassRoadDir: PassValleyDir | null = null;
    /** 守城据点是长方形关隘时的朝向（见 passGate），要塞和别的城型 = null；gateShape＝这一场的山水轮廓，随出兵口一起定 */
    passGate: PassGate | null = null;
    gateShape: GateShape | null = null;
    /** 🔴 [2026-09-11 主人「和游戏同步」] 守方据点经**战略地图同一解析**得到的 DE 建筑风格前缀（null = 该据点无风格，走旧的两层）。 */
    private defenderMapStyle: string | null = null;
    men: WarMan[] = [];
    corpses: WarCorpse[] = [];
    fleers: WarFleer[] = [];
    arrows: WarArrow[] = [];
    slashes: WarSlash[] = [];
    sparks: WarSpark[] = [];
    /** 火枪/宋火铳开火后的枪口硝烟残留（顺风从左向右缓慢飘散） */
    gunSmokes: WarGunSmoke[] = [];
    /** 战尘：脚下的底尘、交战线上的小团尘、着火处的顺风黑烟（见 Scene13BattleLook） */
    battleDust: WarGunSmoke[] = [];
    clashDust: WarGunSmoke[] = [];
    fireSmoke: FireSmokePuff[] = [];
    /** 无人攻城器械每方选定的本军团随行推车步兵 key 缓存 */
    private crewUnitCache: [string, string] = ['', ''];
    /** 离下次记泥地还有几秒 */
    private mudT = 0;
    /** 阴天程度 0～1：雨雪风沙天慢慢收掉阳光光斑 */
    lookOvercast = 0;
    /** DE 攻击特效实例（爆炸/炮口焰，一次性生命周期） */
    fxs: WarFx[] = [];
    /** 六计释放特效，见 scene13/Scene13SkillVfx.ts */
    skillVfx: Scene13SkillVfx[] = [];
    /** DE 攻击特效素材缓存（单组 1 向 / 炮口焰 8 向） */
    fxBank: Record<string, FxAsset> = {};
    fallenFlags: WarFallenFlag[] = [];
    /** 离下次补队旗还有几秒（见 Scene13SquadFlag） */
    private squadFlagT = 0;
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
    /** 躺在地上的尸体：死亡动画播完就交给它，180 秒慢慢淡没，见 Scene13CorpseGround */
    readonly corpseGround = new CorpseGround();
    /** 全场兵的影子合成的那一层，见 Scene13UnitShade */
    readonly unitShade = new UnitShadeLayer();
    /** 持久地面战痕：焦土坑与斜插残箭，画一次留在地上慢慢淡没，见 Scene13BattleScars */
    readonly scarGround = new BattleScarGround();
    decorSprites: DecorSprite[] = [];
    tacticalAnimals: TacticalAnimal[] = [];
    /** 🔴 [2026-10-31] 战术飞鸟群编号（一递增，一场一个号，与战略动物层 flock 同一概念）：同群共用一个号，见 Scene13GroundSetup */
    birdFlockSeq = 0;
    /** 攻城战守方城墙/城门装饰贴图（纯视觉，不可攻击不阻挡）；30 秒随机塌一半 */
    wallGates: WarBuilding[] = [];
    /** 营寨的栅墙、营门、角柱，两军都有；不进 wallGates，那张表只算城（开城、内外圈都看它） */
    campWalls: WarBuilding[] = [];
    /** 各营寨栅栏的范围（地块坐标），敌兵不许挤过去 */
    campRings: { f: number; a0: number; a1: number; b0: number; b1: number }[] = [];
    /** 墙件格子索引：逐兵查墙只查附近的（见 Scene13WallIndex） */
    readonly wallIndex = new Scene13WallIndex<WarBuilding>();
    /** 树木、岩石、城墙、房屋的碰撞索引，每帧重建（见 Scene13Obstruction） */
    readonly obstructionIndex = new ObstructionIndex();
    /** 🔴 [2026-10-12] 守方城内可攻击建筑/箭塔（攻城武器先打城门，再打这些，城墙最后） */
    defBuildings: WarBuilding[] = [];
    /** 村落、田地、树石要让开的地方：各出兵口，加上攻城战攻方营寨铺开的一片点 */
    keepClear: { x: number; y: number; f: 0 | 1 }[] = [];
    /** 🔴 [2026-10-12] 攻城战中心建筑（城堡 > 城镇中心 > 最居中的一栋），攻方进城的去处，塌了位置照用，不管胜负；undefined = 未选，null = 本场没有 */
    private centerBld: WarBuilding | null | undefined = undefined;
    /** 攻城战流场：攻方绕缺口进城、守方走城门或缺口出城（见 scene13/Scene13SiegeFlow.ts） */
    private readonly flow = new Scene13SiegeFlow();
    gateSpriteSet: Set<DecorSprite> | null = null;
    /** 城墙/城门精灵（含附属碰撞件）→ 所属墙段，用来认出「是哪段墙挡住了我」 */
    wallBySprite = new Map<DecorSprite, WarBuilding>();
    /** 城墙外圈在地块坐标里的范围（判断「在城内」），null = 未建 / 本场无城墙 */
    ringBox: { a0: number; a1: number; b0: number; b1: number } | null | undefined = undefined;
    private ringOpenSec = -1;
    private ringOpenVal = false;
    /** 晋级赛两座要塞各三圈是否已有缺口（每帧算一次，见 refreshTournamentBreach） */
    private tournamentBreachSec = -1;
    /** 野战地形代价寻路（见 Scene13TerrainRouter）；挡路件数变了就重标 */
    /** 野战地形代价寻路器：[0] 通用（晋级赛为左方）；[1] 只在晋级赛建（右方）——双方自家要塞门不同 */
    private terrainRouter: [TerrainRouter | null, TerrainRouter | null, TerrainRouter?] = [null, null];
    private terrainRouterSig = -1;
    private terrainRouterCheckSec = -99;
    private tournamentBreach: boolean[][] = [[false, false, false], [false, false, false]];
    /** 🔴 [2026-10-14 主人令「残兵应该是按每队算」] 残兵主动找敌：每队（lane）开局兵力（后备＋场上，精灵×人口，第一帧记下）与「本队已剩不到 REMNANT_FRAC」的队号 */
    private laneStart: Map<number, number> | null = null;
    /** 🔴 [2026-10-14 主人令「看到敌人再发起进攻，或者挨打发起进攻」] 城外列阵、还在原地待敌的守方队号；任何一人看到敌人或挨打，全军出击 */
    holdLanes = new Set<number>();
    /** 🔴 [2026-11-04 主人令] 攻城战中攻方使用并战计使城中守军倒戈：一旦发生，城内守军无需等城门被毁即可发起攻击 */
    defenderGarrisonDefected = false;
    /** 🔴 [2026-10-14 主人令「开战时把世界中心定死，之后不再读画布尺寸」] 世界坐标的中心（开战那一刻的画布中心）。
     *  城池、出兵口、地面格子、寻路图、战场边界都以它为原点；之后窗口缩放只影响「画到屏幕哪里」，不动世界坐标。 */
    worldCX = 960;
    worldCY = 540;
    /** 三排之间的排距（布阵时记下，城外列阵算后排位置用） */
    private rowDepth = 260;
    remnantLanes = new Set<number>();
    /** 各队最近一次在打（或锚点附近有敌）的战斗秒，见 step 里的净空判据 */
    private laneFightAt = new Map<number, number>();
    /** 双方正在进行的重新整队（见 Scene13Regroup）；regroupOn 只给自检脚本做前后对照，游戏里恒为 true */
    regroup: [Regroup | null, Regroup | null] = [null, null];
    regroupState: [RegroupState, RegroupState] = [newRegroupState(), newRegroupState()];
    regroupOn = true;
    /** 各骑兵队绕过两军第一排的走法（键＝队号）与下次重算时刻，见 Scene13CavalryFlank */
    flankPlans = new Map<number, FlankPlan>();
    /** 分队号发到第几个、下次查并队的时刻，见 Scene13Squads */
    squadSeq = 0;
    squadAt = 0;
    flankAt = 0;
    /** 各方要打的「对方后排」（下标＝打的一方），见 Scene13CavalryFlank */
    backRow: [WarMan[], WarMan[]] = [[], []];
    private flowBuiltAt = -99;
    /** 🔴 [2026-08-29 主人需求] 攻城战守方城墙内侧并列箭塔（射箭 + 30 秒随机三形态） */
    arrowTowers: ArrowTower[] = [];
    /** 🔴 [主人需求] 攻城战守方城堡射手（险要专属；30 秒不坍塌，持续射击） */
    castleTowers: ArrowTower[] = [];
    /** 🔴 [2026-08-29 主人需求] 攻城战守城 9 建筑（含城堡/城镇中心/城市塔楼）；30 秒随机三形态 + 未坍塌射冷箭 */
    cityBuildings: CityBuildingEntry[] = [];
    natureCache: Record<string, NatureAsset> = {};
    /** 每个地物/建筑图最近一次被备用的次序，收场清缓存时用 */
    private natureUsed = new Map<string, number>();
    private natureTick = 0;
    campTentImages: [Map<string, HTMLCanvasElement>, Map<string, HTMLCanvasElement>] = [new Map(), new Map()];
    /** M3 WebGL 地面层渲染器与底层画布（开战由 requestGroundLayerGL 启用；真实地理＝site 烘焙，非 Scene13RealGeography） */
    glCanvas: HTMLCanvasElement | null = null;
    /** 🔴 [2026-10-11 主人「城池在中心」] 新战术模式攻城战：DE 建筑栈城池（null = 旧 13 左右布阵） */
    deCity: StrategicCityHtml | null = null;
    /** 城心（逻辑坐标）＝地图中心 */
    deCityCenter = { x: 0, y: 0 };
    /** 城池地基层（SUCAI_TERRAIN 贴图，DOM，叠在 WebGL 地面与士兵画布之间） */
    deCityGround: HTMLDivElement | null = null;
    /** 城门实体就位后，地面才能一次铺好城门道路及接入段。 */
    deCityPiecesReady: Promise<void> | null = null;
    groundLayerGL: Scene13GroundLayerGL | null = null;
    useGroundGL = false;
    /** DE 剧情地图 ID（方式二：使用 DE 原有地形与关隘城墙/城门/箭塔/城堡/建筑） */
    deCampaignMapId: string | null = null;
    userInteractingTimer = 0;
    /** 八方向行军前进单位向量（两军对冲） */
    advanceVec: [{ x: number; y: number }, { x: number; y: number }] = [{ x: 1, y: 0 }, { x: -1, y: 0 }];
    /** 八方向行军侧翼单位向量 */
    sideVec: [{ x: number; y: number }, { x: number; y: number }] = [{ x: 0, y: 1 }, { x: 0, y: -1 }];
    /** 🔴 [2026-10-15 主人令「让每一队有一个统一的攻击目标」] 每支分队（50 人）统一锁定的队级目标（敌方某支分队 targetLane 或某栋建筑/城门 targetBld），不消灭不换目标 */
    private laneTargets = new Map<number, { targetLane?: number; targetBld?: WarBuilding; x: number; y: number; extra?: boolean }>();
    /** 各分队最近一次中途切换队级目标的战斗秒（与 laneTargets 生命周期同步） */
    private laneSwitchAt = new Map<number, number>();
    /** 攻守双方阵营出兵中心（屏幕逻辑坐标） */
    spawnBases: [{ x: number; y: number }, { x: number; y: number }] = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
    over = false;
    bank: Record<string, WarBank> = {};
    /** DE 抛射物素材缓存（箭/标枪/飞镖/飞斧/火箭）：key -> ProjAsset */
    projBank: Record<string, ProjAsset> = {};
    pending = 0;
    bankSides = new Map<string, Set<0 | 1>>();
    /** 只保留最近一套“已全部加载完成”的兵种表；同攻守势力连续开战时直接复用，不重复异步装帧。 */
    completedBankCache: { key: string; bank: Record<string, WarBank>; sides: Map<string, Set<0 | 1>> } | null = null;
    deferredAssetLoads: Array<() => void> = [];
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
    readonly dynMetaCache = new Map<string, { dyn: NonNullable<WarBank['dyn']>; frames: Record<string, number>; dur: Record<string, number> }>();
    readonly projMetaCache = new Map<string, { frames: number; box_w: number; box_h: number; anchor_x: number; anchor_y: number }>();
    /** [2026-08-11 防死锁] 最近一次有素材到位的时刻，与当时还差的张数（连续 30s 毫无进展才强制判负） */
    private pendingStartedAt = 0;
    private pendingSeen = 0;
    enemyCen: ({ x: number; y: number } | null)[] = [null, null];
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
    sideBonus: [number, number] = [1, 1];
    /** 本场各军团的斩获，打完存成一条战绩 */
    private legionTally = new LegionTally();
    private tallyTitle = '';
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
    flagYear: number | undefined;
    /** [性能] getSideTechs 的按年缓存（面板每帧调，科技只随跨年变） */
    private techListYear = Number.NaN;
    private techListCache: { attacker: MilitaryTech[]; defender: MilitaryTech[] } | null = null;
    /** [军事科技] 双方兵种分表（key → 基础档 + 该方已解锁科技；🔴 绝不原地改 WAR_TYPES，否则逐场累积爆表） */
    private techStats: [Map<string, WarType & { sight?: number }>, Map<string, WarType & { sight?: number }>] = [new Map(), new Map()];
    /** 此刻天气对移速、射程、命中的乘数（双方同一份）；每秒查一次 */
    landWx = CLEAR_LAND_WEATHER;
    private landWxT = 0;
    /** 成批增援冷却（秒），一次只补一边所以单值 */
    private batchCd = 0;
    /** 开场列阵待命剩余时间（秒）：阶段内全军静止渐显，结束才开打（主人 2026-08-16） */
    deployT = 0;
    /** 列阵推进阶段是否仍在进行（见 MARCH_REL）；解除后整场不再回到列阵 */
    marching = false;
    /** 每节墙各自随机的破口档，本场不变（见 wallBreachRatio）。 */
    private wallBreachRatios = new WeakMap<WarBuilding, number>();
    /** 城门塌后，两侧墙从门向外逐节倒下的时刻表。 */
    pendingWallFalls: { b: WarBuilding; at: number }[] = [];
    /**
     * 🔴 [2026-10-03] 本场是不是「**真有城墙的攻城战**」（城寨守方、漠北蒙古守方按野战算 —— 见 2026-09-03、
     *    2026-09-19 主人定「城寨/漠北蒙古与野战一致：直接开战」）。
     * 用途只有一个：**分队归队只给野战** —— 主人 2026-08-23 定过「攻城战不再列阵行军……30 秒城墙坍塌后
     * 直接各自索敌接战（aimAt/search）；march 列阵只保留给野战」，所以攻城战不许从后门把队形放回来。
     * 在 start() 里算一次：`isMobeiMongolDefender()` 要查据点表，不能逐帧逐兵算。
     */
    siegeWithWalls = false;
    /** 两方阵型各自已推进的距离（px）。首批列阵解除后，晋级赛第二批起每批列阵时从 0 重计（见 waveMarch） */
    private adv: [number, number] = [0, 0];
    /** 晋级赛第二批起：本方这一批正在列阵行军（各方各自散开，见 tickWaveMarch） */
    private waveMarch: [boolean, boolean] = [false, false];
    /** 本场双方已出到第几波（0-based，每出一波 +1；供按批次保底排将使用） */
    private batchSeq: [number, number] = [0, 0];
    /** 开局总兵力（精灵），攻/守各一 —— 补兵触发线按「剩余占比」缩放时当分母 */
    initPool: [number, number] = [1, 1];
    /** 1 个精灵代表几个兵 */
    readonly troopsPerSprite = SPRITE_TROOPS;
    /** 本场场上人口上限 / 补兵触发线（随 troopsPerSprite 缩放，保持一波≈1 万兵） */
    private sideCap = SIDE_CAP;
    private trigger = TRIGGER;
    /** 双方上一个阵亡的兵是不是留了尸体，见 takeCorpseSlot */
    corpseTurn: [boolean, boolean] = [false, false];
    riverCorpseCount = 0;
    readonly riverCorpseFlow = new WeakMap<Scene13GroundLayerGL, { x: number; y: number }>();
    /** 本场已打了多少秒（真实秒，开场列阵也算）。见 HARD_STOP_SEC / NO_KILL_SEC */
    battleSec = 0;
    public battleSpeed: 1 | 10 = 1;
    /** 上一帧实际推演了几步（倍速受每帧预算限制时 < battleSpeed）；真实时钟的放计闸门按它缩短 */
    effSpeed = 1;
    private static readonly STEP_BUDGET_MS = 8;
    /** 最近一次有人阵亡的时刻（秒，battleSec 计）。长时间没人死 = 卡住了 */
    lastKillSec = 0;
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
    /** 本帧有多少兵正够得着敌兵或敌方建筑（近战、远程、攻城武器都算）；放计的交战判据 */
    private fightingCount = 0;
    /**
     * 🔴 [2026-10-22 主人令「交战的时候放技能，就好像战斗音效，交战的时候才播放一样」]
     * 连续多少秒没有交战了；武将技集满后只在交战中才放。
     * 🔴 [2026-12-26 主人报「怎么武将技都不放呢」] 比战斗音景宽：贴身肉搏、弓弩对射、拆墙攻门都算交战（见 fightingCount）。
     *    音景只认近战；放计照搬它，隔着要塞墙一方拆墙一方放箭时，双方槽满了也一直放不出来。
     */
    engagedQuietSec = MELEE_QUIET_SEC;
    /** 连续多少秒没有近战接触了（喂给淡出判据） */
    private meleeQuietSec = 0;
    /** 音景此刻是否开着（只为省掉每帧重复调用，start/stop 本身幂等） */
    private contactSfxOn = false;
    /** 开局接战前的冲锋行军音景（一进入近战立即淡出让位给 land_contact） */
    private chargeSfxKey: 'march_loop' | 'cavalry_march_loop' | null = null;
    /** 🔴 [2026-12-07] 常规远程兵（弓/弩/标枪/飞斧…）最近的放箭时刻（battleSec），只留最近 RANGED_STORM_WINDOW 秒，喂给远程对射音景 */
    private rangedShotSecs: number[] = [];
    /** 上一次播远程对射「万箭齐发」的 battleSec */
    private rangedStormAt = -Infinity;
    /** 首批素材是否已经全部就绪过一次：之后再有素材加载都不许冻结演出（见 tick 里那道闸） */
    assetsReadyOnce = false;


    /** 中途退出或加载失败标记为 interrupted，晋级赛仅在正常打完后记录赛果。 */
    public onDecision: ((winner: 'attacker' | 'defender' | 'draw', survivors: { attacker: number; defender: number }, interrupted?: boolean) => void) | null = null;

    // ── 战术模式：武将技集气槽与六计放计循环/玩家钦定系统 ──
    /** 攻/守双方主将 ID（若为无名统帅则为 null，按普将 ×1.00 档位计算） */
    sideGeneralId: [string | null, string | null] = [null, null];
    /**
     * 🔴 [2026-10-20 主人令「一个武将一个势力，哪个武将登场挂哪个势力的旗帜」]
     * 该侧的**显示势力**：主将自带势力优先（旗/染色/名牌走这个），否则战场势力。
     * 只影响显示，战斗判定仍按 `sideFaction`。
     */
    displayFaction(side: 0 | 1): string {
        // 🔴 [2026-10-24 主人「城被占武将归占领者，依然生效」] 所有模式：旗号用战场势力（城主）
        // 🔴 [2026-10-26 主人令「有武将的，为什么是叛军？不对呀」「防守方旗帜不显示」]
        //    叛军 panshu 只是**没有武将的据点**的占位：史实内战（如 312 米尔维安大桥 罗马 vs 罗马）开打时，
        //    引擎拿 panshu 占位让两军能互打；照抄它，整侧就是无字叛军旗（看着像没旗）+ 不染势力色 +
        //    直播站队榜写「守方叛军」。带主将的一侧一律回到主将自己的势力
        //    （与 `Army.getDisplayFactionId` / `CombatUI.displayFactionId` 同一口径，只影响显示）。
        return this.resolveDisplayFaction(this.sideFaction[side], this.sideGeneralId[side]);
    }
    /** 撞色时换反差色的一方（乱入者的对手；无乱入者时默认守方 1） */
    private contrastSide: 0 | 1 = 1;
    /** 对手这一场的反差色；两家颜色不撞为 null，见 AwayColors */
    private contrastColor: string | null = null;
    /** 染兵、画旗用的势力编号：撞色那一场对手带上反差色，乱入者一方始终保留本色 */
    paintFaction(side: 0 | 1): string {
        const id = this.displayFaction(side);
        return side === this.contrastSide && this.contrastColor ? paintId(id, this.contrastColor) : id;
    }

    /** 显示势力解析：panshu 占位 + 有主将 → 主将自己的势力；其余照旧＝战场势力（城主）。只影响显示。 */
    private resolveDisplayFaction(fid: string | null | undefined, generalId: string | null | undefined): string {
        if (isBlankRebelFaction(fid) && generalId) {
            return getFactionIdOfGeneral(generalId) ?? fid ?? '';
        }
        return fid ?? '';
    }
    /** 攻/守双方是否为名将（名将 ×1.25 / 普将 ×1.00） */
    sideIsFamous: [boolean, boolean] = [false, false];
    /** 攻/守双方精锐层级（T0=0 .. T4=4，无精锐=null；倍率 1.5 / 1.4 / 1.3 / 1.2 / 1.1 / 1.0） */
    sideEliteTier: [number | null, number | null] = [null, null];
    /** 攻/守双方当前集气进度（0 ~ 100） */
    skillGauge: [number, number] = [0, 0];
    /** 攻/守双方每秒集气速率（基准 90 秒满槽 = 100/SCENE13_SKILL_FILL_SEC × 武将档位 × 精锐档位） */
    skillRatePerSec: [number, number] = [0, 0];
    /** 攻/守双方集气总倍率（用于 UI 展示） */
    skillRateMult: [number, number] = [1, 1];
    /** 攻/守双方上一次释放的六计类型（对方按放计循环接着放下一计） */
    lastCastSkill: [TacticalSixSet | null, TacticalSixSet | null] = [null, null];
    /** 【败】已选定、还没倒下的兵（t＝还剩几秒倒下；f＝选定时的阵营，被【并】策反换边了就不再杀） */
    skillKillQueue: Array<{ m: WarMan; f: 0 | 1; t: number }> = [];
    /** 攻/守双方最近放过的几计（新的在后，最多 SIX_RECENT_NO_REPEAT 个；观众替这一方放的也算） */
    recentCastSkills: [TacticalSixSet[], TacticalSixSet[]] = [[], []];
    /** 攻/守双方上一次释放的技能四字名称 */
    lastCastSkillName: [string, string] = ['', ''];
    /** 双方各自已放了几计（每放一计 +1）——判断「对方刚放的那一计我回应过没有」 */
    skillCastSeq: [number, number] = [0, 0];
    /** 第几场，乱斗解说用来认换场 */
    private battleSeq = 0;
    /** 镜头跟着的军团在守方 */
    private followedOnDefenderSide = false;
    /** 双方这一场排好的全部武将，按上场先后；没有接力就是 null */
    private relayNames: [string[], string[]] | null = null;
    /** 我方已回应到对方第几计（= 对方 skillCastSeq）；对方又放了新计且未回应 ⇒ 按放计循环接着放 */
    skillAnsweredSeq: [number, number] = [0, 0];
    /** 自动选好的下一计（含随机部分）：同一局面下定死，免得 UI 预告每帧乱跳；局面一变重选 */
    plannedSkill: [{ key: string; six: TacticalSixSet } | null, { key: string; six: TacticalSixSet } | null] = [null, null];
    /** 玩家手动预点亮（钦定）的下一计；null 表示按放计循环自动选 */
    queuedSkill: [TacticalSixSet | null, TacticalSixSet | null] = [null, null];
    /** 【攻】振己威持续倒计时（秒）：己方全场士兵伤害、攻速、移速加成（数值见 SKILL_FRENZY_*） */
    skillFrenzyTimer: [number, number] = [0, 0];
    /** 【攻】晋级赛本次放计的伤害倍率（放计时定，见 sixFrenzyDmg） */
    skillFrenzyDmg: [number, number] = [1, 1];
    /** 【敌】固己防持续倒计时（秒）：释放瞬间全军满血 + 持续期间己方士兵受伤减免（数值见 SKILL_SHIELD_*） */
    skillShieldTimer: [number, number] = [0, 0];
    /** 【混】乱敌阵持续倒计时（秒）：该侧（受害方）士兵陷入混乱——胡乱走动（守城站岗的原地发愣）、不攻击、受一切伤害 ×2 */
    skillPanicTimer: [number, number] = [0, 0];
    /** 【混】乱敌阵每秒掉血占自身最大生命的比例（由全场在场敌兵平摊「全军初始总兵力 10%」的血量除以 10 秒算出） */
    private skillPanicBleedRate: [number, number] = [0.03, 0.03];
    /** 剧本模式历史胜方阵营（0=攻方 / 1=守方 / null=平局或非指定胜负） */
    historicalWinnerSide: 0 | 1 | null = null;
    /** 被法师迷住的兵里最长还剩几秒（tickScene13Skills 据此逐个倒计时） */
    playerSixPanicMaxTimer = 0;
    /** 双方武将技错开释放冷却（秒）：禁止双方同帧同时放技；同时满槽时攻方（0）先放，守方（1）隔 SKILL_CAST_GAP_SEC 再放 */
    skillCastCooldown: number = 0;
    /** 本场是否向史实胜方倾斜（历史模式且有史实胜方）：六计效果倍率、绝地反击都看它（充槽 2026-12-01 起双方 1:1） */
    historyTilt = false;
    /** 历史模式绝地反击：冷却（场景秒）与检查间隔 */
    rallyCd = 0;
    /** 砍城门音效（剑击＋攻城碎裂混用）上次响的时刻，两键共用 450ms 限流 */
    private gateHitSfxAt = 0;
    rallyCheckT = 0;
    /**
     * 🔴 [2026-10-20 主人令「攻守双方武将技不要同时释放」]
     * 错开窗口必须盖住整段 Cut-in（skill-cut-in 动画 3s）再留余量：旧值 2.6s < 3s，前一个大字没收尾后一个就弹出，看上去像同时放。
     * 另加**真实时间**闸门：战斗加速时 dt 被放大，游戏秒冷却会被压缩到不足 3 秒真实时间。
     */
    static readonly SKILL_CAST_GAP_SEC = 3.4;
    /** 下一次允许放技的真实时间（performance.now 毫秒） */
    skillCastWallUntil: number = 0;

    /** 换将：更新本方的武将与充能速率，施放中的效果保留。🔴 [2026-12-30 主人令「换武将，武将技就重新聚集气」] 气从零攒起，不接前一位的 */
    setCommand(f: 0 | 1, gid: string | null, tier: number | null): void {
        this.sideGeneralId[f] = gid;
        this.sideEliteTier[f] = tier;
        this.sideIsFamous[f] = getGeneralProfile(gid ?? undefined)?.tier === 'famous';
        const genMult = this.sideIsFamous[f] ? 1.25 : 1;
        const eliteMult = tier == null ? 1 : ([1.5, 1.4, 1.3, 1.2, 1.1][tier] ?? 1);
        this.skillRateMult[f] = +(genMult * eliteMult).toFixed(2);
        this.skillRatePerSec[f] = (100 / SCENE13_SKILL_FILL_SEC) * genMult * eliteMult;
        this.skillGauge[f] = 0;
        this.plannedSkill[f] = null;
        this.queuedSkill[f] = null;
    }

    /** 见 scene13/Scene13Skills.ts */
    private initScene13SkillSystem(init: Scene13WarInit): void { initScene13SkillSystem.call(this, init); }

    /** 见 scene13/Scene13Skills.ts */
    resolveAutoNextSkill(f: 0 | 1, precomputedPops?: readonly [number, number]): TacticalSixSet { return resolveAutoNextSkill.call(this, f, precomputedPops); }

    /** 玩家在 UI 上点击六计徽章：预点亮（钦定）下一计，再次点击同枚则取消钦定恢复自动选计 */
    public setScene13QueuedSkill(sideOrF: 0 | 1 | 'attacker' | 'defender', six: TacticalSixSet | null): void {
        const f: 0 | 1 = (sideOrF === 0 || sideOrF === 'attacker') ? 0 : 1;
        if (this.skillRatePerSec[f] <= 0) return;
        this.queuedSkill[f] = this.queuedSkill[f] === six ? null : six;
    }

    /** 供 CombatUI 实时读取战术模式双方的集气槽与六计状态 */
    /** 渲染层每帧各读一次；持续余效直接跟随战斗计时，不另存第二份 Buff 状态。 */
    public getScene13SkillVisualState(f: 0 | 1): Scene13SkillVisualState {
        return {
            frenzy: Math.max(0, this.skillFrenzyTimer[f]),
            shield: Math.max(0, this.skillShieldTimer[f]),
            panic: Math.max(0, this.skillPanicTimer[f]),
        };
    }

    /** 这一方刚放的那一计叫什么（直播播报用） */
    public lastSkillNameOf(side: 0 | 1): string { return this.lastCastSkillName[side] ?? ''; }
    /** 这一方现在显示的势力名（直播面板用） */
    public sideDisplayFactionId(side: 0 | 1): string { return this.displayFaction(side); }

    /** 见 scene13/Scene13Skills.ts */
    public getScene13SkillState() { return getScene13SkillState.call(this); }

    /** 见 scene13/Scene13Skills.ts */
    private tickScene13Skills(dt: number, deploying: boolean): void { tickScene13Skills.call(this, dt, deploying); }

    /** 【胜】增己兵专用：立即从该侧 9 个出兵口一次性刷出全部 6% 增援士兵参战 */
    /** 某方正在交手的士兵重心（没人交手取全体重心）：计策落下的地方，给镜头看 */
    sideFrontCentroid(f: 0 | 1): [number, number] {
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

    /** 见 scene13/Scene13Skills.ts */
    denseClusterCenter(targets: WarMan[], fallbackX: number, fallbackY: number): [number, number] { return denseClusterCenter.call(this, targets, fallbackX, fallbackY); }

    /** f 方此刻在场的士兵（精灵人口；主将、攻城器械不算） */
    private liveSoldierPop(f: 0 | 1): number {
        return this.men.reduce((n, m) => n + (m.f === f && m.hp > 0 && !m.hero && !m.siegeW ? Math.max(1, m.pop || 1) : 0), 0);
    }

    /**
     * 六计的兵力基数（精灵人口）：攻、胜、敌传己方，混、并、败传敌方。
     * 🔴 [2026-12-22 主人「所有武将技效果，按战场登场人数算，一万保底」「第一批一万，按一万算。第二批登场人数一万五，按一万五算」]
     *    晋级赛、乱斗接力＝f 方此刻在场人数，不足一万按一万（武将技要有决定性的反转作用）；其余战斗＝本场开局总兵力。
     */
    sixBasePool(f: 0 | 1): number {
        return this.tournament || this.relayNames ? Math.max(Math.round(WAVE_TROOPS / this.troopsPerSprite), this.liveSoldierPop(f)) : this.initPool[f];
    }

    /**
     * 败、并、敌三计一次动多少兵（精灵人口）：基数的几成 × 名将普将倍率 mult；晋级赛成数见 TOURNAMENT_SIX，其余一成。
     * 🔴 [2026-12-22 主人「保底1000人」，同日「按建议改」] 晋级赛不论倍率，至少是一万兵的这么多成（普将对名将也不减半）。
     */
    sixInstantQuota(f: 0 | 1, mult: number, six: 'dizhan' | 'baizhan' | 'bingzhan'): number {
        const share = this.tournament ? TOURNAMENT_SIX.share[six] : 0.10;
        const n = Math.round(this.sixBasePool(f) * share * mult);
        return this.tournament ? Math.max(Math.round(WAVE_TROOPS * share / this.troopsPerSprite), n) : n;
    }

    /**
     * 晋级赛攻战计的伤害倍率：在场不足一万时，把增加的杀伤补足到一万人放计的量，最多补十倍（在场一千以下不再加，
     * 与胜、混两计封顶在满血一倍同理）。攻速只乘 TOURNAMENT_SIX.frenzy，补的全算在伤害上，免得残兵动作快得失真。
     */
    sixFrenzyDmg(f: 0 | 1): number {
        const k = TOURNAMENT_SIX.frenzy, ratio = Math.min(10, this.sixBasePool(f) / Math.max(1, this.liveSoldierPop(f)));
        return (1 + (k * k - 1) * ratio) / k;
    }

    /** 见 scene13/Scene13Skills.ts */
    drainSidePool(side: 0 | 1, quotaPop: number, randomNonCommander?: boolean, preferredKey?: string): Array<{ key: string; pop: number }> { return drainSidePool.call(this, side, quotaPop, randomNonCommander, preferredKey); }

    /** 见 scene13/Scene13Skills.ts */
    ambushFlankAnchors(f: 0 | 1, count: number): Array<{ x: number; y: number; fwd: { x: number; y: number }; side: { x: number; y: number } }> { return ambushFlankAnchors.call(this, f, count); }

    /** 见 scene13/Scene13Skills.ts */
    spawnImmediateSkillReinforcements(f: 0 | 1, addTotalPop: number, keys?: string[], vfxTargets?: WarMan[], ambush?: boolean, customAnchors?: Array<{ x: number; y: number; fwd: { x: number; y: number }; side: { x: number; y: number } }>): void { spawnImmediateSkillReinforcements.call(this, f, addTotalPop, keys, vfxTargets, ambush, customAnchors); }

    /** 见 scene13/Scene13Skills.ts */
    triggerScene13Skill(f: 0 | 1, six: TacticalSixSet): void { triggerScene13Skill.call(this, f, six); }
    castLoaf: unknown[] = [];
    castLoafObs: PerformanceObserver | null = null;
    /** 见 scene13/Scene13Skills.ts */
    private castLoafSummary(): unknown[] { return castLoafSummary.call(this); }
    /** [性能探针 2026-11-23] 放计后 3 秒观察窗：最长帧间隔 / 最大推演 / 最大绘制 / >50ms 帧数 */
    castWatch: { six: string; until: number; maxGap: number; maxStep: number; maxRender: number; slow50: number; frames: number;
        logicMs: number; vfxMs: number; uiMs: number; men: number; vfxTargets: number } | null = null;
    private lastTickWall = 0;
    /** 开发期记收场慢动作里每两帧隔多少毫秒，退场时随诊断落盘（why=finale），流畅度由 CC 自己读 */
    private finaleGaps: number[] = [];
    private finaleWall = 0;
    /** 开窗那一刻各阶段/函数的累计值，关窗时相减 = 窗口内花在哪 */
    castWatchBase: { ph: Record<string, number> } | null = null;

    // ── [2026-09-05 玩家] 战术模式玩家布置（玩家本体 + 受控编队 + 指令） ──
    /** 本场玩家布置（start 时从 window.game.playerHero 取；玩家不在军中 = null） */
    playerSetup: Scene13PlayerSetup | null = null;
    /** 玩家可指挥的出兵口（lane）集合，按官阶定：探马 1 队 / 先锋整前排 / 将军三排 */
    playerCtlLanes = new Set<number>();
    /** 受控编队当前指令：attack 自动索敌（默认）/ hold 待命（不动，够得着照打） */
    playerCmd: 'attack' | 'hold' = 'attack';
    /** 玩家键盘移动输入（屏幕方向单位向量；null = 没按） */
    heroInput: { dx: number; dy: number } | null = null;
    /**
     * 🔴 [2026-10-03] 玩家本人「点地面」下的那道令（点那一下设上，走到就清）。
     * 为什么必须单独记一笔：归队分支与 aimAt **都会改写玩家的目标点**，而光看 `m.tx/m.ty`
     * 分不出这个点是玩家点的还是归队自己设的（拿「离目标还远」近似 → 英雄会一跳一跳跟队）。
     */
    heroClickOrder: { x: number; y: number } | null = null;
    heroMan: WarMan | null = null;
    /** 🔴 [2026-11-07 主人定·战术模式「乱入者 VS 维序者」] 敌方对峙代表士兵（维序者），血量为同兵模两倍（12-25 主人令），其他属性同兵模、阵亡10秒重整 */
    keeperMan: WarMan | null = null;
    /** 晋级赛：两名代表兵头顶改写两队文明名（[攻方, 守方]），别的模式为 null 照旧乱入者／维序者 */
    repTagNames: [string, string] | null = null;
    /** 开局首波待并入方阵生成的乱入者 / 维序者所属分队 lane（-1 = 无或已生成） */
    pendingHeroLane = -1;
    pendingKeeperLane = -1;
    /** 🔴 [2026-11-07] 玩家「还在不在本军阵里」的检查倒计时（见 keepHeroWithTroops） */
    heroRejoinT = 0;
    /** 🔴 [2026-11-07] 玩家本轮检查确实被甩在阵外（本军活兵都不在 300px 内）：归队允许往回走，见 laneSlotTarget */
    heroStranded = false;
    keeperStranded = false;
    /** 🔴 [2026-09-09 主人定] 玩家阵亡复活倒计时（秒；0=活着/未在倒计时） */
    heroRespawnTimer = 0;
    keeperRespawnTimer = 0;
    /** 本场玩家（本人 + 受控编队）击杀精灵数 */
    playerKills = 0;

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
    /** 快速对决押注截止用：本场打了几秒（含开场列阵）、是否已有人阵亡 */
    public getBetCloseInfo(): { sec: number; blooded: boolean } {
        return { sec: this.battleSec, blooded: this.lastKillSec > 0 };
    }
    /** 双方当前这一军的兵种，前排在前 */
    private commentaryRows(): TournamentLive['rows'] {
        return ([0, 1] as const).map((f) => [0, 1, 2].flatMap((row) => {
            const port = this.spawns.find((s) => s.f === f && s.row === row && !s.commander);
            return port ? [rowClassOf(port.key)] : [];
        })) as TournamentLive['rows'];
    }

    /** 镜头推近收场特写的时候：一方再无后援，只剩三个兵以内。解说从这一刻起收口 */
    private isClosing(): boolean {
        return this.lastKillSec > 0 && ([0, 1] as const).some(f => fewLeft(f, this.men, this.troopPools, LAST_FEW));
    }

    /** 乱斗解说用的战况快照（势力名、城名由 MeleeNarrator 补）；没在打就是 null */
    public getMeleeLive(): Omit<MeleeLive, 'names' | 'city'> & { cityId: string | null } | null {
        const troops = this.tournament ? null : this.getLiveTroops(), initial = this.getInitialTroops();
        if (!troops || !initial) return null;
        const sky = queryWeatherAt(this.getTacticalWeatherContext()), relay = this.relay;
        const engines: [number, number] = [0, 0];
        for (const m of this.men) if (m.hp > 0 && m.siegeW) engines[m.f]++;
        return {
            key: `land${this.battleSeq}`,
            sea: false,
            cityId: this.battleType === 'siege' ? this.defenderCityId : null,
            mine: this.followedOnDefenderSide ? 1 : 0,
            deployLeft: this.getDeployRemainingSec() / GameConfig.COMBAT.SCENE13_TIME_SCALE,
            blooded: this.lastKillSec > 0,
            over: this.over || !this.active,
            closing: this.isClosing(),
            troops: [troops.attacker, troops.defender],
            initial: [initial.attacker, initial.defender],
            factionIds: [this.displayFaction(0) || null, this.displayFaction(1) || null],
            lead: [...this.sideGeneralId],
            lineup: this.relayNames ?? [this.sideGeneralId[0] ? [this.sideGeneralId[0]] : [], this.sideGeneralId[1] ? [this.sideGeneralId[1]] : []],
            out: relay ? [...relay.waveOut] : [1, 1],
            fallen: relay ? [[...relay.fallen[0]], [...relay.fallen[1]]] : [[], []],
            risen: relay ? [[...relay.risen[0]], [...relay.risen[1]]] : [[], []],
            gate: this.battleType === 'siege' && !!this.deCity && this.isDefenderGateDestroyed(),
            casts: [...this.skillCastSeq],
            lastSix: [...this.lastCastSkill],
            lastSkill: [...this.lastCastSkillName],
            weather: sky && sky.strength >= 0.3 ? sky.kind : null,
            rows: this.commentaryRows(),
            engines,
            viewers: this.viewerSquadsLive(),
            report: fieldReport(this, this.legionTally),
        };
    }

    /** 双方已上阵的观众兵：谁的、斩敌多少、还剩多少人 */
    private viewerSquadsLive(): TournamentLive['viewers'] {
        const alive = new Map<ViewerTroop, number>();
        for (const m of this.men) if (m.vt && m.hp > 0) alive.set(m.vt, (alive.get(m.vt) ?? 0) + m.pop * this.troopsPerSprite);
        return (this.viewerAid?.squads ?? [[], []]).map(q => q.map(v => ({ who: v.viewer, kills: v.kills, men: alive.get(v) ?? 0 }))) as TournamentLive['viewers'];
    }

    /** 观众现在发弹幕能不能出兵：open＝正在打；over＝刚打完；null＝没在打，或这一仗不收援兵 */
    public viewerBattle(): 'open' | 'over' | null {
        if (!this.viewerAid) return null;
        if (this.active) return this.over ? 'over' : 'open';
        return this.lingering && !this.tournament ? 'over' : null;
    }

    /** 晋级赛解说用的战况快照；不是晋级赛、没在打就是 null */
    public getTournamentLive(): TournamentLive | null {
        const t = this.tournament, troops = this.active ? this.getLiveTroops() : null;
        if (!t || !troops) return null;
        this.refreshTournamentBreach();
        const sky = queryWeatherAt(this.getTacticalWeatherContext());
        const siege: [number, number] = [0, 0];
        for (const m of this.men) if (m.hp > 0 && m.siegeW) siege[m.f]++;
        const inside = ([0, 1] as const).map((f) => {
            const n = [0, 0, 0];
            for (const m of this.tournamentIntruders(f)) if (!m.siegeW) n[this.tournamentRingOf(f, m.x, m.y)] += m.pop * this.troopsPerSprite;
            return n;
        }) as [number[], number[]];
        const rows = this.commentaryRows();
        return {
            weather: sky && sky.strength >= 0.3 ? sky.kind : null,
            rows, inside, siege,
            viewers: this.viewerSquadsLive(),
            deployLeft: this.getDeployRemainingSec() / GameConfig.COMBAT.SCENE13_TIME_SCALE,
            remainingSec: this.getRemainingSec(),
            blooded: this.lastKillSec > 0,
            over: this.over,
            closing: this.isClosing(),
            troops: [troops.attacker, troops.defender],
            generalId: [...this.sideGeneralId],
            out: [...t.waveOut],
            fallen: [[...t.fallen[0]], [...t.fallen[1]]],
            sentry: [t.sentries[0] > 0, t.sentries[1] > 0],
            breach: [[...this.tournamentBreach[0]], [...this.tournamentBreach[1]]],
            casts: [...this.skillCastSeq],
            lastSix: [...this.lastCastSkill],
            lastSkill: [...this.lastCastSkillName],
        };
    }

    /** 玩家在战术模式内临阵晋升（如斥候→探马）时，当场刷新指挥编队与直播技能范围 */
    public syncPlayerRankFromHero(control: Scene13PlayerSetup['control'], unitKey: string | null): void {
        if (!this.active || !this.playerSetup) return;
        this.playerSetup.control = control;
        if (unitKey) this.playerSetup.unitKey = unitKey;
        this.rebuildPlayerCtlLanes(this.playerSetup);
    }

    /** 见 scene13/Scene13PlayerUnits.ts */
    rebuildPlayerCtlLanes(setup: Scene13PlayerSetup): void { rebuildPlayerCtlLanes.call(this, setup); }

    /** 键盘移动：屏幕方向 → 逻辑方向（左右对调时 x 取反） */
    public setHeroInput(v: { dx: number; dy: number } | null): void {
        this.heroInput = v;
        // 松手 = 玩家交还控制权：作废还没走完的点地面那道令，让他回本队队形
        if (!v) this.heroClickOrder = null;
        if (!v && this.heroMan && this.heroMan.hp > 0) { this.heroMan.tx = this.heroMan.x; this.heroMan.ty = this.heroMan.y; }
    }

    /** 见 scene13/Scene13PlayerUnits.ts */
    public setHeroMoveToScreen(x: number, y: number): void { setHeroMoveToScreen.call(this, x, y); }

    /** 点地面令的最近距离记录与「没进展」秒数：走不到（被墙 / 地物挡住、点在不可达处）的令超时作废，见 step 里的 HERO_CLICK_STALL_SEC */
    heroClickBest = Infinity;
    heroClickStallT = 0;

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

    /** 本场时限（秒）：常规/乱斗 10 分钟（2026-12-30 主人令）；晋级赛 15 分钟；到点按剩余兵力判 */
    private battleLimitSec(): number {
        return this.tournament ? TOURNAMENT_LIMIT_SEC : BATTLE_LIMIT_SEC;
    }

    /** 战术模式倒计时剩余秒数（供玩家面板实时展示） */
    public getRemainingSec(): number {
        return Math.max(0, Math.ceil(this.battleLimitSec() - this.battleSec));
    }

    /** 玩家落点（屏幕坐标，含对调）；HUD/镜头用 */
    public getHeroScreenPos(): { x: number; y: number } | null {
        const m = this.heroMan;
        if (!m || m.hp <= 0) return null;
        const W = this.canvas?.width ?? window.innerWidth;
        const H = this.canvas?.height ?? window.innerHeight;
        return { x: W / 2 + this.tacticalPanX + (m.x - this.worldCX) * this.tacticalZoom, y: H / 2 + this.tacticalPanY + (m.y - this.worldCY) * this.tacticalZoom };
    }

    /** 见 scene13/Scene13PlayerUnits.ts */
    private setupPlayerUnits(init: Scene13WarInit): void { setupPlayerUnits.call(this, init); }

    /** 见 scene13/Scene13PlayerUnits.ts */
    private stepHeroInput(m: WarMan, dt: number): boolean { return stepHeroInput.call(this, m, dt); }

    /**
     * 有人被打到 0 血的唯一出口：玩家落马 → 回本方边缘重整（不留尸、不算兵力）；
     * 其余照常留尸/溃逃，并给玩家（本人或受控编队）记功。
     * `killer === null` = 计策折损（【败】等，不是任何单位砍死的）——不留计功，也绝不能记到受害者一方头上。
     */
    onManKilled(victim: WarMan, killer: WarMan | null): void {
        if (victim.hero) {
            this.heroDown(victim);
            return;
        }
        this.pushCorpse(victim);
        this.legionTally.kill(killer?.tally, victim.tally, Math.max(1, victim.pop));
        if (killer?.vt && killer.f === killer.vt.side) killer.vt.kills += Math.round(Math.max(1, victim.pop) * this.troopsPerSprite);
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
                    anchor,
                    kills: this.playerKills,
                    targets: [],
                    points: [],
                });
            }
        }
    }

    /** 乱入者、维序者的最大血量：同兵模基数 + 当场科技/军团血量修正，再 ×HERO_HP_MULT。出生、重整、血条与 HUD 只走这里。 */
    public heroMaxHp(key: string, f: number): number {
        return Math.max(1, Math.round(this.statsFor(key, f, true).hp * HERO_HP_MULT));
    }

    unitHasFrenzy(m: WarMan): boolean { return this.skillFrenzyTimer[m.f] > 0; }
    private unitHasShield(m: WarMan): boolean { return this.skillShieldTimer[m.f] > 0; }
    private frenzyDmgMul(m: WarMan): number {
        if (this.skillFrenzyTimer[m.f] <= 0) return 1;
        return this.tournament ? this.skillFrenzyDmg[m.f] : SKILL_FRENZY_DMG;
    }
    private frenzyAtkSpdMul(m: WarMan): number {
        if (this.skillFrenzyTimer[m.f] <= 0) return 1;
        return this.tournament ? TOURNAMENT_SIX.frenzy : SKILL_FRENZY_ATKSPD;
    }
    /** 【胜】受伤倍率；【并】倒戈后 3 秒内无敌（0） */
    shieldTakenMul(m: WarMan): number {
        if ((m.defectInvulnTimer ?? 0) > 0) return 0;
        return this.skillShieldTimer[m.f] > 0 ? SKILL_SHIELD_TAKEN : 1;
    }
    unitHasPanic(m: WarMan): boolean {
        return ((this.skillPanicTimer?.[m.f] ?? 0) > 0 || (m.playerPanicTimer ?? 0) > 0) && !m.hero && !m.siegeW;
    }
    /** 是否为英雄级法术单位（兼并战计招降：士兵混乱无血后不死，改阵营并满血） */
    private isHeroCaster(m: WarMan): boolean {
        return CASTER_TYPES.has(m.key) && (!!m.hero || !BASIC_CASTER_TYPES.has(m.key));
    }
    /** 这个兵放倒时倒不倒戈：每人只掷一次（乱阵中每帧都会来问，现掷就成了必倒戈） */
    private casterTurns(m: WarMan): boolean {
        return m.casterTurns ??= Math.random() < CASTER_CONVERT_CHANCE;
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
        m.casterTurns = undefined;
        m.defectInvulnTimer = SKILL_DEFECT_INVULN_SEC;
        const myLanes = this.spawns.filter((sp) => sp.f === newF && !sp.playerElite);
        if (myLanes.length > 0) {
            const nl = myLanes.reduce<typeof myLanes[number] | null>((best, sp) =>
                (!best || (sp.x - m.x) ** 2 + (sp.y - m.y) ** 2 < (best.x - m.x) ** 2 + (best.y - m.y) ** 2) ? sp : best, null);
            if (nl) joinSquadNear(this, m, nl.lane);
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

    /** 见 scene13/Scene13PlayerUnits.ts */
    heroDown(m: WarMan): void { heroDown.call(this, m); }

    /** 🔴 [2026-09-09 主人定] 阵亡 10 秒后复活：在本方后方重生并重置满血 */
    /**
     * 🔴 [2026-10-30 主人令「把玩家的行为方式和普通士兵用一个逻辑，视为普通兵的行为」]
     * 普通士兵与本队同生共死，而乱入者/维序者不死/会复活：当原属分队在场普通兵全灭（或下一批在别处出来、相隔千里）时，
     * 自动将其并入离自己最近、仍有在场普通兵存活的本方分队（同步 lane 与排阵槽位 dep/slotY），始终作为普通队员随队行动。
     */
    private syncHeroToLiveSquad(): void {
        this.syncRepToLiveSquad(this.heroMan, true);
        this.syncRepToLiveSquad(this.keeperMan, false);
    }

    /** 见 scene13/Scene13PlayerUnits.ts */
    syncRepToLiveSquad(m: WarMan | null, isPlayer: boolean): void { syncRepToLiveSquad.call(this, m, isPlayer); }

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

    /** 见 scene13/Scene13PlayerUnits.ts */
    private respawnRepUnit(m: WarMan, isPlayer: boolean): void { respawnRepUnit.call(this, m, isPlayer); }

    private keepHeroWithTroops(): void {
        this.heroStranded = this.keepRepWithTroops(this.heroMan, true);
        this.keeperStranded = this.keepRepWithTroops(this.keeperMan, false);
    }

    /** 见 scene13/Scene13PlayerUnits.ts */
    private keepRepWithTroops(m: WarMan | null, isPlayer: boolean): boolean { return keepRepWithTroops.call(this, m, isPlayer); }

    /**
     * 🔴 [2026-10-26 主人令「缩放时保持画面中心」] 改缩放倍率并等比改平移：平移是屏幕像素，
     *    画面中心世界点 = worldC − pan/zoom，只改 zoom 不改 pan 画面中心就会漂走。滚轮与面板滑条都走这里。
     *    倍率归自动导播管，手动缩放和拖拽一样接管 9 秒，否则马上被拉回去。
     */
    public setTacticalZoomKeepCenter(nextZoom: number): void {
        this.userInteractingTimer = 9;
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
    /** 整张战场（逻辑像素宽高） */
    fieldSize(): [number, number] {
        const nGrid = this.groundLayerGL?.data?.width ?? 120;
        return [Math.max(TAC_MAP_HALF_W * 2, nGrid * TAC_TILE_W), Math.max(TAC_MAP_HALF_H * 2, nGrid * TAC_TILE_H)];
    }
    /** 最远拉到整张地图铺满画面，不露边。开局远景、滚轮和顶栏共用。 */
    get tacticalMinZoom(): number {
        if (!this.canvas) return 1;
        const [mapW, mapH] = this.fieldSize();
        return Math.max(0.1, this.canvas.width / mapW, this.canvas.height / mapH);
    }

    /**
     * 自动运镜，所有战术战斗同一套（规矩见 TournamentCamera）。
     * 🔴 [2026-12-28 主人令「开局的运镜没有了，怎么战术模式和晋级赛不一致呢。请统一」]
     */
    private updateCamera(dt: number): void {
        if (!this.canvas) return;
        const camera = this.camera;
        const seconds = Math.min(0.1, dt / GameConfig.COMBAT.SCENE13_TIME_SCALE);
        if (this.userInteractingTimer > 0 && !this.finale.fallen && !this.finale.dying) {
            this.userInteractingTimer = Math.max(0, this.userInteractingTimer - seconds);
            camera.release();
        } else {
            camera.update(this, seconds, this.lingering);
        }
        if (this.tournament) audioManager.setCommentaryShot(camera.shot);
        this.clampTacticalPan();
    }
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
    clampTacticalPan(): void {
        const cv = this.canvas;
        if (!cv) { this.tacticalPanX = 0; this.tacticalPanY = 0; return; }
        const [mapW, mapH] = this.fieldSize();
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
            this.setTacticalZoomKeepCenter(Math.max(this.tacticalMinZoom, Math.min(2.5, nextZoom)));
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
    public getLiveTroops(): { attacker: number; defender: number; attackerField: number; defenderField: number } | null {
        // 🔴 残局待命（active=false、lingering=true）也必须继续供数，否则战斗一结束
        //    面板会瞬间掉回引擎那套冻结数值 —— 观感就是「数字突然换了个来源」（主人 2026-08-12 实锤）。
        if (!this.active && !this.lingering) return null;
        // 🔴 按人口加权：象/车 1 精灵 = 2 个兵额、炮 = 3。不加权的话象类文化的兵力会凭空缩水。
        const n = [0, 0];
        for (const sp of this.troopPools) n[sp.f] += Math.max(0, sp.pool) * sp.pop;
        // 🔴 [2026-12-31 主人「找个地方可以显示双方上场兵力」] 场上的兵单独报一份
        const field = [0, 0];
        for (const m of this.men) if (m.hp > 0) field[m.f] += m.pop;
        const troops = (v: number): number => Math.round(v * this.troopsPerSprite);
        return { attacker: troops(n[0] + field[0]), defender: troops(n[1] + field[1]), attackerField: troops(field[0]), defenderField: troops(field[1]) };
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
        // 玩家与普通同兵模士兵分缓存；两者基数相同，血量加倍在 heroMaxHp 里另乘。
        const cacheKey = playerHero ? `player:${key}` : key;
        let v = this.techStats[f].get(cacheKey);
        if (!v) {
            const current = WAR_TYPES[key] ?? WAR_TYPES.light_infantry;
            // 🔴 [2026-11-07 主人定] 乱入者与维序者都是其中一名士兵，属性同兵模；唯一例外是血量 ×2（2026-12-25 主人令，见 HERO_HP_MULT）。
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
            v = weatherStats(key, v, this.landWx);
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
        // 战术模式严格按参战方所属 69 文化曲池播放背景音乐
        // 🔴 [2026-12-25 主人「把背景音乐和地形底图都用守方的」] 晋级赛守方是主场，配乐与地形（见下面 tourHomeCulture）同取守方文化
        const pickDefenderBgm = !!init.tournamentLineups || !!init.followedOnDefenderSide;
        const tacGid = pickDefenderBgm
            ? (init.tournamentLineups?.[1][0]?.generalId || init.defenderGeneralId || (init.defenderFactionId ? getFactionGeneral(init.defenderFactionId)?.generalId : undefined))
            : (init.attackerGeneralId || (init.attackerFactionId ? getFactionGeneral(init.attackerFactionId)?.generalId : undefined));
        const tacCulture = (tacGid ? getGeneralCulture(tacGid) : undefined)
            || (pickDefenderBgm ? (init.defenderRegion ?? init.attackerRegion) : (init.attackerRegion ?? init.defenderRegion));
        audioManager.enterScene13Bgm(tacCulture);
        this.active = true;
        this.lingering = false;
        this.over = false;
        this.spawns = [];
        this.legionTally = new LegionTally();
        this.tallyTitle = [init.title, init.tournamentNames?.join('对')].filter(Boolean).join('　');
        this.camera = new TournamentCamera(init.tournamentLineups ? undefined : init.followedOnDefenderSide ? 1 : 0);
        this.finale = new TournamentFinale();
        this.tournament = init.tournamentLineups ? {
            pools: [],
            reserves: [[], []],
            gates: rollTournamentGates(Math.max(init.tournamentLineups[0].length, init.tournamentLineups[1].length)),
            waveOut: [1, 1],
            heirs: [[], []],
            standing: [new Set(), new Set()],
            fallen: [[], []],
            sentries: [0, 0],
            cultures: [0, 1].map((f) => {
                const lead = init.tournamentLineups![f][0];
                const fid = lead?.factionId ?? (f === 0 ? init.attackerFactionId : init.defenderFactionId);
                return getGeneralCulture(lead?.generalId) ?? (fid ? getFactionCultureAt(fid, this.techYear) : null) ?? '';
            }) as [string, string],
        } : null;
        this.viewerAid = init.viewerAid ? { squads: [[], []], lines: [] } : null;
        this.siegeBlasts = [0, 1].map(() => ({ gid: null, used: [], nextSec: 0 }));
        this.battleSeq++;
        this.followedOnDefenderSide = !!init.followedOnDefenderSide;
        this.relayNames = init.relayLineups
            ? (init.relayLineups.map((l) => l.flatMap((w) => w.generalId ? [w.generalId] : [])) as [string[], string[]])
            : null;
        // 🔴 [2026-12-30 主人「只要一种逻辑的战斗方式」「主将队打光了，武将就要下阵」] 没有接力名单的（史实战役等）按双方各一员走同一套
        const solo = (gid: string | null | undefined): LineupGeneral[] => gid?.trim() ? [{ generalId: gid.trim() }] : [];
        const relayLineups: Scene13WarInit['relayLineups'] = init.tournamentLineups ? undefined : init.relayLineups ?? [solo(init.attackerGeneralId), solo(init.defenderGeneralId)];
        this.relay = relayLineups ? {
            pools: [],
            reserves: [[], []],
            waveOut: [1, 1],
            heirs: [[], []],
            standing: [new Set(), new Set()],
            fallen: [[], []],
            risen: [[], []],
        } : null;
        this.repTagNames = init.tournamentNames ? [init.tournamentNames[0], init.tournamentNames[1]] : null;
        this.men = [];
        this.corpses = [];
        this.fleers = [];
        this.arrows = [];
        this.slashes = [];
        this.sparks = [];
        this.gunSmokes = [];
        this.battleDust = [];
        this.clashDust = [];
        this.fireSmoke = [];
        this.crewUnitCache = ['', ''];
        this.fxs = [];
        this.skillVfx = [];
        this.fallenFlags = [];
        this.clouds = [];
        this.corpseGround.clear();
        this.scarGround.clear();
        this.restoreStrategyMap();
        this.cancelCanvasFade();    // 上一场的淡出还没走完就开新一场：画布回到满不透明、正常大小
        this.flushPanelRestore();   // 上一场延后的面板还原先做掉，再让下面的 onEnter 记「进场前状态」
        // [2026-08-16 修·进 13 闪旧尸体] 主画布同步清空：stop 只隐藏 canvas 不清内容，
        // start 后素材加载期 pending>0 → tick 不 render，会把上一场最后一帧（含尸体）亮出来。
        if (this.ctx && this.canvas) this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.tacticalZoom = 1.0;
        this.tacticalPanX = 0; this.tacticalPanY = 0;
        this.userInteractingTimer = 0;
        this.useGroundGL = false;
        if (this.glCanvas) this.glCanvas.style.display = 'none';
        this.clearDeCity();
        this.preserveCompletedBank();
        const nextFaction: [string, string] = [init.attackerFactionId ?? '', init.defenderFactionId ?? ''];
        // 🔴 [2026-10-26] 染色缓存按**显示势力**分（panshu 占位侧按主将势力染色，见 displayFaction）：
        //    两场不同的「同势力内战」引擎势力都是 panshu，只按引擎势力做 key 会复用上一场的错色素材。
        const shown = [
            this.resolveDisplayFaction(nextFaction[0], init.attackerGeneralId),
            this.resolveDisplayFaction(nextFaction[1], init.defenderGeneralId),
        ];
        // 所有战术战斗共用反差色：乱入者一方保留本色，撞色时对手换（不看攻守；无乱入者时默认攻方保留本色）。
        const keptSide: 0 | 1 = this.followedOnDefenderSide ? 1 : 0;
        const awaySide: 0 | 1 = keptSide === 0 ? 1 : 0;
        this.contrastSide = awaySide;
        const colors = shown.map(id => FactionTintSystem.getTintHex(id) ?? HISTORICAL_FACTION_COLORS[id] ?? '');
        this.contrastColor = contrastColorFor(colors[keptSide], colors[awaySide]);
        if (this.contrastColor) {
            shown[awaySide] = paintId(shown[awaySide], this.contrastColor);
            void CityAssetManager.dyeFactionFlagNow(shown[awaySide]).catch(e => console.error('[Scene13War] 反差色旗没染出来', e));
        }
        const bankCacheKey = shown.join('|');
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
        this.laneFightAt.clear();
        this.regroup = [null, null];
        this.regroupState = [newRegroupState(), newRegroupState()];
        this.flankPlans.clear();
        this.squadSeq = 0;
        this.squadAt = 0;
        this.flankAt = 0;
        this.backRow = [[], []];
        this.battleSpeed = 1;
        this.effSpeed = 1;
        this.lastKillSec = 0;
        this.stallReported = false;
        this.assetsReadyOnce = false;
        this.groundLoading = false;
        this.diagAssetsReady = false;   // 每一场都重新记录 assetsReady，不能只保留页面首场的时间
        this.enemyCen = [null, null];
        this.gm = new Map();
        this.gr = new Map();
        this.gs = new Map();
        this.grNot = [new Map(), new Map()];
        this.grSideVer = -1;
        this.laneTargets.clear();
        this.laneSwitchAt.clear();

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
        this.defenderPassRoadDir = init.defenderPassRoadDir ?? null;
        this.passGate = null;
        this.gateShape = null;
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
        this.pendingWallFalls = [];
        // [2026-08-31] 本地名将加成已删（名将/精锐都走八环唯一通道，见 dmgVs 上方说明）。
        // [军事科技] 双方文化区 + 年份来源 + 分表重置（新一场战斗按当前年份重算，不沿用旧缓存）
        // 🔴 [2026-08-19] 双方兜底同为 CENTRAL：上游 GameAppCombatHooks 已按战场坐标兜过一次，
        //    这层只防 init 缺字段。绝不能像原来那样守方兜 'STEPPE' —— 攻守用两套不同的兜底，
        //    会让「同一文化区互攻」在面板上显示成两份完全不同的科技表（主人 2026-08-19 报障）。
        this.sideCulture = [init.attackerRegion || 'CENTRAL', init.defenderRegion || 'CENTRAL'];
        // 🔴 [2026-11-19 主人令「和历史模式同步」] 科技年份按**本场战斗年**（历史模式＝编年史当年；即时战斗经典战＝史实战役年）：
        //    即时战斗的日历一直停在开局年（QuickBattle 只暂停时间系统、不拨年份），原来会拿 -550 年的古典科技算公元后的仗。
        //    没给战斗年（晋级赛、无史实的对局）才退回时间系统年份。
        this.flagYear = typeof init.battleYear === 'number' && Number.isFinite(init.battleYear) ? init.battleYear : undefined;
        this.techYearGetter = this.flagYear !== undefined
            ? () => init.battleYear as number
            : (init.getYear ?? null);
        this.techYear = this.techYearGetter?.() ?? GameConfig.TIME.TIMELINE_START_YEAR;
        this.landWx = CLEAR_LAND_WEATHER;
        this.landWxT = 0;
        this.techStats = [new Map(), new Map()];
        this.techListYear = Number.NaN;
        this.techListCache = null;
        this.batchCd = 0;
        this.deployT = DEPLOY_SECS;
        this.marching = true;    // 待命结束后进入列阵推进（见 MARCH_REL）
        this.meleeContactCount = 0;      // 每场重置：下一场重新等近战接上才起循环音景
        this.fightingCount = 0;
        this.engagedQuietSec = MELEE_QUIET_SEC;   // 每场重置：接战前不放武将技
        this.meleeQuietSec = 0;
        this.contactSfxOn = false;
        this.rangedShotSecs.length = 0;
        this.rangedStormAt = -Infinity;
        this.adv = [0, 0];
        this.waveMarch = [false, false];
        this.closeOrders = [];
        this.closeAt = 0;
        this.batchSeq = [0, 0];
        this.marchNearSince = [-1, -1, -1];
        this.centerLat = init.centerLat;
        this.centerLng = init.centerLng;
        // 🔴 [2026-11-19 主人定] 1 模=10 兵，单方同屏 1000
        this.sideCap = SIDE_CAP;
        this.trigger = TRIGGER;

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

            // 按来向选四角。野战两军占对角，攻城战的守城据点仍在正中。
            if (this.battleType === 'siege') {
                const rec: any = this.defenderCityRecord();
                this.passGate = this.defenderCityType === 'pass' ? passGateOf(this.defenderCityId) : null;
                if (this.passGate) this.defenderPassRoadDir = this.passGate.axis === 'a' ? 'se' : 'sw';
                else if (this.defenderCityType === 'pass' && !this.defenderPassRoadDir) {
                    this.defenderPassRoadDir = PASS_VALLEY_DIRS_8[Math.floor(Math.random() * PASS_VALLEY_DIRS_8.length)];
                }
                const city: any = rec
                    ? { ...rec, latitude: rec.latitude ?? rec.lat, longitude: rec.longitude ?? rec.lng, type: this.defenderCityType ?? rec.type }
                    : { id: this.defenderCityId || 'siege_city', name: '城池', type: this.defenderCityType || 'medium_city', region: init.defenderRegion || 'CENTRAL', factionId: init.defenderFactionId ?? null, latitude: init.defenderCityLat ?? init.centerLat ?? 30, longitude: init.defenderCityLng ?? init.centerLng ?? 110 };
                // 战术攻城战守方据点同步生成 DE 建筑栈，确保 initWar 立即就绪，彻底避免异步延迟导致 fallback 进旧 13 左右布阵与残垣旧墙
                // 🔴 [2026-10-11 主人令「你先把所有都改为1.0」] 走 **DE 原生像素**版：件表按素材原生像素
                //    逐类（建筑）/逐件（墙·门·垛·箭塔）定宽；尺寸来自构建期常量表 `DE_SPRITE_BOX_W`，**同步可取**。
                //    必须是同步的：异步会让城池件表晚于「出兵口布阵」就绪 ⇒ 八方向出兵整支落到旧 13 回退阵型
                //    （实测八个方向基座恒为 512,450）。战略地图那条路不传原生表，一个像素不动。
                this.deCity = (city && !this.deCampaignMapId)
                    ? strategicCityHtmlNative(city, { battleYear: init.battleYear })
                    : null;
                this.environmentPlan = null;   // 有没有水源要到后面才算，先按有护城河给两军留地
                this.deCityCenter = { x: this.worldCX, y: this.worldCY - TAC_TILE_H / 2 };   // 墙圈的圈心比城心低半格，正落在地图中央
            }
            {
                const centerLat = init.centerLat ?? 30;
                const centerLng = init.centerLng ?? 110;
                const attFromLat = init.attackerFromLat ?? centerLat;
                const attFromLng = init.attackerFromLng ?? (centerLng - 1);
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
                    let attSX: number, attSY: number, defSX: number, defSY: number;
                    if (this.tournament) {
                        // 势力晋级赛：1 队出左要塞、2 队出右要塞朝中场的两座门，左右镜像、水平对阵；
                        // 每批走上门还是下门、门外落点，开局时双方各自随机抽定（见 rollTournamentGates / tournamentWaveTurn）。
                        const [att, def] = [this.tournament.gates[0][0], this.tournament.gates[1][0]];
                        attSX = this.worldCX + att.x;
                        attSY = this.worldCY + att.y;
                        defSX = this.worldCX + def.x;
                        defSY = this.worldCY + def.y;
                    } else {
                        // 井陉专属地图的绵蔓水在西侧，汉军居左背水，赵军居右。
                        const westEast = init.battleEventId === 'chron:evt_0373';
                        const plan = planSpawns({
                            center: planCenter,
                            attackerFrom: westEast
                                ? { lat: planCenter.lat, lng: planCenter.lng - 0.1 }
                                : { lat: attFromLat, lng: attFromLng },
                            defenderFrom: westEast
                                ? { lat: planCenter.lat, lng: planCenter.lng + 0.1 }
                                : defFromLat != null && defFromLng != null ? { lat: defFromLat, lng: defFromLng } : null,
                            battleType: this.deCity ? 'siege' : 'field',
                        });
                        // 🔴 [2026-10-11 AA 把底图改为「16:9 满铺矩形」(每格 64×32、中心 (60,60))] 出兵基座同步换矩形映射，
                        //    否则出兵口仍按旧等距菱形落位 ⇒ 位置错、uFwd/uSide 跟着歪（主人「重新整理出兵口位置」）。
                        //    🔴 [2026-10-12] 每格 64×32 → TAC_TILE_W×TAC_TILE_H（96×48，与 spawnPlan.cellFromOffset 同步）
                        const come = (plan.attacker.deg ?? 0) * Math.PI / 180, east = Math.sin(come), north = Math.cos(come);
                        // 横屏左右更宽，只有几乎正北、正南来的才从上下进场
                        this.siegeFrom = Math.abs(east) < 0.38 ? { x: 0, y: -Math.sign(north) } : { x: Math.sign(east), y: 0 };
                        attSX = this.worldCX + (plan.attacker.x - 60) * TAC_TILE_W;
                        attSY = this.worldCY + (plan.attacker.y - 60) * TAC_TILE_H;
                        defSX = this.worldCX + (plan.defender.x - 60) * TAC_TILE_W;
                        defSY = this.worldCY + (plan.defender.y - 60) * TAC_TILE_H;
                    }
                    this.spawnBases = [{ x: attSX, y: attSY }, { x: defSX, y: defSY }];
                    const fwdDx = defSX - attSX, fwdDy = defSY - attSY;
                    const fwdLen = Math.hypot(fwdDx, fwdDy) || 1;
                    const uFwd0 = { x: fwdDx / fwdLen, y: fwdDy / fwdLen };
                    const uSide0 = { x: -uFwd0.y, y: uFwd0.x };
                    const uFwd1 = { x: -uFwd0.x, y: -uFwd0.y };
                    const uSide1 = { x: -uSide0.x, y: -uSide0.y };
                    this.advanceVec = [uFwd0, uFwd1];
                    this.sideVec = [uSide0, uSide1];
                    // 晋级赛双方首批可能一上一下：朝向固定为水平对阵，不随首批落点斜过去
                    if (this.tournament) {
                        this.advanceVec = [{ x: 1, y: 0 }, { x: -1, y: 0 }];
                        this.sideVec = [{ x: 0, y: 1 }, { x: 0, y: -1 }];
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

            const lineups: Scene13WarInit['relayLineups'] = init.tournamentLineups ?? relayLineups;
            // 文明队五将可能出自不同势力：每批按领兵武将自己的势力取编制
            const deployments = lineups ? sides.flatMap(side => !lineups[side.f].length ? [side] : lineups[side.f].map(({ generalId, factionId }) => ({
                ...side, factionId: factionId ?? side.factionId, generalId, troops: this.tournament ? WAVE_TROOPS : side.troops, hasElite: !!this.relay || !!getGeneralEliteConfig(generalId),   // 每员武将都有一支主将队，没有精锐的也有，不然没法判他败阵
            }))) : sides;
            const formationJobs: { ports: WarSpawn[]; keys: string[]; mode: FormationMode }[] = [];
            for (const side of deployments) {
                const head = lineups?.[side.f][0]?.generalId;   // 本方头一员；没有武将的一方是 undefined
                const lanes = this.slotsOf(side.region, side.factionId, side.generalId, side.hasElite, side.f);
                const n = lanes.length;
                const mode = this.formationModeOf(side.region, side.factionId, side.generalId, side.f);
                // 🔴 前中后固定（主人 2026-08-15 定）：不再随机换序，出兵口顺序 = 编制槽位展开序
                //    （鱼鳞 步骑弓 / 三角 近战+远程+近战 / 雁行 远程+近战+远程）。
                const lanes2 = lanes;
                // 兵力按总量平分到各口（1 精灵 = 本场 troopsPerSprite 兵；口少的一边每口出得快）
                const poolPer = Math.max(1, Math.round(side.troops / this.troopsPerSprite / n));
                // 乱斗：全军的兵先记在头一员名下，各员的出兵口备齐后再平均分（见下面的 sharePool）
                const waiting = !!this.relay && !!head && side.generalId !== head;
                // 晋级赛第二批起，出兵口按开局抽定的上门/下门与落点（见 tournamentWaveTurn）
                const wave = lineups ? lineups[side.f].findIndex(g => g.generalId === side.generalId) : 0;
                // 🔴 [2026-12-21 主人令「前四批保持原有出兵口，第五批出现在城中心…使用警戒模式」] 第五批在自家要塞城中心列阵（阵距收拢一半，落点见 tournamentSentrySpot）
                const sentry = !!this.tournament && wave === 4;
                const turn = sentry
                    ? { base: this.tournamentFortCenter(side.f), fwd: this.advanceVec[side.f], side: this.sideVec[side.f] }
                    : this.tournament && wave > 0 ? this.tournamentWaveTurn(side.f, wave) : undefined;
                const ports: WarSpawn[] = [];
                const tally = this.tallyLegion(side.f, side.factionId, side.generalId);
                lanes2.forEach((lane, idx) => {
                    const key = lane.key;
                    this.ensureType(key, side.f);
                    if (this.statsFor(key, side.f).rng > 65) this.ensureProj(PROJ_TYPE[key] ?? 'PROJ_ARROW');
                    if (FIRE_LANCER_TYPES.has(key)) this.ensureProj('PROJ_SHOT');   // 火矛手充能喷火用
                    let x: number, y: number;
                    let outFwd: number | undefined, outSide: number | undefined;
                    // 阵位要等分完兵、知道队有多深才排得出，见 layoutFormation；这里只先放在阵心
                    {
                        const base = turn?.base ?? this.spawnBases[side.f];
                        x = base.x;
                        y = base.y;
                        // 攻城战守方：口的坐标挂在城内建筑上（玩家复活、技能增兵用）；整批出兵走城外两处、城心一处，见 spawnTick
                        if (this.deCity && side.f === 1) {
                            outFwd = 0; outSide = 0;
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
                    ports.push({
                        f: side.f, key, x, y,
                        // 人口折算：象/车 2、炮 3 → 精灵数按比例减少，单个精灵代表的兵额同比增加，总兵力守恒
                        pool: waiting ? 0 : Math.max(1, Math.round(poolPer / popCostOf(key))),
                        pop: popCostOf(key),
                        spawned: 0,
                        slotN: 0,
                        lane: lineups ? side.f * SIDE_LANES + idx : this.spawns.length + idx,
                        row: 0,
                        commander: idx >= 9,
                        leads: lineups && idx >= 9 ? side.generalId ?? undefined : undefined,
                        outFwd, outSide, turn, sentry: sentry || undefined, tally,
                    });
                });
                formationJobs.push({ ports, keys: lanes2.map(l => l.key), mode });
                const lu = this.lineup;
                if (lu) {
                    if (this.tournament) {
                        // 多人口单位逐队取整后，余数归入单人口队，保证每将恰好一万兵。
                        const remainder = WAVE_TROOPS / this.troopsPerSprite - ports.reduce((n, p) => n + p.pool * p.pop, 0);
                        if (remainder) ports.find(p => p.pop === 1)!.pool += remainder;
                    }
                    lu.pools.push(...ports);
                    if (side.generalId && head && side.generalId !== head) {
                        lu.reserves[side.f].push({ generalId: side.generalId, ports });
                        continue;
                    }
                }
                this.spawns.push(...ports);
            }
            if (!this.tournament) for (const f of [0, 1] as const) {
                const waves = this.portWaves(f);
                sharePool(waves, this.sideCap / SIDE_LANES, [], this.sideCap);
                if (this.relay && this.relay.reserves[f].length) {
                    const total = waves.reduce((n, w) => n + poolPop(w), 0);
                    const sched = planGeneralWaves(waves.length, waveCountOf(total, this.sideCap));
                    this.relay.reserves[f].forEach((r, i) => { r.deployWave = sched[i + 1]; });
                }
            }
            // 分兵后的实际池子出来了，按实际队宽队深排阵
            for (const job of formationJobs) this.layoutFormation(job.ports, job.keys, job.mode);
            if (this.deCity) this.planSiegeSites();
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
            if (!laneOk(laneCount[0]) || !laneOk(laneCount[1])) {
                console.warn(
                    `⚠️ [Scene13War] 编队数铁律被破坏：攻方 ${laneCount[0]} 口 / 守方 ${laneCount[1]} 口，`
                    + `应为 ${SIDE_LANES} 口（编制 9 + 主将队 1），无将的一方 ${SIDE_LANES - 1} 口。`,
                );
            }

            // 开局总兵力存档（精灵），供 getInitialTroops 回写战斗面板演出进度用
            this.corpseTurn = [false, false];
            this.riverCorpseCount = 0;
            this.initPool = [0, 1].map(f =>
                Math.max(1, this.troopPools.reduce((n, s) => n + (s.f === f ? s.pool * s.pop : 0), 0)),
            ) as [number, number];
            // 主将队（第 10 口，前排再往前）不是建筑位，不参与城墙前沿计算

            // 场景布景：撒云（云在最上层飘动装饰，位置不必避出兵口/地形）
            this.scatterClouds();
            // 战场气候判定（种子=真实数据）：地图主题 / 地面四张贴图 / 季节 / 水域类型，与画布大小无关
            const __e0 = performance.now();
            // 晋级赛无固定史实坐标/日期：按主场文化锚定地理气候（避免沙漠势力进雪地），季节与合法天气池内随机
            // 🔴 [2026-12-22 主人「以防守方的文明作为底图」「天气随机，季节随机」] 主场＝守方（第二队）文化；
            //    地点在守方文化据点里抽两座、用本届地面较少的那座（见 rollTournamentVenue），季节随机，天气在当地合法天气池里随机。
            const tourHomeCulture = init.tournamentLineups
                ? getGeneralCulture(init.tournamentLineups[1][0].generalId)
                : undefined;
            const tourClimate = init.tournamentLineups ? rollTournamentVenue(tourHomeCulture, init.tournamentGrounds?.seen ?? []) : null;
            if (tourClimate) {
                this.centerLat = tourClimate.lat;
                this.centerLng = tourClimate.lng;
            }
            const effectiveCalSeason = tourClimate ? tourClimate.calendarSeason : init.calendarSeason;
            const envInput: Scene13ClimateInput = {
                lat: tourClimate ? tourClimate.lat : (init.defenderCityLat ?? init.centerLat),
                lng: tourClimate ? tourClimate.lng : (init.defenderCityLng ?? init.centerLng),
                waterProbeLat: tourClimate ? tourClimate.lat : init.defenderCityLat,
                waterProbeLng: tourClimate ? tourClimate.lng : init.defenderCityLng,
                seed: init.environmentSeed,
                attackerFactionId: init.attackerFactionId,
                defenderFactionId: init.defenderFactionId,
                attackerGeneralId: init.attackerGeneralId,
                defenderGeneralId: init.defenderGeneralId,
                isSiege: init.battleType === 'siege',
                buildingStyle: tourHomeCulture ?? this.defenderCityRecord()?.buildingStyle,
                // 🔴 [2026-08-24 主人定]「水军的攻城战，做用左边是海的图」。
                //    强制出海，不靠 probeWater 探测碰运气——水军打的城本来就在海边，
                //    探测失灵就变成内陆战场，那这仗就白是水军了。
                //    （水军**野战**不进 13，留在战略地图，见 navalBattleAllowedInScene13。）
                forceWaterKind: (init.isNaval && init.battleType === 'siege') ? 'sea' : undefined,
                calendarSeason: effectiveCalSeason,
                snowfall: tourClimate?.weatherKind === 'SNOW' || tourClimate?.weatherKind === 'BLIZZARD',
            };
            this.environmentPlan = resolveEnvironmentClimate(envInput);
            // 🔴 [2026-12-22 主人「流沙要让它出现」] 晋级赛主场落在沙漠（西域、阿拉伯、柏柏尔等沙漠据点铺砂质沙漠/沙土）时，三分之一机会改铺流沙
            if (tourClimate && /^(pal|des)$/.test(this.environmentPlan.baseTerrain) && Math.random() < 1 / 3) {
                this.environmentPlan.baseTerrain = 'qs';
                if (this.environmentPlan.groundTiles) this.environmentPlan.groundTiles.grass = 'qs';
            }
            if (tourClimate) {
                freezeWaterOnSnow(this.environmentPlan);
                init.tournamentGrounds?.note(tournamentGroundKind(this.environmentPlan.baseTerrain));
            }
            const __envMs = performance.now() - __e0;
            this.sceneSeason = this.environmentPlan.season;
            this.forcedWeatherKind = init.weatherKind ?? (tourClimate ? tourClimate.weatherKind : null);
            // 反过来，晋级赛的雪地上也不下雨、不刮沙：抽到就改成下雪
            if (tourClimate?.weatherKind && SNOW_GROUND_RE.test(this.environmentPlan.baseTerrain)) {
                this.forcedWeatherKind = coerceWeatherKindForLocation(tourClimate.weatherKind, {
                    lat: tourClimate.lat, lng: tourClimate.lng, isSea: false,
                    calendarSeason: tourClimate.calendarSeason, isSnowGround: true,
                });
            }
            // 开场就在下雨的，地面一开始就是湿的
            this.lookWet = /^(SEA_STORM|MONSOON_SQUALL|DRIZZLE_MIST)$/.test(this.forcedWeatherKind ?? '') ? 0.7 : 0;
            this.forceClearWeather = tourClimate
                ? (this.forcedWeatherKind === null)
                : (init.forceClearWeather === true && !this.forcedWeatherKind);
            {
                // 地面还没定，先不告诉天气「不是雪地」，免得把该下的雪挡掉
                const wxCtx = this.getTacticalWeatherContext();
                const openCtx = { ...wxCtx, isSnowGround: wxCtx.isSnowGround || undefined };
                syncTacticalWeatherAt(openCtx);
                // 🔴 [2026-12-29 主人「下雪的时候，地面怎么不是雪地呢」] 乱斗、历史、史实战和晋级赛一样：开打时下着雪、或战略地图上这里还白着，地面就铺雪。
                //    河水不跟着封冻：残雪地区（卡斯蒂利亚、江淮）下雪时大河照流；真正的封冻区由当地冬季水面决定。
                if (!tourClimate && snowGroundAtBattleStart(openCtx)) {
                    this.environmentPlan = resolveEnvironmentClimate({ ...envInput, snowfall: true });
                }
            }
            // 昼夜：一律白天，只有史实夜战才入夜（不随机抽时段，见 Scene13TimeOfDay 头注）
            {
                const grade = resolveTimeOfDay({
                    weatherKind: this.forcedWeatherKind,
                    // 🔴 [2026-10-05 主人令「佩利昂的战术，只有在剧本中才套用夜晚滤镜，乱斗和夜晚滤镜没有关系」]
                    //    夜晚滤镜（2026-10-03「21 场中有夜战」）只属于**按史实演的那一仗**：历史模式（centenarian）
                    //    与史实战（编年史 / 经典战，init.classicBattle）才开；乱斗、随机对战、晋级赛一律不开（2026-12-25 主人令「晋级赛不要夜战」）。
                    //    ⚠️ 原写 `isScriptPeriod() && isNightBattle(init)`：剧本模式 11-12 删除后 isScriptPeriod() 恒 false，
                    //       21 场史实夜战一场都没黑过（2026-11-19 修）。
                    //    `isNightBattle(init)` 只认守方据点 id（佩利昂=city_peiliang），它不知道现在是不是史实战，
                    //    所以这道闸必须加在这里，不能写在 Scene13TimeOfDay 里（那边没有模式概念）。
                    forceNight: !init.tournamentLineups && (init.isNightBattle === true || isNightBattle(init)) && (init.classicBattle === true || getGameMode() === 'centenarian'),
                });
                this.timeOfDay.begin(grade, performance.now());
                this.diagPush('timeOfDay', { phase: grade.phase, multiply: grade.multiply, drift: !!grade.driftTo });
            }
            const __d0 = performance.now();
            this.initDecor(init.campFence);
            // 攻城战的器械由士兵到城门、城墙前变出（convertSiegeEngines），这里只先把贴图备好
            if (this.battleType === 'siege') for (const k of new Set(this.siegeKitOf(0))) this.ensureType(k, 0);
            this.diagPush('startTimings', { env: +__envMs.toFixed(1), terrainDecor: +(performance.now() - __d0).toFixed(1) });
            // 🔴 [2026-11-11 统一生成逻辑] 在 initDecor 城墙建成后当场排好首波方阵（含乱入者/维序者并做完城外贴墙校正），
            //    确保守方城外阵基准点一致、开局第 0 帧 heroMan/keeperMan 就绪，镜头直接对准本方大部队。
            this.spawnTick(0);
            this.updateCamera(0);
            requestGroundLayerGL.call(this, init.battleYear, init.battleEventId, effectiveCalSeason);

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
                        }, () => speechAnnouncer.prefetchBriefing(briefingParas[paraIdx]), undefined, 'tactical');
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
        const rec = this.tournament ? null : this.defenderCityRecord();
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

    /** 登记这位武将带的军团，出来的兵都记在它名下；没有武将的守军不记 */
    private tallyLegion(f: 0 | 1, factionId?: string | null, generalId?: string | null): number | undefined {
        const legion = f === 1 && this.battleType === 'siege'
            ? resolveCityLegionName(factionId, generalId, this.garrisonLegionCtx()) : resolveGeneralLegionName(factionId, generalId);
        if (!legion || !factionId || !generalId) return undefined;
        return this.legionTally.add({
            f, legion, generalId, factionId,
            general: getGeneralRecordByGeneralId(generalId)?.generalName ?? generalId,
            faction: FACTIONS.find(x => x.id === factionId)?.name ?? factionId,
        });
    }

    /** 守城军团的取数上下文：守方据点 + 当前战术年份 */
    private garrisonLegionCtx(): { cityId: string | null; buildingStyle: string | null; year: number | null; battleYear: number | null } {
        return {
            cityId: this.defenderCityId ?? null,
            buildingStyle: this.defenderCityRecord()?.buildingStyle ?? null,
            year: this.techYearGetter?.() ?? this.techYear ?? null,
            battleYear: this.flagYear ?? null,
        };
    }

    /** 这一方当前掌兵武将的军团配的攻城器械 */
    private siegeKitOf(f: 0 | 1): string[] {
        const gid = this.sideGeneralId[f];
        return this.siegeKitFor((getGeneralCulture(gid) ?? this.sideCulture[f]) as RegionType, this.sideLegionName(f), gid);
    }

    /** 一件攻城器械（正常参战兵种：会走、会索敌、会打墙门建筑；不计兵力） */
    private makeSiegeMan(f: 0 | 1, key: string, x: number, y: number, tgt: { x: number; y: number }, fadeDur: number): WarMan {
        this.ensureType(key, f);
        return shapeMan({
            f, key, jx: 0, jy: 0,
            zid: this.manSeq++,
            x, y,
            tx: tgt.x, ty: tgt.y,
            hp: this.statsFor(key, f).hp,
            dir: this.dir8(tgt.x - x, tgt.y - y),
            ph: Math.random() * 8, st: 0, foe: null, next: Math.random() * 0.2,
            fightT: 0, aimT: 0, lock: 0, atkSt: 0, atkFlip: false,
            prevX: x, prevY: y, anchorX: x, anchorY: y, netT: 0, stuckT: 0, sepX: 0, sepY: 0, y0: y,
            flag: false, fo: Math.random() * 600,
            march: false, port: null, dep: 0, slotY: 0, pop: popCostOf(key),
            siegeW: true, lane: -1,
            claims: 0, claimsNext: 0, atkers: 0, atkNext: 0, fadeT: fadeDur, fadeMax: fadeDur,
        });
    }

    /**
     * 这一方的 9 件攻城器械：只查 SiegeWeaponsByCulture 的「军团 × 时代 × 文化」配置（每支二级、三级军团都按史实配好），不另造。
     */
    private siegeKitFor(culture: RegionType, legionName: string, generalId: string | null): string[] {
        // 🔴 [2026-10-13 主人令「请按符合历史修复」] 原注释写「美洲原住民不发攻城器械」——
        //    那条**从未生效过**（`getSiegeWeaponsForCulture` 对美洲档一直返回 9 件，下面的 `!nine.length` 是死代码），
        //    而且与主人 2026-10-11 令「现在所有攻城战都要有攻城武器」冲突。**现按实情改写并落地**：
        //    ① 美洲（安第斯/中美）照发攻城武器，但**限非火药**（阿兹特克/玛雅/印加在 DE 里都无火药线）；
        //       这条已落在 `SiegeWeaponsByCulture.ts` 的两个 `_imperial` 档数据里（火炮/风琴炮/掷弹兵一律不出现）。
        //    ② 这里只兜底：万一以后有人给美洲档塞进火药件，就地滤掉；滤空则退回「城墙 30 秒随机坍塌」。
        const AMERICAS = new Set(['ANDE', 'AMERICA', 'MAYANS', 'INCA', 'MUISCA', 'MAPUCHE', 'TUPI', 'CHIMU',
            'TARASCAN', 'TAIRONA', 'TEHUELCHE', 'IROQUOIS', 'SOUTHAM_IMPERIAL', 'NORTHAM_IMPERIAL', 'MESO']);
        const GUNPOWDER_SIEGE = new Set(['bombard_cannon', 'organ_gun', 'elite_organ_gun', 'grenadier', 'houfnice']);
        const kit = getSiegeWeaponsForCulture(culture, legionName, generalId);
        return AMERICAS.has(String(culture)) ? kit.filter((k) => !GUNPOWDER_SIEGE.has(k)) : kit;
    }

    /**
     * 🔴 [2026-12-21 主人「最高上限9」「就算一批攻城武器被打坏了，也能确保后续」]
     * 🔴 [2026-12-22 主人「远程也可以变」「每队只能有一个变攻城武器，这样防止扎堆」]
     * 🔴 [2026-12-28 主人「士兵变攻城武器改为接近城墙和城门都变，现在打墙不变」]
     * 🔴 [2026-12-27 主人「战术模式中的攻城武器采用晋级赛的模式，改为3个兵变一个攻城武器，上限9」] 攻城战同用这一套，取代「开局九个出兵口各摆一件」：
     *   只有攻方变，三个兵换一件（离门墙最近的那个，加离他最近的两个，本队的优先）；晋级赛双方都变，一个兵换一件。
     * 只看士兵（近战、远程都算）离前方敌方城门、城墙多远（晋级赛 tournamentGatesAhead，攻城战 siegeGatesAhead；城墙跟着自己那座门算），进到 TOURNAMENT_SIEGE_CONVERT_R 以内的由近到远先后变。
     * 每队（分队 lane；观众兵按所出那一队 vt）场上同时只许有一件由本队变出的器械，打坏了本队才能再变。
     * 器械只取本方当时掌帅武将的军团配置（siegeKitFor，每支二级、三级军团按史实配的 9 件），场上缺哪件补哪件；
     * 每方场上同时最多 kit.length（≤9）件，打坏一件才能再补。乱入者/维序者、旗手、主将队不变。
     * 🔴 [2026-12-23 主人「攻城武器中有自爆兵，会出现连续变身，自爆现象」] 自爆兵一炸就算少一件，照上面的规则会立刻又变一个再炸。
     * 改为：配置里有几个，这位武将就只有几个，炸完不补，换将以后再给；同一方两次之间至少隔 TOURNAMENT_BLAST_GAP_SEC。
     * 变身的兵退出兵力（器械不计兵力），攻方得胜时还在的器械把人算回残兵（siegeCrewLeft）。只在胜负判定里 men 已滤过死者之后调用，被替下的兵不留尸、不算阵亡。
     */
    private convertSiegeEngines(): void {
        const tour = !!this.tournament;
        if (!tour && (this.battleType !== 'siege' || this.deployT > 0)) return;
        const crewN = tour ? 1 : SIEGE_CONVERT_MEN;
        const R2 = TOURNAMENT_SIEGE_CONVERT_R * TOURNAMENT_SIEGE_CONVERT_R;
        const pre2 = (TOURNAMENT_SIEGE_CONVERT_R + 200) ** 2;   // 先按城门中心粗筛（城门两侧碰撞件伸出约 ±75px），再用 bldDist2 精算
        for (const f of tour ? [0, 1] as const : [0] as const) {
            let onField = 0;
            const busyTeams = new Set<unknown>();
            for (const m of this.men) {
                if (m.f !== f || m.hp <= 0 || !m.siegeW) continue;
                onField++;
                const team = this.siegeTeamOf.get(m);
                if (team !== undefined) busyTeams.add(team);
            }
            if (onField >= 9) continue;
            const s = 1 - f as 0 | 1;
            const gatesAt: WarBuilding[][] = [];   // 晋级赛按自己在敌要塞第几圈，每圈只算一次
            const ahead = tour ? null : this.siegeGatesAhead();
            if (ahead && !ahead.gates.length) continue;
            const able = (m: WarMan): boolean => m.f === f && m.hp > 0 && !m.hero && !m.siegeW && !m.flag && !isNinja(m.key) && !this.spawns[m.lane]?.commander;   // 忍者不用破门，不变器械
            this.ensureGateInfo();   // 城墙归哪座门
            const nearWall: { m: WarMan; d2: number }[] = [];
            for (const m of this.men) {
                if (!able(m) || busyTeams.has(m.vt ?? m.lane)) continue;
                let d2 = R2;
                let gates: readonly WarBuilding[];
                if (ahead) gates = ahead.gates;
                else {
                    const ring = this.tournamentRingOf(s, m.x, m.y);
                    gates = gatesAt[ring] ??= this.tournamentGatesAhead(s, ring);
                }
                for (const g of gates) {
                    if ((g.x - m.x) ** 2 + (g.y - m.y) ** 2 < pre2 && (!ahead || ahead.outside(m, g))) d2 = Math.min(d2, this.bldDist2(m.x, m.y, g));
                }
                for (const b of this.wallIndex.near(this.wallGates, m.x, m.y)) {
                    if (b.section && b.section.gate !== b && gates.includes(b.section.gate) && this.wallStanding(b) && (!ahead || ahead.outside(m, b))) d2 = Math.min(d2, this.bldDist2(m.x, m.y, b));
                }
                if (d2 < R2) nearWall.push({ m, d2 });
            }
            if (!nearWall.length) continue;
            nearWall.sort((a, b) => a.d2 - b.d2);
            const gid = this.sideGeneralId[f];
            const kit = this.siegeKitOf(f);
            const need = new Map<string, number>();
            for (const k of kit) need.set(k, (need.get(k) ?? 0) + 1);
            const blast = this.siegeBlasts[f];
            if (blast.gid !== gid) { blast.gid = gid; blast.used = []; }
            const spent = this.men.filter((m) => m.f === f && m.hp > 0 && m.siegeW && !SUICIDE_TYPES.has(m.key)).map((m) => m.key);
            for (const k of [...spent, ...blast.used]) if (need.has(k)) need.set(k, need.get(k)! - 1);
            const goal = tour ? this.tournamentFortCenter(s) : this.deCity ? this.deCityCenter : this.spawnBases[1];
            // 攻城战：器械不算兵力，最后几个兵不许全变掉，否则当场判负
            let left = tour ? Infinity : this.troopPools.reduce((n, p) => n + (p.f === f ? Math.max(0, p.pool) * p.pop : 0), 0)
                + this.men.reduce((n, m) => n + (m.f === f && m.hp > 0 && !m.siegeW ? m.pop : 0), 0);
            const gone = new Set<WarMan>();
            for (const { m: old } of nearWall) {
                if (onField >= Math.min(9, kit.length)) break;
                if (old.hp <= 0) continue;   // 已给前一件搭了手
                const team = old.vt ?? old.lane;
                if (busyTeams.has(team)) continue;   // 本队已有一件在场（同一帧里本队离门墙最近的那个已变）
                const crew = crewN > 1 ? this.siegeMates(old, team, crewN - 1, able) : [];
                if (crew.length < crewN - 1) continue;
                const pop = crew.reduce((n, m) => n + m.pop, old.pop), own = [old, ...crew].reduce((n, m) => n + (m.vt ? 0 : m.pop), 0);
                if (left - pop <= 0) break;
                // 缺哪件补哪件；只缺自爆兵、又用完了或没到时候，就不变
                const key = kit.find((k) => need.get(k)! > 0 && (!SUICIDE_TYPES.has(k) || this.battleSec >= blast.nextSec));
                if (!key) break;
                busyTeams.add(team);
                need.set(key, need.get(key)! - 1);
                if (SUICIDE_TYPES.has(key)) { blast.used.push(key); blast.nextSec = this.battleSec + TOURNAMENT_BLAST_GAP_SEC; }
                onField++;
                left -= pop;
                const i = this.men.indexOf(old);
                const engine = this.men[i] = this.makeSiegeMan(f, key, old.x, old.y, goal, DEPLOY_FADE);
                this.siegeTeamOf.set(engine, team);
                if (!tour) this.siegeCrewPop.set(engine, own);   // 观众的兵不算残兵
                for (const m of crew) gone.add(m);
                for (const m of [old, ...crew]) {
                    m.hp = 0;   // 已不在 men 里：让还锁着他的敌兵放手
                }
                this.rosterVer++;
            }
            if (gone.size) this.men = this.men.filter((m) => !gone.has(m));
        }
    }

    /** 离他最近的 n 个能搭手的兵，本队的优先；太远的不算 */
    private siegeMates(lead: WarMan, team: unknown, n: number, able: (m: WarMan) => boolean): WarMan[] {
        const near: { m: WarMan; d2: number }[] = [];
        for (const m of this.men) {
            if (m === lead || !able(m)) continue;
            const d2 = (m.x - lead.x) ** 2 + (m.y - lead.y) ** 2;
            if (d2 < TOURNAMENT_SIEGE_CONVERT_R ** 2) near.push({ m, d2: (m.vt ?? m.lane) === team ? d2 : d2 + 1e9 });
        }
        return near.sort((a, b) => a.d2 - b.d2).slice(0, n).map((c) => c.m);
    }

    /** 攻城战：守方还立着的城门，兵在门外才算数（进了城的不为旁边的门再变）。没有城门的营地看建筑，不分内外 */
    private siegeGatesAhead(): { gates: WarBuilding[]; outside: (m: { x: number; y: number }, g: WarBuilding) => boolean } {
        const all = this.wallGates.filter((b) => b.f === 1 && b.key === 'STONE_GATE');
        if (!all.length) return { gates: this.defBuildings.filter((b) => b.f === 1 && this.wallStanding(b)), outside: () => true };
        const c = this.deCity ? this.deCityCenter : this.spawnBases[1];
        const [ca, cb] = this.tileAB(c.x, c.y);
        const ring = (p: { x: number; y: number }): number => { const [a, b] = this.tileAB(p.x, p.y); return Math.max(Math.abs(a - ca), Math.abs(b - cb)); };
        return { gates: all.filter((b) => this.wallStanding(b)), outside: (m, g) => !this.insideRing(m.x, m.y) || ring(m) > ring(g) };   // 后半句管内外两道墙的险要：进了外墙，内门仍在前头
    }

    /** 攻方得胜时，还在场的器械把推它的兵算回残兵 */
    private siegeCrewLeft(): number {
        return this.men.reduce((n, m) => n + (m.hp > 0 && m.siegeW ? this.siegeCrewPop.get(m) ?? 0 : 0), 0);
    }

    /**
     * 战后算回战略地图的残兵（精灵）。晋级赛连观众的兵一起算；乱斗里观众的兵打完就散，不并进军团，
     * 不论还没上阵的、场上的，还是被策反过来的，都不算。
     */
    private survivorsOf(alive: number[]): { attacker: number; defender: number } {
        const own = [...alive];
        if (!this.tournament) {
            for (const s of this.viewerAid?.lines ?? []) own[s.f] -= Math.max(0, s.pool) * s.pop;
            for (const m of this.men) if (m.vt && m.hp > 0 && !m.siegeW) own[m.f] -= m.pop;
        }
        return { attacker: Math.max(0, Math.round(own[0] * this.troopsPerSprite)), defender: Math.max(0, Math.round(own[1] * this.troopsPerSprite)) };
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
    private forceResultByRatio(homeDiscount: number, byTroops = false): void {
        if (this.over || !this.onDecision) {
            // 没有回调（演出层没接）→ 至少把自己停掉，别留 canvas
            this.stop('防死锁（无回调）');
            return;
        }
        const alive = [0, 0];
        for (const s of this.troopPools) alive[s.f] += Math.max(0, s.pool) * s.pop;
        for (const m of this.men) if (m.hp > 0 && !m.siegeW) alive[m.f] += m.pop;
        const att = Math.max(1, alive[0]);
        const def = Math.max(1, alive[1] * homeDiscount);
        const attackerWins = att > def;
        this.over = true;
        this.stopTacticalLoops();
        // [2026-08-19 主人需求] 判负即隐藏退出按钮（防死锁/退出结算共用此通道）
        if (this.exitBtn) this.exitBtn.style.display = 'none';
        // 晋级赛中途退出或场景初始化失败，保留原签位重赛，不能按折扣推算晋级者；同一场反复卡住（byTroops）才按剩余兵力判。
        const winner = this.tournament && (!byTroops || alive[0] === alive[1]) ? 'draw' : attackerWins ? 'attacker' : 'defender';
        if (winner === 'attacker') alive[0] += this.siegeCrewLeft();
        console.warn(`🏁 [Scene13War] 防死锁判负：攻 ${alive[0]} 守 ${alive[1]} → ${winner}`);
        this.diagPush('forceByRatio', { alive, homeDiscount, winner });
        this.diagFlush('forceByRatio');
        this.onDecision(winner, this.survivorsOf(alive), true);
    }

    /**
     * 演出结束（战斗被外部终结）→ 清场。
     * @param keepFrame 战败停留用：true = 保留最后一帧画面（canvas 不隐藏、尸体不丢），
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
        this.stopTacticalLoops();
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
                } else if (this.battleLook && /^(?:PROJ_ARROW|PROJ_BOLT|PROJ_JAVELIN)/.test(a.proj) && !this.isWaterAt(hx, hy)) {
                    const ang = Math.atan2(a.dy, a.dx);
                    const gx = hx - (this.worldCX - TAC_MAP_HALF_W);
                    const gy = (hy - this.elevationLiftAt(hx, hy)) - (this.worldCY - TAC_MAP_HALF_H);
                    this.scarGround.addArrow(gx, gy, ang, a.proj === 'PROJ_ARROW_FIRE');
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
        // 火枪/宋火铳硝烟残留：顺风（从左向右）缓慢飘散淡出
        for (const sm of this.gunSmokes) {
            sm.t += dt;
            sm.x += sm.vx * dt;
            sm.y += sm.vy * dt;
        }
        this.gunSmokes = this.gunSmokes.filter(sm => sm.t < sm.dur);
        this.stepBattleLook(dt);
        // DE 攻击特效（爆炸/炮口焰）：独立一次性生命周期，播完移除。
        for (const f of this.fxs) f.t += dt;
        this.fxs = this.fxs.filter(f => f.t < f.dur);
        // 六计释放爆发按真实时间收尾；残局也继续播完，不冻结在半空。
        const nowMs = performance.now();
        this.skillVfx = this.skillVfx.filter(v => nowMs - v.startMs < v.dur * 1000);
    }

    /** 要不要战场美化：全部战术模式共用一个开关，在顶栏 */
    get battleLook(): boolean { return battleLookOn(); }

    /** 夜里的火光：画房子、火把、箭的时候顺手报灯，一帧末尾统一照（见 Scene13FireLight） */
    readonly fireVeil = new FireVeil();
    /** 地面湿到几成：下雨约 8 秒湿透，雨停慢慢干 */
    lookWet = 0;

    /** 泥地与战尘：近身厮杀才踩成泥，厮杀和跑动的骑兵才扬尘；站着放箭、列阵待命、水里都不算 */
    private stepBattleLook(dt: number): void {
        const cv = this.canvas;
        if (!cv) return;
        const men = this.lingering ? [] : this.men;
        const clashes = (m: WarMan): boolean => m.hp > 0 && !m.siegeW && m.st !== 0 && (m.st === 2 || !RANGED_TYPES.has(m.key));
        const rides = (m: WarMan): boolean => m.hp > 0 && !m.siegeW && m.st === 0 && this.deployT <= 0 && !m.idlePose && !m.guardPost && isCavalryType(WAR_TYPES[m.key]);
        // 泥地全场都记，下雨、开关关着也记，随时打开都对得上；五六个兵挤在一格，约十来秒踩烂。
        // 行军路过不算：整队骑兵走过去会把一座山坡全染成褐色（12-23 实见）
        this.mudT -= dt;
        if (this.mudT <= 0 && this.groundLayerGL) {
            this.mudT = 0.5;
            for (const m of men) if (clashes(m)) this.groundLayerGL.trampleMud(m.x, m.y, this.worldCX * 2, this.worldCY * 2, 2);
        }
        const sky = this.battleLook ? queryWeatherAt(this.getTacticalWeatherContext()) : null;
        const wet = !!sky && sky.strength >= 0.3 && /^(SEA_STORM|MONSOON_SQUALL|DRIZZLE_MIST)$/.test(sky.kind);
        const grey = wet || (!!sky && sky.strength >= 0.3 && /^(SEA_FOG|SNOW|BLIZZARD|SANDSTORM)$/.test(sky.kind));
        this.lookOvercast = Math.min(1, Math.max(0, this.lookOvercast + (grey ? dt : -dt) / 3));
        this.lookWet = Math.min(1, Math.max(0, this.lookWet + (wet && !this.groundLayerGL?.snowGround ? dt / 8 : -dt / 30)));
        if (!this.battleLook) {
            if (this.battleDust.length) this.battleDust = [];
            if (this.clashDust.length) this.clashDust = [];
            if (this.fireSmoke.length) this.fireSmoke = [];
            return;
        }
        const cx = this.worldCX - this.tacticalPanX / this.tacticalZoom, cy = this.worldCY - this.tacticalPanY / this.tacticalZoom;
        const hw = cv.width / 2 / this.tacticalZoom + 120, hh = cv.height / 2 / this.tacticalZoom + 120;

        // 起火建筑、城门与败战计火场的顺风滚滚黑烟（雨天火烟仍慢慢散完，不只限于晴天）
        const fireSources: FireSmokeSource[] = [];
        const addBldFire = (b: WarBuilding, small: boolean): void => {
            const sp = b.sprite;
            if (sp.destroyed || sp.collapse || sp.asset.includes('_RUBBLE')) return;
            if (Math.abs(sp.x - cx) > hw + 160 || Math.abs(sp.y - cy) > hh + 160) return;
            const ratio = this.wallLookRatio(b);
            if (b.hp <= 0 || ratio > 0.75) return;
            if (b.key === 'WOOD_WALL' && sp.obstructionDisabled && (sp.asset.includes('FENCE') || this.wallBreachRatio(b) < 0.5)) return;
            const tier: 0 | 1 | 2 = ratio <= 0.25 ? 2 : (ratio <= 0.50 ? 1 : 0);
            const drawY = sp.y - (sp.lift !== undefined ? sp.lift : this.elevationLiftAt(sp.x, sp.y));
            fireSources.push({
                x: sp.x,
                y: drawY - (small ? 22 : 44) * (sp.scale ?? 1),
                tier,
                spread: (small ? 18 : 34) * (sp.scale ?? 1),
            });
        };
        for (const b of this.defBuildings) addBldFire(b, false);
        for (const g of [...this.wallGates, ...this.campWalls]) if (g.key === 'STONE_GATE' || g.key === 'WOOD_WALL') addBldFire(g, true);
        const nowMs = performance.now();
        for (const v of this.skillVfx) {
            if (v.kind || v.six !== 'baizhan') continue;
            const ageSec = (nowMs - v.startMs) * 0.001;
            if (ageSec < 1.2 || ageSec > v.dur - 1.2) continue;
            for (let i = 0; i < v.points.length; i += 4) {
                const pt = v.points[i];
                if (Math.abs(pt.x - cx) > hw + 100 || Math.abs(pt.y - cy) > hh + 100 || this.isWaterAt(pt.x, pt.y)) continue;
                fireSources.push({ x: pt.x, y: pt.y - this.elevationLiftAt(pt.x, pt.y) - 6, tier: 1, spread: 24 });
                if (fireSources.length >= 28) break;
            }
        }
        this.fireSmoke = stepFireSmoke(this.fireSmoke, fireSources, dt);

        if (wet) {
            if (this.battleDust.length) this.battleDust = [];
            if (this.clashDust.length) this.clashDust = [];
            return;
        }
        // 尘只在画面内起
        const from = (x: number, y: number) => Math.abs(x - cx) < hw && Math.abs(y - cy) < hh && !this.isWaterAt(x, y)
            ? { x, y: y - this.elevationLiftAt(x, y) } : null;
        this.battleDust = stepBattleDust(this.battleDust, men, dt, FOOT_DUST, (m) => clashes(m) || rides(m) ? from(m.x, m.y) : null);
        // 两人当中起一小团；砍城墙城门的不起
        this.clashDust = stepBattleDust(this.clashDust, men, dt, CLASH_DUST,
            (m) => clashes(m) && m.foe && !('sprite' in m.foe) ? from((m.x + m.foe.x) / 2, (m.y + m.foe.y) / 2) : null);
    }

    /** 残局待命的每帧推进：只推动画，不推战斗 */
    private lingerStep(dt: number): void {
        // 待命动作（8 帧循环，与战斗时同速）
        for (const m of this.men) m.ph += dt * 8 / 1.5;
        // 攻击特效继续播完（不推会原地冻住 5 秒，见 stepEffects 的说明）
        this.stepEffects(dt);
        // 尸体照常推进：死亡动画播完躺在地上慢慢淡没
        this.stepCorpses(dt);
        // 溃逃兵继续跑 + 渐隐；慢动作里照原来的快慢淡掉，不在特写里慢慢跑
        for (const f of this.fleers) {
            f.t += dt / this.finale.rate;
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
    perfPhase: Record<string, number> = {};
    private perfPhaseT = 0;
    private phaseMark(name: string): void {
        if (!import.meta.env.DEV) return;
        const now = performance.now();
        this.perfPhase[name] = (this.perfPhase[name] ?? 0) + (now - this.perfPhaseT);
        this.perfPhaseT = now;
    }
    /** [诊断 2026-08-29] 尖峰帧快照：step/render 超阈值的帧记下战场状态，定位「无水也卡」来源 */
    private spikeLog: Array<Record<string, number>> = [];
    lastCollapseAt = 0;
    lastBakeCorpseAt = 0;
    /** 出生递增序号（zid 分配源）：渲染 z-order 稳定排序用，见 WarMan.zid */
    manSeq = 0;
    /** [PERF 2026-08-29] 渲染排序列表对象池：render 每帧原 new 700+ 个临时对象加剧 GC，改为复用。 */
    visPool: Array<{ kind: 'unit' | 'environment'; y: number; sortY?: number; x: number; f: number; key: string; dir: number; set: string; fr: number; a: number; st?: number; dizhan?: number; shPulse?: number; shArrow?: boolean; z: number; zid: number; sprite: DecorSprite | null }> = [];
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

    diagPush(ev: string, data?: unknown): void {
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
        for (const sp of this.troopPools) pool[sp.f] += Math.max(0, sp.pool);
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
                finaleGap: this.perfStat(this.finaleGaps),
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
                if (m.hp <= 0 || m.lane < 0 || seen.has(squadOf(m))) continue;
                seen.add(squadOf(m));
                if (!this.laneTargets.has(squadOf(m))) st.standbyLaneSec++;
            }
        }
        for (const m of this.men) {
            if (m.hp <= 0 || m.siegeW || m.lane < 0) continue;
            const dx = m.tx - m.x, dy = m.ty - m.y;
            if (dx * dx + dy * dy < 30 * 30) continue;          // 原地站 / 目标贴脸：不算「在走」
            const uF = this.fwdOf(m);
            const back = -(dx * uF.x + dy * uF.y);               // >0 = 目标在本方后方
            if (back < BACK_MIN) continue;
            if (back > st.backMax) st.backMax = Math.round(back);
            if (m.guardPost) st.guard++;                                   // 攻城守方回原位警戒（城门未破）
            else if (this.remnantLanes.has(m.lane)) st.remnant++;          // 残兵队全图找敌
            else if (m.march) st.march++;                                  // 列阵推进的槽位落在身后
            else if (this.battleType === 'siege' && m.f === 1) st.home++;  // 守方回城 / 回城外阵位
            else if (laneLeaders.has(squadOf(m))) st.regroup++;                // 有锚点 ⇒ 归队槽位在身后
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
        this.tacticalPanX = 0; this.tacticalPanY = 0;
        this.preserveCompletedBank();
        this.deferredAssetLoads = [];
        this.diagPush('stop', { reason, keepFrame, active: this.active, over: this.over });
        this.diagFlush('stop:' + reason);
        if (this.finaleGaps.length) this.diagReport('finale');
        this.finaleGaps = [];
        this.finaleWall = 0;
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
        // 🔴 [2026-10-03 主人「战术模式结束后切战略是硬切」] 画布淡出时（!keepFrame）面板延后到淡出过半再还原，
        //    不与画布消失同一帧弹出；保留残局帧（keepFrame）的路径照旧立即还原。
        if (keepFrame) this.restorePanels(); else this.schedulePanelRestore(450);
        if (this.active) {
            // [2026-08-11 诊断] 谁把演出停掉的。over=false 还被停 = 外部提前收场
            let field = 0, pool = 0;
            for (const m of this.men) if (m.hp > 0) field++;
            for (const sp of this.troopPools) pool += Math.max(0, sp.pool);
            console.warn(`⏹️ [Scene13War] 停止（${reason}）：演出已判负=${this.over} 场上${field}精灵 池${Math.round(pool)}精灵`);
        }
        this.active = false;
        // 接触与冲锋循环音景随演出退场淡出（循环音，不停会一直响下去）。
        this.stopTacticalLoops();
        audioManager.exitScene13Bgm();
        // 退出战术模式继续播放当前 BGM，只在进入战术模式时切歌。
        this.spawns = [];
        this.userInteractingTimer = 0;
        if (this.tournament) audioManager.setCommentaryShot('mid');
        this.tournament = null;
        this.relay = null;
        this.viewerAid = null;
        this.repTagNames = null;
        this.men = [];
        this.corpses = [];
        this.fleers = [];
        this.arrows = [];
        this.slashes = [];
        this.sparks = [];
        this.gunSmokes = [];
        this.battleDust = [];
        this.clashDust = [];
        this.fireSmoke = [];
        this.crewUnitCache = ['', ''];
        this.fxs = [];
        this.skillVfx = [];
        this.fallenFlags = [];
        this.clouds = [];
        this.corpseGround.clear();
        this.scarGround.clear();
        this.decorSprites = [];
        trimNatureCache(this.natureCache, this.natureUsed);
        this.tacticalAnimals = [];
        this.wallGates = [];
        this.campWalls = [];
        this.campRings = [];
        this.tournamentBreachSec = -1;
        this.terrainRouter = [null, null];
        this.defBuildings = [];
        this.centerBld = undefined;
        this.gateSpriteSet = null;
        this.ringBox = undefined;
        this.flow.reset();
        this.laneStart = null;
        this.remnantLanes.clear();
        this.holdLanes.clear();
        this.defenderGarrisonDefected = false;
        this.defOutsideBaseCache = null;
        this.citySpots = null;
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
        this.playerSixPanicMaxTimer = 0;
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
        const nightFilter = this.useGroundGL ? this.timeOfDay.getCanvasCssFilter(performance.now()) : '';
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
            ? this.timeOfDay.getCanvasCssFilter(performance.now())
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
        const nightOut = this.useGroundGL ? this.timeOfDay.getCanvasCssFilter(performance.now()) : '';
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
     * 本方每队的「横向列数」（每队 50 人 = 列 × 排）。
     * 🔴 [2026-11-06 主人令「把攻击方的方阵改为，每队是 10*5 的矩形横向方阵前进」]
     * 🔴 [2026-11-07 主人标准「攻击方和防守方的阵型不要完全一样」]
     *    攻方列数减半（5 列 × 10 排 = 顺进军方向长）、守方照旧 10 列（10 列 × 5 排 = 垂直进军方向宽），
     *    参照系是**进军方向**、不是屏幕，8 个方向攻守都不同形。口径在 `Scene13UnitTables.marchFilesForSide`。
     *    **凡是用到列数的地方都走这里**（排阵 / 队列宽 / 领队打分 / 玩家入列 / 增兵归队），不然排数对不上。
     */
    filesOfSide(key: string, f: 0 | 1): number {
        return marchFilesForSide(key, f);
    }

    /**
     * 开阵（2026-12-31 主人「和之前一样，还是三排，只不过中间的的骑兵，向两边扩展了」；野战、攻城、晋级赛、攻守双方同一套，只是攻方矩形、守方方阵）：
     *   · 旧中排整排是骑兵/弓骑 → 向两边展开，仍在中排深度；中排不是骑兵/弓骑 → 原地留在中排；
     *   · 主将队站「2 档那一排」正中（方阵站前排之前），见 fieldFormationPlan；
     *   · 攻方队间横向净空 120px、守方方阵 60px，前后排纵向净空 60px；
     *   · 队块尺寸沿用攻方纵向矩形 / 守方方阵，只改排布。
     * 晋级赛第五批在要塞城中心警戒，阵距收拢一半（落点见 tournamentSentrySpot）；攻城战守方记成相对城外阵基点的偏移（outFwd / outSide）。
     */
    private layoutFormation(ports: WarSpawn[], keys: readonly string[], mode: FormationMode): void {
        const hasCommander = ports.some(p => p.commander);
        const quota = this.sideCap / (hasCommander ? SIDE_LANES : SIDE_LANES - 1);
        const allOut = !!this.tournament || poolPop(ports) <= this.sideCap * BATCH_FULL;
        const units: FieldFormationUnit[] = ports.map((p) => {
            const files = this.filesOfSide(p.key, p.f);
            const radius = this.radiusOf(p.key);
            const width = (files - 1) * marchSpacingOf(p.key) + 2 * radius;
            const batch = Math.max(1, Math.ceil(quota / Math.max(1, p.pop)));
            const sprites = Math.max(1, allOut ? p.pool : (p.pool > 0 ? Math.min(p.pool, batch) : batch));
            const ranks = Math.max(1, Math.ceil(sprites / files));
            return {
                key: p.key,
                width,
                back: (ranks - 1) * marchDepthSpacingOf(p.key) + radius,
                front: radius,
                commander: !!p.commander,
            };
        });
        // 守方是 10×10 方阵，队宽约为攻方矩形的两倍；同排横净空收到 60px，三条野战道路才排得进远景
        const lateralGap = ports[0]?.f === 0 ? 120 : 60;
        const placed = placeFieldFormationUnits(units, keys.slice(0, 9), mode, lateralGap, 60);
        ports.forEach((p, i) => {
            const at = placed[i];
            if (!at) return;
            const base = p.turn?.base ?? this.spawnBases[p.f];
            const fwd = p.turn?.fwd ?? this.advanceVec[p.f];
            const side = p.turn?.side ?? this.sideVec[p.f];
            const k = p.sentry ? 0.5 : 1, a = at.fwd * k, l = at.x * k;
            if (p.outFwd !== undefined) {
                p.outFwd = a;
                p.outSide = l;
            } else {
                p.x = base.x + fwd.x * a + side.x * l;
                p.y = base.y + fwd.y * a + side.y * l;
            }
            p.row = at.row;
            p.wing = at.wing || undefined;
        });
        if (!this.tournament && !this.deCity) {
            // 阵面伸出远景时整军往里挪（按真实队块的四角量）
            const lo = { x: Infinity, y: Infinity }, hi = { x: -Infinity, y: -Infinity };
            ports.forEach((p, i) => {
                const at = placed[i], u = this.advanceVec[p.f], v = this.sideVec[p.f], w = units[i].width / 2;
                for (const a of [at.fwd - units[i].back, at.fwd + units[i].front]) for (const b of [-w, w]) {
                    const X = p.x - this.worldCX + u.x * (a - at.fwd) + v.x * (b - at.x);
                    const Y = p.y - this.worldCY + u.y * (a - at.fwd) + v.y * (b - at.x);
                    lo.x = Math.min(lo.x, X); hi.x = Math.max(hi.x, X);
                    lo.y = Math.min(lo.y, Y); hi.y = Math.max(hi.y, Y);
                }
            });
            const into = (min: number, max: number, edge: number): number => Math.max(0, -edge - min) - Math.max(0, max - edge);
            const dx = into(lo.x, hi.x, FORMATION_HALF_W), dy = into(lo.y, hi.y, FORMATION_HALF_H);
            for (const p of ports) { p.x += dx; p.y += dy; }
        }
    }

    /** 这一方有没有**真武将**：在场的据点武将，或只在这一仗出场的战场人物（不在生卒表里，在场闸对他们恒为 false） */
    private hasStageGeneral(generalId: string | null | undefined): boolean {
        if (!generalId) return false;
        return isBattlefieldCharacter(generalId) || isGeneralOnStage(generalId);
    }

    /** DE 自动排布的阵位缓存（键 = 阵型 + 九个兵种键） */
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
            { key: 'lancer' }, { key: 'tiger_rider' }, { key: 'lancer' },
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
    elevationLevelAt(x: number, y: number): number {
        return this.elevationLiftAt(x, y) / 16;
    }

    /** 每场重置世界物件（城池、出兵口营地等由 applySpawnBuildings 放；地面与自然物件由 GL 地面层的地图数据放） */
    private initDecor(campFence?: Scene13WarInit['campFence']): void {
        if (!this.canvas) return;
        this.decorSprites = [];
        this.tacticalAnimals = [];
        this.wallGates = [];
        this.campWalls = [];
        this.campRings = [];
        this.tournamentBreachSec = -1;
        this.terrainRouter = [null, null];
        this.defBuildings = [];
        this.centerBld = undefined;
        this.gateSpriteSet = null;
        this.ringBox = undefined;
        this.flow.reset();
        this.laneStart = null;
        this.remnantLanes.clear();
        this.holdLanes.clear();
        this.defenderGarrisonDefected = false;
        this.defOutsideBaseCache = null;
        this.citySpots = null;
        this.flowBuiltAt = -99;
        this.arrowTowers = [];
        this.castleTowers = [];
        this.cityBuildings = [];
        // 营地栅栏：按本战年份与战场当地木料，在该文化候选里随机一种（每场重掷）
        const campTimber = this.centerLat != null && this.centerLng != null ? timberAvailabilityAt(this.centerLat, this.centerLng, this.techYear) : null;
        const campStyles = ([0, 1] as const).map(f => {
            const culture = normalizeTechCulture66(getFactionCultureAt(this.displayFaction(f), this.techYear)
                ?? getGeneralCulture(this.sideGeneralId[f]) ?? this.sideCulture[f]);
            return {
                fence: campFence ?? getStockadeFenceKeyByStyle(culture, { rnd: Math.random, year: this.techYear, timber: campTimber }),
                yurts: culture === 'MONGOL' || culture === 'XIANBEI',
            };
        });
        this.keepClear = this.spawns.flatMap(s => (s.sites ?? [s]).map(({ x, y }) => ({ x, y, f: s.f })));
        // 守方城外两处阵地：前后三排各取左中右
        if (this.deCity) for (const k of [0, 1] as const) {
            const B = this.defOutsideBase(k);
            for (const a of [-1, 0, 1]) for (const l of [-1, 0, 1]) this.keepClear.push({ x: B.x + B.fwd.x * a * ROW_PITCH + B.side.x * l * 480, y: B.y + B.fwd.y * a * ROW_PITCH + B.side.y * l * 480, f: 1 });
        }
        const camps = applySpawnBuildings.call(this, campStyles);
        this.gateSpriteSet = null;   // 营寨栅栏刚立好，墙门登记表重建
        this.campTentImages = [new Map(), new Map()];
        if (this.tournament || camps.some(Boolean)) {
            if (!this.tournament) void this.prepareCampTentColors(this.campTentImages);
            void LegionFlagDrawer.preloadCampFlags([this.paintFaction(0), this.paintFaction(1)])
                .catch(() => { /* 保留原营旗素材。 */ });
        }
        // 有营寨的一方保持完整阵型，整体前移到本方营寨面敌一侧。
        for (const [f, corners] of camps.entries()) {
            if (!corners?.length) continue;
            if (this.deCity && f === 0) continue;   // 攻城战军队不动，营寨自己让开（见 Scene13CampSite）
            const waves = this.portWaves(f as 0 | 1);
            const lanes = waves.flat();
            const forward = this.advanceVec[f];
            const campFront = Math.max(...corners.map(p => p.x * forward.x + p.y * forward.y));
            const armyRear = Math.min(...this.troopBlocks(f as 0 | 1).map(t => t.front.x * forward.x + t.front.y * forward.y - t.depth))
                + this.worldCX * forward.x + this.worldCY * forward.y;
            const shift = Math.max(0, campFront + 96 - armyRear);
            for (const lane of lanes) {
                lane.x += forward.x * shift;
                lane.y += forward.y * shift;
                this.keepClear.push({ x: lane.x, y: lane.y, f: lane.f });
            }
            this.spawnBases[f].x += forward.x * shift;
            this.spawnBases[f].y += forward.y * shift;
        }
        this.fieldLanes = 0;
        if (this.battleType === 'field' && !this.tournament && camps.every(c => c?.length)) this.planFieldLanes(camps.map(c => c!));
    }

    /** 野战有几条进兵的路（中路＋两翼＝3），0＝只有中路；最近一批走的哪条、已经连着几批、哪一方还没应战 */
    private fieldLanes = 0;
    private fieldPick = 0;
    private fieldRun = 0;
    private fieldOwed: 0 | 1 | null = null;

    /** 野战开阵的实际占地（按每批最满的一批估队深）：给 fieldWings 排版、避营寨用 */
    private fieldArmyExtents(f: 0 | 1): { front: number; rear: number; half: number } {
        const army = { front: 0, rear: 0, half: 0 };
        const b = this.spawnBases[f], u = this.advanceVec[f], v = this.sideVec[f];
        const hasCommander = this.portWaves(f).some(w => w.some(p => p.commander));
        const quota = this.sideCap / (hasCommander ? SIDE_LANES : SIDE_LANES - 1);
        for (const wave of this.portWaves(f)) {
            const allOut = !!this.tournament || poolPop(wave) <= this.sideCap * BATCH_FULL;
            for (const p of wave) {
                if (p.viewers) continue;
                const files = this.filesOfSide(p.key, f), radius = this.radiusOf(p.key);
                const batch = Math.max(1, Math.ceil(quota / Math.max(1, p.pop)));
                const sprites = Math.max(1, allOut ? (p.pool > 0 ? p.pool : 1) : (p.pool > 0 ? Math.min(p.pool, batch) : batch));
                const ranks = Math.max(1, Math.ceil(sprites / files));
                const back = (ranks - 1) * marchDepthSpacingOf(p.key) + radius;
                const half = (files - 1) / 2 * marchSpacingOf(p.key) + radius;
                const dx = p.x - b.x, dy = p.y - b.y;
                const ahead = dx * u.x + dy * u.y, lat = dx * v.x + dy * v.y;
                army.front = Math.max(army.front, ahead + radius);
                army.rear = Math.max(army.rear, -ahead + back);
                army.half = Math.max(army.half, Math.abs(lat) + half);
            }
        }
        return army;
    }

    /**
     * 野战出兵口：每方三处，中路在营前，左右两翼各在营寨一侧，两军的三处一一相对。首批都走中路（中军对中军），以后见 useFieldLane。
     * 🔴 [2026-12-29 主人「野战也请设计下」：同攻城战，免得两军在同一个地方反复拉锯]
     */
    private planFieldLanes(camps: readonly { x: number; y: number }[][]): void {
        const cx = this.worldCX, cy = this.worldCY;
        const armies = ([0, 1] as const).map(f => this.fieldArmyExtents(f));
        const wings = fieldWings(armies, this.advanceVec[0], camps.map(q => ({
            c: { x: q.reduce((n, s) => n + s.x, 0) / q.length - cx, y: q.reduce((n, s) => n + s.y, 0) / q.length - cy },
            w: (Math.max(...q.map(s => s.x)) - Math.min(...q.map(s => s.x))) / 2,
        })));
        if (!wings) return;
        for (const f of [0, 1] as const) {
            const b = { ...this.spawnBases[f] }, u = this.advanceVec[f], v = this.sideVec[f];
            const turns = [{ base: b, fwd: u, side: v }, ...wings.map(w => ({ ...w[f], base: { x: cx + w[f].base.x, y: cy + w[f].base.y } }))];
            for (const p of this.portWaves(f).flat()) {
                const dx = p.x - b.x, dy = p.y - b.y, a = dx * u.x + dy * u.y, l = dx * v.x + dy * v.y;
                p.sites = turns.map((turn, k) => k ? { x: turn.base.x + turn.fwd.x * a + turn.side.x * l, y: turn.base.y + turn.fwd.y * a + turn.side.y * l, turn } : { x: p.x, y: p.y, turn });
                p.turn = turns[0];
                for (const t of p.sites.slice(1)) this.keepClear.push({ x: t.x, y: t.y, f });
            }
        }
        this.fieldLanes = 1 + wings.length;
        this.fieldPick = 0;
        this.fieldRun = 1;
        this.fieldOwed = null;
    }

    /**
     * 野战这一批走哪条路：谁先补兵谁随机挑一条，同一条最多连着两批；另一方下一批去同一条迎战。
     */
    private useFieldLane(f: 0 | 1, batch: readonly WarSpawn[]): void {
        if (this.fieldOwed === f) this.fieldOwed = null;
        else {
            const last = this.fieldPick, open = Array.from({ length: this.fieldLanes }, (_, k) => k).filter(k => k !== last || this.fieldRun < 2);
            this.fieldPick = open[Math.floor(Math.random() * open.length)];
            this.fieldRun = this.fieldPick === last ? this.fieldRun + 1 : 1;
            this.fieldOwed = f === 0 ? 1 : 0;
        }
        for (const p of [...batch, ...this.portWaves(f).flat()]) if (p.sites) ({ x: p.x, y: p.y, turn: p.turn } = p.sites[this.fieldPick]);
    }

    /** 攻城战敌军从城的哪一边来（正左、正右、正上、正下） */
    private siegeFrom = { x: -1, y: 0 };
    /** 攻城战攻方两条进军路线：阵心 → 城门（世界坐标），布景按它让路、修路 */
    siegeLanes: { from: { x: number; y: number }; to: { x: number; y: number } }[] = [];
    /** 攻城战守方城外两处阵地各在哪面墙（out＝墙朝外）的城门前、朝哪边站（fwd＝正对攻方那处阵地）；slide＝不对着城门，沿墙挪开几格（关隘的第二处）；defPost＝最近一批用的是哪处 */
    private defFaces: { out: { x: number; y: number }; fwd: { x: number; y: number }; slide?: number }[] = outsideFaces({ x: -1, y: 0 }).map(({ fwd }) => ({ out: fwd, fwd }));
    private defPost: 0 | 1 = 0;
    /** 攻方最近一批走的是哪处阵地，已经连着几批走这处 */
    private sitePick: 0 | 1 = 0;
    private siteRun = 0;
    /** 攻城战攻方营寨：夹在两处出兵阵地中间（以地图中心为原点，half＝栅栏半边几格）；没排出来 = null */
    siegeCamp: { x: number; y: number; half: number } | null = null;

    /**
     * 攻城战出兵口：攻方在营寨左右各一处，各冲一座城门，每批随机换（见 useSite）；守方城外两处（就在这两座城门前），最后一批才在城里（各队分散列阵，见 planCityPosts）；那时总兵力多过攻方，就也在城外出阵。
     * 首批两军对着同一座门；以后守方跟着攻方最新一批去的那座门（见 useDefPost）。
     * 🔴 [2026-12-28 主人令「攻方应该各设计两批出兵口。在营地两边随机出兵」「守方应该设计三个出兵口，城外两个，城中一个，最后的一批才出现在城中」]
     */
    private planSiegeSites(): void {
        const cx = this.worldCX, cy = this.worldCY, ringHalf = (this.deCity!.width - 400) / (2 * TAC_TILE_W), gate = this.passGate;
        const halfA = this.deCity!.halfA ?? ringHalf, halfB = this.deCity!.halfB ?? ringHalf;
        const base = this.spawnBases[0], from = { x: base.x - cx, y: base.y - cy }, fwd = this.advanceVec[0], side = this.sideVec[0];
        this.defFaces = gate ? this.gateFaces(gate) : outsideFaces(this.siegeFrom).map(({ fwd }) => ({ out: fwd, fwd }));
        this.sitePick = this.defPost = Math.random() < 0.5 ? 0 : 1;
        this.siteRun = 0;
        this.siegeCamp = null;
        this.siegeLanes = [];
        const army = { front: 0, rear: 0, half: 0 };
        for (const t of this.troopBlocks(0)) {
            const dx = t.front.x - from.x, dy = t.front.y - from.y, ahead = dx * fwd.x + dy * fwd.y;
            army.front = Math.max(army.front, ahead);
            army.rear = Math.max(army.rear, t.depth - ahead);
            army.half = Math.max(army.half, Math.abs(dx * side.x + dy * side.y) + t.half);
        }
        const gateOf = (k: 0 | 1) => {
            const { out, slide = 0 } = this.defFaces[k], onA = out.x * out.y > 0;
            const a = onA ? Math.sign(out.y) * halfA : slide, b = onA ? slide : Math.sign(out.y) * halfB;
            return {
                out, at: { x: this.deCityCenter.x - cx + (a - b) * TAC_TILE_W / 2, y: this.deCityCenter.y - cy + (a + b) * TAC_TILE_H / 2 },
                foes: (face: { x: number; y: number }) => {
                    const B = this.defOutsideBase(k, { out, fwd: face, slide });
                    return this.spawns.filter(p => p.f === 1).map(p => ({ x: B.x + face.x * p.outFwd! + B.side.x * p.outSide! - cx, y: B.y + face.y * p.outFwd! + B.side.y * p.outSide! - cy }));
                },
            };
        };
        const gates = [gateOf(0), gateOf(1)] as const;
        // 优先扎大营，实在放不下才扎小营
        for (const half of [7, 5]) {
            const plan = gate ? gateSites(army, gates, (p, cells) => {
                const a = p.x / TAC_TILE_W + p.y / TAC_TILE_H, b = p.y / TAC_TILE_H - p.x / TAC_TILE_W;
                return Math.abs(a) < halfA + cells && Math.abs(b) < halfB + cells;
            }, SIEGE_FIELD_GAP, half * TAC_TILE_W) : siegeSites(army, this.siegeFrom, ringHalf, gates, SIEGE_FIELD_GAP, half * TAC_TILE_W);
            if (!plan) continue;
            this.siegeCamp = { ...plan.camp, half };
            if (gate) this.shapeGate(gate, army, plan.sites.map((t, k) => ({ ...t, at: gates[k].at })), { ...plan.camp, w: half * TAC_TILE_W });
            plan.sites.forEach((t, k) => { this.defFaces[k].fwd = { x: -t.fwd.x, y: -t.fwd.y }; });
            const turns = plan.sites.map(t => ({ ...t, base: { x: cx + t.base.x, y: cy + t.base.y } }));
            for (const p of this.portWaves(0).flat()) {
                const dx = p.x - base.x, dy = p.y - base.y, a = dx * fwd.x + dy * fwd.y, l = dx * side.x + dy * side.y;
                p.sites = turns.map(turn => ({ x: turn.base.x + turn.fwd.x * a + turn.side.x * l, y: turn.base.y + turn.fwd.y * a + turn.side.y * l, turn }));
            }
            this.siegeLanes = turns.map((t, k) => ({ from: t.base, to: { x: cx + gates[k].at.x, y: cy + gates[k].at.y } }));
            // 开战立绘已按来向定了左右，首批走同一侧的那个角
            const left = turns.findIndex(t => (t.base.x - cx) * from.x > 0), both = turns.every(t => (t.base.x - cx) * from.x > 0);
            const first = this.useSite(both ? undefined : left);
            this.defPost = first;
            this.defOutsideBaseCache = null;
            const { base: b, fwd: u, side: v } = turns[first];
            this.spawnBases[0] = { ...b };
            this.advanceVec = [u, { x: -u.x, y: -u.y }];
            this.sideVec = [v, { x: -v.x, y: -v.y }];
            return;
        }
        if (gate) this.shapeGate(gate, army, [], null);
    }

    /** 关隘迎敌的那面关墙：来向最近的一头。平的一路和陡的一路，随机一路冲关门、另一路冲旁边的关墙，往各自来的那边让开 */
    private gateFaces(gate: PassGate): { out: { x: number; y: number }; fwd: { x: number; y: number }; slide: number }[] {
        const { x, y } = this.siegeFrom, sy = x ? (gate.axis === 'a' ? x : -x) : y, sx = gate.axis === 'a' ? sy : -sy;
        const { fwd } = outsideFaces({ x: sx * TAC_TILE_H, y: sy * TAC_TILE_W })[0];
        const wide = GATE_HALF.cross * 0.6, first = Math.random() < 0.5;
        return [{ out: fwd, fwd, slide: first ? 0 : -sy * wide }, { out: fwd, fwd, slide: first ? sy * wide : 0 }];
    }

    /** 关隘的山水让开两军的来路和营寨：来路从关墙前往外渐渐放宽到整块阵地 */
    private shapeGate(gate: PassGate, army: { rear: number; half: number }, sites: readonly { at: { x: number; y: number }; base: { x: number; y: number }; fwd: { x: number; y: number }; side: { x: number; y: number } }[], camp: { x: number; y: number; w: number } | null): void {
        const cell = (x: number, y: number) => ({ x: x / TAC_TILE_W, y: y / TAC_TILE_H }), { out } = this.defFaces[0];
        const clearings: GateClearing[] = sites.map(({ at, base, fwd, side }) => ([[at, 0.45, 0], [at, -0.45, 0], [base, -1, army.rear], [base, 1, army.rear]] as const)
            .map(([p, k, back]) => cell(p.x + side.x * army.half * k - fwd.x * back, p.y + side.y * army.half * k - fwd.y * back)));
        if (camp) clearings.push([cell(camp.x - camp.w, camp.y), cell(camp.x, camp.y - camp.w / 2), cell(camp.x + camp.w, camp.y), cell(camp.x, camp.y + camp.w / 2)]);
        let seed = 0;
        for (const ch of this.defenderCityId ?? '') seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
        this.gateShape = gateShape(gate, Math.sign(out.y), clearings, seed);
    }

    /**
     * 攻方这一批从营寨哪一边出来：每批随机抽，同一座门最多连着两批；这一批和后面各批的出兵口一起挪过去。
     * 🔴 [2026-12-29 主人「第一批采用相对的出兵口，以后的几批，采用随机，这样，两军就不会在同一个地方，反复拉锯了」]
     */
    private useSite(want?: number, batch: readonly WarSpawn[] = []): 0 | 1 {
        const last = this.sitePick;
        const k = this.sitePick = want === 0 || want === 1 ? want : this.siteRun >= 2 ? (last === 0 ? 1 : 0) : Math.random() < 0.5 ? 0 : 1;
        this.siteRun = k === last ? this.siteRun + 1 : 1;
        for (const p of [...batch, ...this.portWaves(0).flat()]) if (p.sites) ({ x: p.x, y: p.y, turn: p.turn } = p.sites[k]);
        return k;
    }

    /**
     * 守方这一批在城外哪座门前列阵：不自己抽，攻方最新一批去哪座门就守哪座。
     * 🔴 [2026-12-28 主人「攻守双方的出兵口怎么对不上了？往往是攻方冲上上城去，守方却防守下城门」]
     */
    private useDefPost(): void {
        this.defPost = this.sitePick;
        this.defOutsideBaseCache = null;
    }

    /** 攻方全部出兵点（攻城战两处阵地都算）：地面布景按它让路 */
    attackSpots(): { x: number; y: number }[] {
        return this.spawns.filter(s => s.f === 0).flatMap((s): { x: number; y: number }[] => s.sites ?? [s]);
    }

    /** 第 f 方各批的出兵口：正编一批在前，接力武将按上场先后排在后面 */
    private portWaves(f: 0 | 1): WarSpawn[][] {
        return [this.spawns.filter(s => s.f === f), ...(this.relay?.reserves[f].map(w => w.ports) ?? [])];
    }

    /**
     * 同一批上阵的几员武将怎么站。主将队满编一千人，前后叠着站会排成几十排，压到营寨和城墙，所以：
     * 同一排的主将队并肩站在那一排正中；普通队按同排的位次对齐，后一员排在前一员身后（几员的阵型可以不同）；
     * 各员的翼队都在全军最外侧，同一侧前后叠成一列，中点和中排对齐。
     * 返回各口横挪、后撤多少（px）；这一批不足两支主将队时是空表。
     */
    private abreast(f: 0 | 1, ports: readonly WarSpawn[]): Map<WarSpawn, { side: number; back: number }> {
        const out = new Map<WarSpawn, { side: number; back: number }>(), live = ports.filter(p => p.pool > 0), leads = live.filter(p => p.commander);
        if (leads.length < 2) return out;
        const at = (p: WarSpawn): { fwd: number; lat: number } => {
            const o = p.turn?.base ?? this.spawnBases[f], u = p.turn?.fwd ?? this.advanceVec[f], v = p.turn?.side ?? this.sideVec[f];
            return { fwd: p.outFwd ?? (p.x - o.x) * u.x + (p.y - o.y) * u.y, lat: p.outSide ?? (p.x - o.x) * v.x + (p.y - o.y) * v.y };
        };
        // 每员武将的口按队序连在一起，队序回头就是换了一员
        const corps: WarSpawn[][] = [];
        live.forEach((p, i) => { if (!i || p.lane <= live[i - 1].lane) corps.push([]); corps[corps.length - 1].push(p); });
        const rows = new Map<number, { fwd: number; line: WarSpawn[][]; leads: WarSpawn[][] }>();
        const rowOf = (p: WarSpawn) => { const r = rows.get(p.row) ?? { fwd: at(p).fwd, line: [], leads: [] }; rows.set(p.row, r); return r; };
        const teams = corps.map(c => {
            const byRow = new Map<number, WarSpawn[]>();
            for (const p of c) if (!p.commander && !p.wing) { const q = byRow.get(p.row); if (q) q.push(p); else byRow.set(p.row, [p]); }
            for (const q of byRow.values()) { q.sort((a, b) => at(a).lat - at(b).lat); const r = rowOf(q[0]); while (r.line.length < q.length) r.line.push([]); }
            return byRow;
        });
        for (const byRow of teams) for (const [row, q] of byRow) {
            const { line } = rows.get(row)!, skip = (line.length - q.length) >> 1;
            q.forEach((p, i) => line[skip + i].push(p));
        }
        for (const p of leads) rowOf(p).leads.push([p]);
        const widthOf = (block: readonly WarSpawn[]): number => Math.max(...block.map(p => (this.filesOfSide(p.key, f) - 1) * marchSpacingOf(p.key) + 2 * this.radiusOf(p.key)));
        const deepOf = (p: WarSpawn): number => Math.ceil(p.pool / this.filesOfSide(p.key, f)) * marchDepthSpacingOf(p.key);
        let rear = Infinity;   // 前面各排叠完到了哪里：后一排从那儿往后站，不让前排叠起来的队压到身后的主将队
        let half = 0, top = -Infinity, mid = NaN;
        for (const [row, r] of [...rows].sort((a, b) => a[0] - b[0])) {
            const line = r.line.slice(), gap = r.line.length + r.leads.length > 5 ? 24 : r.leads.length ? 40 : 120;
            const front = Math.min(r.fwd, rear - 60), ahead = line.length >> 1;
            let deepest = 0;
            line.splice(ahead, 0, ...r.leads);
            const w = line.map(widthOf), wide = (q: readonly number[]): number => q.reduce((n, v) => n + v + gap, 0);
            // 有主将的那一排以主将们为中线，别的排各自居中
            let x = r.leads.length ? -wide(w.slice(0, ahead)) - (wide(w.slice(ahead, ahead + r.leads.length)) - gap) / 2 : -(wide(w) - gap) / 2;
            half = Math.max(half, -x, x + wide(w) - gap);
            line.forEach((block, i) => {
                let back = 0;
                for (const p of block) {
                    out.set(p, { side: x + w[i] / 2 - at(p).lat, back: back + at(p).fwd - front });
                    back += deepOf(p);
                }
                deepest = Math.max(deepest, back);
                x += w[i] + gap;
            });
            if (row === 1) mid = front - deepest / 2;
            top = Math.max(top, front);
            rear = front - deepest;
        }
        if (Number.isNaN(mid)) mid = (top + rear) / 2;   // 中排整排在两翼
        for (const dir of [-1, 1]) {
            const wing = corps.flatMap(c => c.filter(p => p.wing && Math.sign(at(p).lat - at(c.find(q => q.commander) ?? c[0]).lat) === dir));
            if (!wing.length) continue;
            const x = dir * (half + 60 + widthOf(wing) / 2);
            let front = Math.min(top, mid + (wing.reduce((n, p) => n + deepOf(p) + 60, 0) - 60) / 2);
            for (const p of wing) {
                out.set(p, { side: x - at(p).lat, back: at(p).fwd - front });
                front -= deepOf(p) + 60;
            }
        }
        return out;
    }

    /** 第 f 方每一队出场时占的地（以地图中心为原点）；同一批几员怎么站见 abreast（分批同 relayBatch） */
    troopBlocks(f: 0 | 1): TroopBlock[] {
        const fwd = this.advanceVec[f], side = this.sideVec[f];
        const back = new Map<number, number>(), shift = new Map<WarSpawn, { side: number; back: number }>();
        const waves = this.portWaves(f), batches: WarSpawn[][] = [];
        let batch = 0;
        for (const ports of waves) {
            const share = poolPop(ports);
            if (!batches.length || batch + share > this.sideCap * BATCH_FULL) { batches.push([]); batch = 0; }
            batches[batches.length - 1].push(...ports);
            batch += share;
        }
        for (const ports of batches) for (const [p, d] of this.abreast(f, ports)) shift.set(p, d);
        const heads = new Set(batches.map(b => b[0]));
        return waves.flatMap(ports => {
            const share = poolPop(ports);
            if (heads.has(ports[0])) back.clear();
            const allOut = share <= this.sideCap * BATCH_FULL;
            // 单将的主将队头一批就出完，以后各批由九队分满一万，每队多站一排
            const quota = this.sideCap / (waves.length === 1 && share > this.sideCap * BATCH_FULL ? SIDE_LANES - 1 : SIDE_LANES);
            return ports.filter(p => p.pool > 0).map(p => {
                const files = this.filesOfSide(p.key, f), sp = marchDepthSpacingOf(p.key);
                const ranks = Math.ceil((allOut ? p.pool : Math.min(p.pool, quota / Math.max(1, p.pop))) / files);
                const at = shift.get(p), ahead = at ? 0 : back.get(p.lane) ?? 0, d = at?.side ?? 0, b = at?.back ?? 0;
                if (!at) back.set(p.lane, ahead + ranks * sp);
                return {
                    front: { x: p.x - this.worldCX + side.x * d - fwd.x * b, y: p.y - this.worldCY + side.y * d - fwd.y * b }, fwd, side,
                    half: (files - 1) / 2 * marchSpacingOf(p.key) + this.radiusOf(p.key),
                    depth: ahead + (ranks - 1) * sp + this.radiusOf(p.key),
                };
            });
        });
    }

    private async prepareCampTentColors(images: Scene13WarLayer['campTentImages']): Promise<void> {
        const factions = [this.paintFaction(0), this.paintFaction(1)];
        const colors = factions.map(faction => FactionTintSystem.getTintHex(faction) ?? HISTORICAL_FACTION_COLORS[faction]);
        const sidesByTent = new Map<string, Set<0 | 1>>();
        for (const sprite of this.decorSprites) {
            const side = sprite.campTentSide;
            if (side === undefined || !colors[side]) continue;
            const sides = sidesByTent.get(sprite.asset) ?? new Set<0 | 1>();
            sides.add(side);
            sidesByTent.set(sprite.asset, sides);
        }

        await Promise.all([...sidesByTent].map(async ([asset, sides]) => {
            const path = BUILDING_BASE_URL + asset.slice('BUILDING:'.length);
            const base = new Image();
            const mask = new Image();
            base.src = path + '/preview.png';
            mask.src = path + '/frames.pc.png';
            try {
                await Promise.all([base.decode(), mask.decode()]);
            } catch {
                return; // 素材未能解码时沿用原帐幕贴图。
            }
            const width = base.naturalWidth;
            const height = base.naturalHeight;
            for (const side of sides) {
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                if (!ctx) continue;
                // preview 对应第一帧，只取原生遮罩的第一格。
                ctx.drawImage(mask, 0, 0, width, height, 0, 0, width, height);
                const maskPixels = ctx.getImageData(0, 0, width, height).data;
                ctx.clearRect(0, 0, width, height);
                ctx.drawImage(base, 0, 0);
                const pixels = ctx.getImageData(0, 0, width, height);
                const rgb = Number.parseInt(colors[side].replace(/^#/, ''), 16);
                tintMaskPixels(pixels.data, maskPixels, { r: (rgb >> 16) & 255, g: (rgb >> 8) & 255, b: rgb & 255 }, 0, 0);
                ctx.putImageData(pixels, 0, 0);
                images[side].set(asset, canvas);
            }
        }));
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
        this.deCityPiecesReady = null;
        if (this.deCityGround) { this.deCityGround.remove(); this.deCityGround = null; }
    }

    /** 晋级赛第 wave+1 批（wave 从 0 起）：本方开局抽定的这一批出兵口（上门/下门与落点随机），朝向与首批相同（水平对阵） */
    private tournamentWaveTurn(f: 0 | 1, wave: number): NonNullable<WarSpawn['turn']> {
        const b = this.tournament!.gates[f][wave];
        return {
            base: { x: this.worldCX + b.x, y: this.worldCY + b.y },
            fwd: this.advanceVec[f],
            side: this.sideVec[f],
        };
    }
    /** 本兵所在分队出兵口的转角：攻城战攻方按自己出生的那处，其余按分队当前的口；换了阵营、口不是本方的不算 */
    private laneTurn(m: { f: number; lane?: number; post?: WarMan['post'] }): WarSpawn['turn'] {
        if (m.post?.turn && m.post.f === m.f && m.post.lane === m.lane) return m.post.turn;
        const sp = m.lane === undefined ? undefined : this.spawns[m.lane];
        return sp && sp.f === m.f ? sp.turn : undefined;
    }
    /** 本兵的前进轴：出兵口转过角度就按口自己的轴，否则＝本方 advanceVec */
    fwdOf(m: { f: number; lane?: number; post?: WarMan['post'] }): { x: number; y: number } {
        return this.laneTurn(m)?.fwd ?? this.advanceVec[m.f as 0 | 1];
    }
    /** 本兵的横向轴：同 fwdOf，否则＝本方 sideVec */
    sideOf(m: { f: number; lane?: number; post?: WarMan['post'] }): { x: number; y: number } {
        return this.laneTurn(m)?.side ?? this.sideVec[m.f as 0 | 1];
    }

    /** 晋级赛的冰河冻实了：兵在冰上按平地走，没有水花，尸体倒在冰面上 */
    solidIce(): boolean {
        return !!this.tournament && !!this.groundLayerGL?.isIce;
    }

    isWaterAt(screenX: number, screenY: number): boolean {
        if (this.solidIce()) return false;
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

    /**
     * 🔴 [2026-12-07 主人令「把主将和玩家的出兵口也挪到陆地上」] 地面层就绪后（画面淡入前）调用：
     * 落在水里的出兵口挪到最近的陆地，该队已排好的首波兵（含玩家）跟着平移同一段，阵形不变。
     * 攻城守方的出兵口在城里（城基已整平），不挪。冰面不算水。
     */
    nudgeSpawnsOntoLand(): void {
        // 有没有护城河，要等地图载入才最后定下：首批守军按定下来的重新站一次
        if (this.deCity && this.marching) {
            this.defOutsideBaseCache = null;
            this.standOffWall(this.men.filter(m => m.outside1));
        }
        if (!this.groundLayerGL || this.groundLayerGL.isIce) return;
        // 营盘是整平的干地，挪队时别挪进营里
        const posts = this.decorSprites.filter(s => s.campCorner);
        const camps = Array.from({ length: posts.length >> 2 }, (_, i) => posts.slice(i * 4, i * 4 + 4)).map(q => ({
            c: { x: q.reduce((n, s) => n + s.x, 0) / 4, y: q.reduce((n, s) => n + s.y, 0) / 4 },
            w: (Math.max(...q.map(s => s.x)) - Math.min(...q.map(s => s.x))) / 2,
        }));
        for (const port of this.troopPools) for (const sp of port.sites ?? [port]) {
            if (this.deCity && port.f === 1) continue;
            // 首批按已排出的槽位算，接力武将按一批能出的兵算。两个攻城口各有自己的朝向。
            const fwd = sp.turn?.fwd ?? this.advanceVec[port.f], side = sp.turn?.side ?? this.sideVec[port.f];
            const { side: ds, back: db } = port.shift ?? { side: 0, back: 0 }, sx = side.x * ds - fwd.x * db, sy = side.y * ds - fwd.y * db;   // 这一队实际站在口旁边多远
            if (!this.inOpenWater(sp.x + sx, sp.y + sy)) continue;
            const files = this.filesOfSide(port.key, port.f), radius = this.radiusOf(port.key);
            const count = port.slotN || Math.floor(this.sideCap / SIDE_LANES / Math.max(1, port.pop));
            let half = (files - 1) / 2 * marchSpacingOf(port.key) + radius;
            let depth = (Math.ceil(count / files) - 1) * marchDepthSpacingOf(port.key) + radius;
            // 几员同一批：身后还排着别员的兵，挪的时候连他们一起留够地方
            // 兵只站在当前那一处：分两处城门出兵的口，量另一处时也拿这一处的阵形，不能拿这一处的兵去量那一处的位置
            if (port.shift && !port.commander && this.spawns[port.lane] === port) {
                const u = port.turn?.fwd ?? this.advanceVec[port.f], v = port.turn?.side ?? this.sideVec[port.f];
                const ox = port.x + v.x * port.shift.side - u.x * port.shift.back, oy = port.y + v.y * port.shift.side - u.y * port.shift.back;
                for (const m of this.men) {
                    if (m.f !== port.f || m.lane !== port.lane) continue;
                    const dx = m.x - ox, dy = m.y - oy, r = this.radiusOf(m.key);
                    depth = Math.max(depth, r - dx * u.x - dy * u.y);
                    half = Math.max(half, r + Math.abs(dx * v.x + dy * v.y));
                }
            }
            let best: { x: number; y: number } | null = null;
            for (let r = 48; r <= 1200 && !best; r += 48) {
                let bestD = Infinity;
                for (let k = 0; k < 24; k++) {
                    const a = (k / 24) * Math.PI * 2;
                    const [x, y] = this.fieldBound(sp.x + sx + Math.cos(a) * r, sp.y + sy + Math.sin(a) * r);
                    if (this.inOpenWater(x, y)) continue;
                    if (!this.tournament) {
                        const dx = x - this.worldCX, dy = y - this.worldCY;
                        if (Math.max(Math.abs(dx), Math.abs(dx - fwd.x * depth)) + Math.abs(side.x) * half > FORMATION_HALF_W
                            || Math.max(Math.abs(dy), Math.abs(dy - fwd.y * depth)) + Math.abs(side.y) * half > FORMATION_HALF_H) continue;
                        if (camps.some(k => !clearOf(k.c, k.w, { front: { x, y }, fwd, side, half, depth }))) continue;
                    }
                    // 同一圈里取离本方后方最近的点（往自家阵后上岸，不往敌阵冲）
                    const back = (x - sp.x) * fwd.x + (y - sp.y) * fwd.y;
                    if (back < bestD) { bestD = back; best = { x: x - sx, y: y - sy }; }
                }
            }
            if (!best) continue;
            const dx = best.x - sp.x, dy = best.y - sp.y, now = port.x === sp.x && port.y === sp.y;
            sp.x = best.x; sp.y = best.y;
            if (!now) continue;
            if (sp !== port) { port.x = best.x; port.y = best.y; }
            // 同一批几支主将队并排站，各挪各的；普通队整个阵位一起挪
            const first = this.spawns[port.lane];
            if (first !== port && !port.leads) continue;
            const posts = new Set<NonNullable<WarMan['post']>>();
            for (const m of this.men) {
                if (m.f !== port.f || m.lane !== port.lane || (port.leads && (m.leads ?? first?.leads) !== port.leads)) continue;
                if (m.post && !posts.has(m.post)) { posts.add(m.post); m.post.x += dx; m.post.y += dy; }
                m.x += dx; m.y += dy; m.tx += dx; m.ty += dy;
                m.prevX += dx; m.prevY += dy; m.anchorX += dx; m.anchorY += dy; m.y0 += dy;
            }
        }
    }

    /** 站在没封冻的水里（冰面上不算涉水） */
    private inOpenWater(x: number, y: number): boolean {
        return !this.groundLayerGL?.isIce && this.isWaterAt(x, y);
    }

    /**
     * 🔴 [2026-12-07 主人定·CC 方案「半渡而击」] 涉水交战：《孙子》「令半济而击之，利」——
     * 水里立足不稳、列不成阵。岸上打水里 ×1.25，水里打岸上 ×0.75（与高打低同一档）；双方都在水里或都在岸上 ×1。
     * attacker 传 null＝建筑放箭（建筑不在水里）。
     */
    waterDmgMul(attacker: { x: number; y: number } | null, foe: { x: number; y: number }, foeIsBuilding: boolean): number {
        const aWet = !!attacker && this.inOpenWater(attacker.x, attacker.y);
        const fWet = !foeIsBuilding && this.inOpenWater(foe.x, foe.y);
        return aWet === fWet ? 1 : (fWet ? WATER_FOE_WET_DMG : WATER_SELF_WET_DMG);
    }

    /** 细分地形行军速度系数：水体减65%（×0.35）、沼泽减20%（×0.8）、树林减30%（×0.7）、平地 ×1.0 */
    terrainSpeedAt(screenX: number, screenY: number): number {
        if (this.groundLayerGL && this.canvas) {
            if (this.solidIce() && this.groundLayerGL.isWaterAt(screenX, screenY, this.worldCX * 2, this.worldCY * 2)) return 1.0;
            return this.groundLayerGL.terrainSpeedAt(screenX, screenY, this.worldCX * 2, this.worldCY * 2);
        }
        return this.isWaterAt(screenX, screenY) ? 0.35 : 1.0;   // 2026-11-26 水体减 65%
    }

    /** 野战地形代价寻路器：GL 地面就绪后建一次；每秒查一次挡路件（立着的墙门、挂碰撞的建筑）有没有变，变了重标代价 */
    /**
     * 🔴 [2026-12-21 主人「从城里走出来要三道城墙……卡墙怎么办」] 晋级赛双方各一台：自家要塞门对自家兵不算挡路（碰撞本就放行自家门），
     *    路线才会从门里穿出城；原来门和墙同价，出城的兵照直顶墙。非晋级赛只用 [0]。
     * 忍者用 [2]：只算水、林、沼泽，墙和房屋不算挡路（terrainRouterNow(f, true)）。
     */
    private terrainRouterNow(f: 0 | 1, ninja = false): TerrainRouter | null {
        if (!this.groundLayerGL || !this.canvas) return null;
        const side = this.tournament ? f : 0;
        const routers = this.terrainRouter;
        if (!routers[0]) {
            routers[0] = new TerrainRouter(this.worldCX - TAC_MAP_HALF_W, this.worldCY - TAC_MAP_HALF_H,
                TAC_MAP_HALF_W * 2, TAC_MAP_HALF_H * 2, (x, y) => this.terrainSpeedAt(x, y));
            this.terrainRouterSig = -1;
            this.terrainRouterCheckSec = -99;
        }
        if (this.tournament && !routers[1]) {
            routers[1] = new TerrainRouter(this.worldCX - TAC_MAP_HALF_W, this.worldCY - TAC_MAP_HALF_H,
                TAC_MAP_HALF_W * 2, TAC_MAP_HALF_H * 2, routers[0]);
            this.terrainRouterSig = -1;
        }
        if (ninja) {
            return routers[2] ??= new TerrainRouter(this.worldCX - TAC_MAP_HALF_W, this.worldCY - TAC_MAP_HALF_H,
                TAC_MAP_HALF_W * 2, TAC_MAP_HALF_H * 2, routers[0]);
        }
        if (this.battleSec - this.terrainRouterCheckSec >= 1) {
            this.terrainRouterCheckSec = this.battleSec;
            const list: { x: number; y: number; r: number; building?: boolean }[] = [];
            const gates: [{ x: number; y: number; r: number }[], { x: number; y: number; r: number }[]] = [[], []];
            for (const b of this.wallGates) {
                if (!this.wallStanding(b)) continue;
                const pts = b.extraSprites ? [b.sprite, ...b.extraSprites] : [b.sprite];
                for (const sp of pts) {
                    list.push({ x: sp.x, y: sp.y, r: 40 });
                    // 门只占门线本身的格（r 小），不把两侧墙段所在格也算成门
                    if (this.tournament && b.key === 'STONE_GATE') gates[b.f].push({ x: sp.x, y: sp.y, r: 4 });
                }
            }
            for (const b of [...this.defBuildings, ...this.campWalls]) {
                if (b.campFence && b.key === 'STONE_GATE') continue;   // 营门算路，敌人到门前砍开
                const ob = b.sprite.obstruction;
                if (ob && !b.sprite.obstructionDisabled && !b.sprite.destroyed) list.push({ x: b.sprite.x, y: b.sprite.y, r: Math.max(ob.x, ob.y) * TAC_TILE_H, building: true });
            }
            if (list.length !== this.terrainRouterSig) {
                this.terrainRouterSig = list.length;
                routers[0].setBlockers(list, gates[0], gates[1]);
                routers[1]?.setBlockers(list, gates[1], gates[0]);
            }
        }
        return routers[side];
    }

    /**
     * 野战涉水绕行。
     * 🔴 [2026-12-21 主人「士兵不是会绕道吗，怎么还往水里走？能绕就绕，除非走水更快，才下水」]
     *    取代 11-30 的「往前探 100px、±90° 挑陆地」：那一版看不到湖对岸，大湖照样蹚。
     *    现在离目标远时，每 0.4 秒比一次「直线蹚过去的耗时」和「全图最快路线的耗时」（地形代价寻路，见 TerrainRouter）：
     *    绕路更快就沿最快路线走，否则照直走、该下水就下水。本帧算图名额用完的兵，暂用旧的就近探路。
     * 水仍可通行（10-11 不设不可通行区）。攻城战不用；离目标 < WADE_MIN_DIST 只在「人在水里、目标在岸上」时就近找岸。返回单位方向。
     */
    wadeDir(m: WarMan, ux: number, uy: number, dist: number, dt: number): [number, number] {
        // 🔴 [2026-12-07 主人令「让士兵尽快找陆地，不要一直在水中」] 人在水里、目标在岸上时，离目标近也照样找岸走
        //    （探距缩到目标距离以内）；目标本身在水里就不绕。
        const nearShoreOut = !this.deCity && dist >= 1 && dist < WADE_MIN_DIST
            && this.inOpenWater(m.x, m.y) && !this.inOpenWater(m.x + ux * dist, m.y + uy * dist);
        if (this.deCity || (dist < WADE_MIN_DIST && !nearShoreOut)) { m.wadeAng = undefined; return [ux, uy]; }
        const probe = Math.min(WADE_PROBE, dist);
        m.wadeT = (m.wadeT ?? (m.zid % 8) * 0.05) - dt;   // 首次按 zid 错开重算时刻
        let routed = false;
        if ((m.wadeT <= 0 || m.wadeAng === undefined) && dist >= WADE_MIN_DIST) {
            const wp = this.terrainRouterNow(m.f as 0 | 1, isNinja(m.key))?.steer(m.x, m.y, m.x + ux * dist, m.y + uy * dist, this.battleSec, !!m.wadeAng);
            // 本帧算图名额用完：已有方向的兵保持原方向、下一帧再算（wadeT 不重置），刚起步的兵才用旧的就近探路
            if (wp === undefined && m.wadeAng !== undefined) routed = true;
            if (wp !== undefined) {
                routed = true;
                m.wadeT = 0.4;
                m.wadeAng = wp ? Math.atan2(ux * (wp.y - m.y) - uy * (wp.x - m.x), ux * (wp.x - m.x) + uy * (wp.y - m.y)) : 0;
            }
        }
        if (!routed && (m.wadeT <= 0 || m.wadeAng === undefined)) {
            m.wadeT = 0.4;
            const wet = (x: number, y: number) => (this.terrainSpeedAt(x, y) < 0.5 ? 0.35 : 1);
            let best = 0, bestScore = -1;
            for (const off of WADE_OFFSETS) {
                const c = Math.cos(off), s = Math.sin(off);
                const px = m.x + (ux * c - uy * s) * probe;
                const py = m.y + (ux * s + uy * c) * probe;
                const [bx, by] = this.fieldBound(px, py);
                if (Math.abs(bx - px) + Math.abs(by - py) > 1) continue;   // 探点出图：不选
                const score = c * wet(px, py) * (off === (m.wadeAng ?? 0) ? 1.1 : 1);
                if (score > bestScore) { bestScore = score; best = off; }
            }
            m.wadeAng = best;
        }
        const a = m.wadeAng ?? 0;
        if (a === 0) return [ux, uy];
        const c = Math.cos(a), s = Math.sin(a);
        return [ux * c - uy * s, ux * s + uy * c];
    }

    private readonly arcNear: WarMan[] = [];
    /**
     * 🔴 [2026-12-23 主人令「远程士兵如果前面有人挤不进去的情况下，请改为绕行，最后形成半月的阵型」「不用太刻意，真实点最好」]
     * 远程兵够不着敌人、往前挤又挤不动（卡住 STUCK_IDLE_SEC）、身后也没有自己人（最后一排）⇒ 往一边绕：从正前方往外每 20° 一档找最小的空当，
     * 贴着人墙外沿走，前面一空就插进去；stepMan 里一进射程就停步放箭 ⇒ 后排往两翼散开，自然弯成弧。不摆固定位置。
     *   · 先挤后绕、夹在中间的不绕：试过一上来就绕，前 12 秒射得到的人少三四成；前排要靠后面挤着才叠得出两三层。自检 tools/check-ranged-arc.mts。
     *   · 挡路的只算**站着的**自己人（在打的、站着等的），走着的不算。近战不走这里。
     *   · 绕哪边：空当近的一边 → 站的人少的一边 → 离本军重心远的一边（中间往两头分）。
     *   · 主将队不绕（2026-12-31 主人令「主将队，不要绕路打」）：前面一空就往前挤。
     *   · 弓骑兵画圆包围（2027-01-01 主人令「采用DE的画圆包围」）：前面一挡住就绕，不必等卡住、不必是最后一排，也可以绕到敌人背后。
     *   · 其余远程兵不往敌人背后绕。绕不通（没空当、撞墙撞树走不动）就回去照旧挤，RANGED_ARC_REST 秒后再说，免得来回走。
     * 返回绕行方向（单位向量）；undefined＝不绕。每 0.2 秒重算一次。
     */
    private rangedArcDir(m: WarMan, foe: WarMan, ux: number, uy: number): [number, number] | undefined {
        const now = this.battleSec;
        const stuck = m.stuckT > STUCK_IDLE_SEC;
        const ring = isHorseArcher(WAR_TYPES[m.key]);
        let a = m.arc;
        if (!a?.off && ((!stuck && !ring) || (a && now < a.next))) return undefined;
        if (!a) a = m.arc = { off: 0, next: 0, from: 0 };
        if (now >= a.next) {
            a.next = now + 0.2;
            const near = this.arcNear;
            near.length = 0;
            let crowd = 0;   // 正数＝正侧站的人多
            const cx = (m.x / CELL_S) | 0, cy = (m.y / CELL_S) | 0;
            for (let gx = cx - 4; gx <= cx + 4; gx++) {
                for (let gy = cy - 4; gy <= cy + 4; gy++) {
                    const cell = this.gs.get(HKEY(gx, gy));
                    if (!cell) continue;
                    for (const o of cell) {
                        if (o === m || o.f !== m.f || o.hp <= 0) continue;
                        const dx = o.x - m.x, dy = o.y - m.y;
                        const lat = dy * ux - dx * uy, back = -(dx * ux + dy * uy);
                        if (!ring && !a.off && back > 8 && back < 80 && Math.abs(lat) < 14) return undefined;   // 身后还有自己人：不是最后一排
                        if (o.st === 0 && !o.idlePose) continue;
                        near.push(o);
                        crowd += Math.sign(lat);
                    }
                }
            }
            const rm = this.radiusOf(m.key), pad = m.sepPad ?? SEP_PAD_FOOT;
            const fwd = this.fwdOf(m);
            const behind = (m.x - foe.x) * fwd.x + (m.y - foe.y) * fwd.y;   // 正数＝已在敌人背后
            const open = (off: number): boolean => {
                const c = Math.cos(off), s = Math.sin(off);
                const vx = ux * c - uy * s, vy = ux * s + uy * c;
                if (!ring && off !== 0 && behind + (vx * fwd.x + vy * fwd.y) * RANGED_ARC_LOOK > Math.max(0, behind)) return false;
                for (const o of near) {
                    const gap = rm + (o.sepR ?? rm) + Math.max(pad, o.sepPad ?? SEP_PAD_FOOT) - 2;
                    const dx = o.x - m.x, dy = o.y - m.y;
                    const along = dx * vx + dy * vy;
                    if (along > 0 && along < gap + RANGED_ARC_LOOK && Math.abs(dy * vx - dx * vy) < gap) return false;
                }
                return true;
            };
            const first = (side: number): number => RANGED_ARC_OFFS.find((o) => open(o * side)) ?? Infinity;
            if (open(0)) {
                a.off = 0;
            } else {
                let side = Math.sign(a.off);
                if (!side) {
                    const p = first(1), n = first(-1);
                    const cen = this.enemyCen[m.f];   // 名字叫 enemyCen，下标＝阵营：这里取的是本军重心
                    const out = cen ? (m.y - cen.y) * ux - (m.x - cen.x) * uy : m.jy;
                    side = Math.abs(p - n) > 0.5 ? (p < n ? 1 : -1) : Math.abs(crowd) > 2 ? (crowd > 0 ? -1 : 1) : out >= 0 ? 1 : -1;
                    a.from = now;
                }
                const off = stuck && now - a.from > 0.8 ? Infinity : first(side);
                if (off === Infinity) { a.off = 0; a.next = now + RANGED_ARC_REST; } else a.off = off * side;
            }
        }
        if (!a.off) return undefined;
        const c = Math.cos(a.off), s = Math.sin(a.off);
        return [ux * c - uy * s, ux * s + uy * c];
    }

    /** r 以内正冲着 m 来的最近的近战敌兵 */
    private meleeChaser(m: WarMan, r: number): WarMan | null {
        let best: WarMan | null = null, bd = r * r;
        const n = Math.ceil(r / CELL_S), cx = (m.x / CELL_S) | 0, cy = (m.y / CELL_S) | 0;
        for (let gx = cx - n; gx <= cx + n; gx++) for (let gy = cy - n; gy <= cy + n; gy++) {
            for (const o of this.gs.get(HKEY(gx, gy)) ?? []) {
                if (o.f === m.f || o.hp <= 0 || o.foe !== m) continue;
                const d = (o.x - m.x) ** 2 + (o.y - m.y) ** 2;
                if (d < bd && this.statsFor(o.key, o.f, o.hero === true).dmgType === 'melee') { bd = d; best = o; }
            }
        }
        return best;
    }

    /** 骑兵冲锋的移速倍率（见 CAVALRY_CHARGE_MOVE）。追正在边跑边射的弓骑按平常速度：那一套距离与路程上限是按平常速度调的 */
    private chargeMul(m: WarMan, foe: WarMan | WarBuilding | null | undefined, spdK: number): number {
        return foe && !('sprite' in foe) && foe.hp > 0 && !foe.kiting && spdK >= 1 && !m.siegeW && canCharge(WAR_TYPES[m.key]) ? CAVALRY_CHARGE_MOVE : 1;
    }

    // 🔴 [2026-10-29 主人令「上坡40%」；2026-11-01 主人令「下坡 +20% 加速」]：上坡减速 40%（×0.6），下坡加速 20%（×1.2），平地 ×1.0
    private static readonly UPHILL_SPEED_K = 0.6;
    private static readonly DOWNHILL_SPEED_K = 1.2;
    /** 坡度移速系数：沿本帧移动方向 (ux, uy) 前探一小段，前方地面高程高于脚下 → ×0.6（上坡）；低于脚下 → ×1.2（下坡）；平地 ×1.0 */
    uphillSpeedK(x: number, y: number, ux: number, uy: number): number {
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
            !!this.tournament,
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

    /** 开战前最多等 GL 地面多久（毫秒）；超时照常开打。
     *  🔴 [2026-12-22 主人「开战不显示地图，总是显示战略地图，要等下才行」] 原来 5 秒，晋级赛要塞地面常常更久，到点就露出战略地图。
     *  须小于素材「30 秒毫无进展」判负的时限。 */
    static readonly GL_GROUND_WAIT_MS = 25_000;
    /** 本场 GL 地面还在生成（就绪、失败、超时都算结束）；期间不淡入战场 */
    groundLoading = false;

    /** 懒加载地物素材，命中缓存即返回（见 scene13/Scene13NatureAssets.ts） */
    ensureNatureAsset(asset: string): void {
        if (import.meta.env.DEV && this.natureTick === 0) perfDoctor.registerCache({
            name: 'Scene13WarLayer:natureCache(地物建筑图)', where: 'src/ui/Scene13WarLayer.ts:natureCache',
            entries: () => Object.keys(this.natureCache).length,
            bytes: () => Object.values(this.natureCache).reduce((n, na) => n + natureAssetBytes(na), 0),
            limitKind: 'bytes', limitValue: NATURE_CACHE_MAX_BYTES,
        });
        this.natureUsed.set(asset, ++this.natureTick);
        if (this.natureCache[asset]) return;
        const na: NatureAsset = { img: null, meta: null };
        this.natureCache[asset] = na;
        loadNatureAsset(asset, na, () => this.buildingStyleFor(1));
    }

    plazaImgs: Record<string, HTMLImageElement> = {};
    plazaMasks: Record<string, HTMLCanvasElement> = {};

    // ── 素材：按需加载 + 去绿幕 + 染色（同 __war.html / 主游戏启动管线）──
    // ── 抠绿 Worker（主线程零阻塞，见 DechromaWorker）──
    dechromaWorker: Worker | null = null;
    dechromaMsgId = 0;
    dechromaCallbacks: Map<number, (dataUrl: string) => void> = new Map();

    /** 见 scene13/Scene13UnitAssets.ts */
    loadDynMeta(dir: string): Promise<{ dyn: NonNullable<WarBank['dyn']>; frames: Record<string, number>; dur: Record<string, number> } | null> { return loadDynMeta.call(this, dir); }

    /** 见 scene13/Scene13UnitAssets.ts */
    private preserveCompletedBank(): void { preserveCompletedBank.call(this); }

    /** 见 scene13/Scene13UnitAssets.ts */
    ensureType(key: string, side: 0 | 1): void { ensureType.call(this, key, side); }

    /** 见 scene13/Scene13UnitAssets.ts */
    ensureProj(key: string): void { ensureProj.call(this, key); }

    /** 见 scene13/Scene13UnitAssets.ts */
    ensureFx(type: string): void { ensureFx.call(this, type); }

    /** 生成一次性 DE 攻击特效（爆炸/炮口焰），独立生命周期，不挂兵相位。 */
    spawnFx(type: string, x: number, y: number, dir: number): void {
        this.ensureFx(type);
        this.fxs.push({
            type, x, y, dir,
            t: 0,
            dur: FX_DUR[type] ?? 0.3,
            scale: FX_SCALE[type] ?? 1,
        });
    }

    /** 晋级赛以发声瞬间的画面为准。镜头外的战斗逐渐退远，仍能听见来向。 */
    playBattleSound(key: SoundKey, x: number, y: number, volumeScale = 1): void {
        if (!this.active || this.over) return;   // 战后残局/已收场不再起任何战场音效
        const cv = this.canvas;
        if (!this.tournament || !cv?.width || !cv.height) {
            audioManager.play(key, volumeScale === 1 ? undefined : { volumeScale });
            return;
        }
        const pan = 2 * ((x - this.worldCX) * this.tacticalZoom + this.tacticalPanX) / cv.width;
        const depth = 2 * ((y - this.worldCY) * this.tacticalZoom + this.tacticalPanY) / cv.height;
        const distance = Math.max(1, Math.abs(pan), Math.abs(depth));
        audioManager.play(key, { pan, volumeScale: volumeScale * Math.max(0.32, 1 / distance) });
    }

    /** 在地面留下焦土或巨石碎土坑（水里不留） */
    addBattleScorch(x: number, y: number, radius: number, kind: ScorchKind = 'fire'): void {
        if (!this.battleLook || this.isWaterAt(x, y)) return;
        const gx = x - (this.worldCX - TAC_MAP_HALF_W);
        const gy = (y - this.elevationLiftAt(x, y)) - (this.worldCY - TAC_MAP_HALF_H);
        this.scarGround.addScorch(gx, gy, radius, kind, x * 7 + y * 13);
    }

    /** 取本方军团用于推攻城车的随行步兵兵种 key（复用场上/兵池已有步兵贴图，零跨文化穿帮） */
    siegeCrewKeyFor(f: 0 | 1): string {
        const hit = this.crewUnitCache[f];
        if (hit) return hit;
        const cands: string[] = [];
        for (const p of this.troopPools) if (p.f === f) cands.push(p.key);
        for (const m of this.men) if (m.f === f && !m.siegeW && !m.hero) cands.push(m.key);
        const chosen = pickCrewInfantryKey(cands);
        this.crewUnitCache[f] = chosen;
        this.ensureType(chosen, f);
        return chosen;
    }

    /** 爆炸特效：径向对称（单组 1 向），dir 取 0。 */
    explode(type: 'FX_EXPLOSION' | 'FX_PETARD', x: number, y: number): void {
        this.spawnFx(type, x, y, 0);
        this.addBattleScorch(x, y, type === 'FX_PETARD' ? 32 : 24, 'fire');
        this.playBattleSound('explosion', x, y);
    }

    /** 投石/巨石落地冲击：DE 烟尘碎石飞溅 + 攻城撞击音效（非火药爆炸）。 */
    private siegeImpact(x: number, y: number): void {
        this.spawnFx('FX_TREBUCHET_SMOKE', x, y, 0);
        this.addBattleScorch(x, y, 22, 'crater');
        this.playBattleSound('siege_impact', x, y);
    }

    /** 火枪/宋火铳枪口硝烟残留：独立于弹丸生命周期，顺全局风向（从左向右）缓慢飘散淡出。 */
    private spawnGunSmoke(ox: number, oy: number, ang: number, isHeavy: boolean): void {
        const count = isHeavy ? 3 : 2;
        for (let i = 0; i < count; i++) {
            const kick = (isHeavy ? 12 : 8) + Math.random() * 8;
            const spread = (Math.random() - 0.5) * 0.55;
            // 全局风向统一从左向右（vx 额外叠加正向风速），轻微上浮模拟热烟升腾
            const vx = Math.cos(ang + spread) * kick * 0.45 + 14 + Math.random() * 12;
            const vy = Math.sin(ang + spread) * kick * 0.35 - (5 + Math.random() * 6);
            this.gunSmokes.push({
                x: ox + (Math.random() - 0.5) * 4,
                y: oy + (Math.random() - 0.5) * 3,
                vx, vy,
                r0: (isHeavy ? 6.5 : 4.2) + Math.random() * 2.2,
                r1: (isHeavy ? 18 : 12.5) + Math.random() * 4.5,
                t: 0,
                dur: (isHeavy ? 0.85 : 0.62) + Math.random() * 0.32,
                alpha: (isHeavy ? 0.42 : 0.32) + Math.random() * 0.08,
            });
        }
        if (this.gunSmokes.length > 360) {
            this.gunSmokes.splice(0, this.gunSmokes.length - 360);
        }
    }

    /** 火器炮口焰：发射瞬间喷出 DE 炮口焰特效（按兵种口径选 MUZZLE_*）+ 枪口硝烟残留 + 开火音效。 */
    private spawnFirearmMuzzle(m: WarMan, ax: number, ay: number): void {
        const type = FIREARM_MUZZLE[m.key] ?? 'FX_MUZZLE_HAND';
        const ang = Math.atan2(ay, ax);
        const lift = this.elevationLiftAt(m.x, m.y);
        const ox = m.x + Math.cos(ang) * UNIT_PX * 0.55;
        const oy = m.y + Math.sin(ang) * UNIT_PX * 0.55 - UNIT_PX * 0.42 - lift;
        const isHeavy = type === 'FX_MUZZLE_BOMBARD' || type === 'FX_MUZZLE_ORGAN';
        this.spawnFx(type, ox, oy, this.dir8(ax, ay));
        this.spawnGunSmoke(ox, oy, ang, isHeavy);
        // 音效：火炮（bombard/organ）走低沉炮声，火枪（hand/conq）走清脆枪声（cooldown 节流）
        this.playBattleSound(isHeavy ? 'naval_cannon_fire' : 'gun_fire', ox, oy);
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

    /** 火矛手充能喷火（DE 进战先喷）：3 发短程火铳弹 + 矛头火焰喷射 + 黑火药硝烟残留。 */
    private fireLanceVolley(m: WarMan, foe: WarMan): void {
        const ax = foe.x - m.x, ay = foe.y - m.y;
        const ad = Math.hypot(ax, ay) || 1;
        const ang = Math.atan2(ay, ax);
        const muzzleOff = UNIT_PX * 0.5;
        const mx = m.x + Math.cos(ang) * muzzleOff;
        const my = m.y + Math.sin(ang) * muzzleOff - UNIT_PX * 0.45;
        const lift = this.elevationLiftAt(m.x, m.y);
        const flightLen = Math.max(28, Math.min(ad, 170) - muzzleOff * 0.6);
        this.ensureProj('PROJ_FIRE_LANCER');
        for (let v = 0; v < FIRE_LANCER_VOLLEY; v++) {
            const spread = (Math.random() - 0.5) * 0.38;   // 短程火铳散射
            const c = Math.cos(spread), s = Math.sin(spread);
            this.arrows.push({
                x: mx, y: my,                              // 从矛尖火铳口射出（与枪口焰同源）
                dx: ax / ad * c - ay / ad * s,
                dy: ax / ad * s + ay / ad * c,
                len: flightLen,                            // 短程火铳弹（DE range 4 ≈ 160px）
                t: 0, dur: flightLen / PROJ_SPEED_PX.PROJ_FIRE_LANCER, f: m.f,
                proj: 'PROJ_FIRE_LANCER',
                delay: v * 0.035,
            });
        }
        // 矛头喷火：DE 火矛炮口焰特效（扣除高地抬升，沿朝向）+ 顺风硝烟残留 + DE 火器与喷火音效
        this.spawnFx('FX_MUZZLE_FIRELANCE', mx, my - lift, this.dir8(ax, ay));
        this.spawnGunSmoke(mx, my - lift, ang, false);
        this.playBattleSound('gun_fire', mx, my - lift);
        this.playBattleSound('flamethrower_fire', mx, my - lift);
    }

    dir8(dx: number, dy: number): number {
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
    dir8Hyst(cur: number, dx: number, dy: number): number {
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
        // 全场统一 0.22s 基础转身防抖锁，受阻/城内拥挤区加严至 0.45s（站定对齐领队不锁）
        const effectiveHold = minHoldSec > 0
            ? minHoldSec
            : (standing ? 0 : (this.battleSec - (m.lastObsAt ?? -99) < 0.45 || m.stuckT > 0.15 ? 0.45 : 0.22));
        if (confirmSec <= 0) {
            m.dir = nextDir;
            m.dirCd = effectiveHold;
            m.pendingDir = nextDir;
            m.pendingDirT = 0;
            return;
        }
        if (m.pendingDir === nextDir) {
            m.pendingDirT = (m.pendingDirT ?? 0) + dt;
            if (m.pendingDirT >= confirmSec) {
                m.dir = nextDir;
                m.dirCd = effectiveHold;
                m.pendingDirT = 0;
            }
        } else {
            m.pendingDir = nextDir;
            m.pendingDirT = dt;
        }
    }

    steerManDir(m: WarMan, dx: number, dy: number, dt: number, minHoldSec = 0, confirmSec = 0): void {
        if (dx * dx + dy * dy < 1e-6) return;
        const nextDir = this.dir8Hyst(m.dir, dx, dy);
        this.commitManDir(m, nextDir, dt, minHoldSec, confirmSec);
    }

    /** 对面最近的**还在出兵的**敌口（纵向加权 = 同一路优先）。空口不算——认死空口会让整路兵原地朝前走不转向 */
    nearestEnemySpawn(s: WarSpawn): WarSpawn | null {
        let best: WarSpawn | null = null, bd = Infinity;
        for (const t of this.spawns) {
            if (t.f === s.f || t.pool <= 0) continue;
            const uF = s.turn?.fwd ?? this.advanceVec[s.f], uS = s.turn?.side ?? this.sideVec[s.f], dx = t.x - s.x, dy = t.y - s.y;
            const df = dx * uF.x + dy * uF.y, ds = (dx * uS.x + dy * uS.y) * LANE_W;
            const d = df * df + ds * ds;
            if (d < bd) { bd = d; best = t; }
        }
        return best;
    }

    private spawnTick(dt: number): void {
        const onField = [0, 0];
        // 🔴 [2026-10-20 主人选方案一「按人口分兵」] 场上按人口计（战车/战象 2、炮 3），与下面成批补兵同一口径
        //    观众的兵不算：不许因为看客来得多，拖住下一位武将上场
        for (const m of this.men) if (m.hp > 0 && !m.vt) onField[m.f] += Math.max(1, m.pop ?? 1);

        // 野战、攻城战每方一批一万兵，场上不足五千再补一批。
        //   成批补（不是死一个补一个），一方打掉一半才补一波，靠成批的兵反推战线。
        this.batchCd -= dt;
        if (this.batchCd > 0) return;
        // 渐显时长：首波与第二批及后续补兵统一采用 DEPLOY_FADE（2.0s 平滑渐显，避免补兵突兀闪现）
        const fadeDur = DEPLOY_FADE;

        // 每一方独立判断，开局双方同一帧出兵。
        for (const f of [0, 1] as const) {
            // 🔴 [2026-12-30 主人令「军团1分钟上一波，无论战场有多少兵」；2026-12-22 晋级赛 3/6/9/12 分钟]
            //    每满 waveStepSec（常规/乱斗 60 秒、晋级赛 180 秒），本方还没出到该批就不等 5000 触发线，直接出下一批
            let ports = this.spawns.filter(s => s.f === f && s.pool > 0);
            const waveStepSec = this.tournament ? TOURNAMENT_WAVE_FORCE_SEC : WAVE_FORCE_SEC;
            const dueWaves = 1 + Math.floor(this.battleSec / waveStepSec);
            const wavesOut = this.tournament ? this.tournament.waveOut[f] : (this.batchSeq?.[f] ?? 0);
            const forceWave = dueWaves > 1 && wavesOut < dueWaves;
            // 所有陆战同一条：场上不足 5000 或到点才上下一波，武将败阵不提前补兵（2026-12-30 主人令「晋级赛的出兵也按这张表统一」）
            if (onField[f] >= this.trigger && !forceWave) continue;
            // 晋级赛双方独立出兵：场上不足触发线或到点，下一位武将就领一万兵上场，旧部仍在场上作战。
            // 出兵不等于换将，指挥权见 tickTournamentCommand。
            let waveSwitched = false;
            const tour = this.tournament;
            while (tour && !ports.length && tour.reserves[f].length) {
                const wave = tour.reserves[f].shift()!;
                tour.waveOut[f]++;
                ports = wave.ports.filter(p => p.pool > 0);
                if (!ports.length) continue;
                if (wave.ports[0]?.sentry) this.sentryWaveOutsideIfAhead(f, wave.ports);
                for (const p of wave.ports) this.spawns[p.lane] = p;
                tour.heirs[f].push(wave.generalId);
                waveSwitched = true;
            }
            if (this.relay) ports = this.relayBatch(f, ports);
            if (this.tournament && waveSwitched && ports.length && this.deployT <= 0) {
                this.playBattleSound('tournament_wave_drum', ports[0].x, ports[0].y);
            }
            if (!ports.length) continue;
            const batchSize = poolPop(ports);
            // 攻城战：攻方每批随机挑一座门，守方跟过去（见 useSite、useDefPost）；守方最后一批在城里守着（首批总在城外）
            // 🔴 [2026-12-29 主人「如果兵力比敌方多，就不用守，直接出阵」] 那一刻总兵力多过攻方，就照前几批在城门前列阵出战
            const inCity = f === 1 && !!this.deCity && this.deployT <= 0 && batchSize <= this.sideCap * BATCH_FULL && !this.relay?.reserves[f].length && !this.hasMoreTroops(f);
            if (this.deCity && this.deployT <= 0) {
                if (f === 1 && !inCity) this.useDefPost();
                else if (f === 0 && this.siegeCamp && !this.marching) this.useSite(undefined, ports);   // 同一批并进来的几员武将，口已不在候补名单里，要一起带上；上一批还在列阵推进，口不能动
            }
            if (this.fieldLanes && this.deployT <= 0 && !this.marching) this.useFieldLane(f, ports);
            const posts = new Map<WarSpawn, WarMan['post']>();
            // 🔴 [2026-11-19] 满编每队 100 模（SIDE_CAP 1000 ÷ 10 队）；按人口分兵，某队兵源用完就停，不挪给别队
            //    没有主将队出场的批次由九队分满一万
            const laneQuota = this.sideCap / (ports.some(p => p.commander) ? SIDE_LANES : SIDE_LANES - 1);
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

            // 🔴 [2026-12-22 主人「第2345批，可以也列阵行军吗」] 晋级赛首批列阵已解除后，城外出的这一批也列阵推进（城中心警戒的第五批不列阵）
            const waveMarch = !!this.tournament && this.deployT <= 0 && !this.marching && !ports[0]?.sentry;
            if (waveMarch) {
                this.disperseWaveMarch(f);   // 上一批万一还在列阵，先放开，免得推进距离清零把他们拽回去
                this.adv[f] = 0;
                this.waveMarch[f] = true;
            }
            // 从**所有还有兵的出兵口**一起涌出，不是一个点
            const firstNew = this.men.length;
            let pi = 0;
            const outsideMen: WarMan[] = [];   // 本批在城外列阵出生的守军（批末按实际站位贴墙校正，见下）
            // 晋级赛每个出兵口只装本将这一批兵，触发时全数出场。残兵和技能援兵照常留场。
            // 其余陆战：剩下的不过一万两千五就一次出完，多了分批
            const allOut = !!this.tournament
                || batchSize <= this.sideCap * BATCH_FULL;
            // 几员武将同一批上阵怎么站见 abreast；凑不满两支主将队时，同一阵位上后一员的队排在前一员身后
            const abreast = this.abreast(f, ports);
            for (const p of ports) p.shift = abreast.get(p);
            const behind = new Map<WarSpawn, number>(), laneBack = new Map<number, number>();
            if (this.relay && allOut) for (const p of ports) {
                if (p.shift) continue;
                const ahead = laneBack.get(p.lane) ?? 0;
                behind.set(p, ahead);
                laneBack.set(p.lane, ahead + Math.ceil(p.pool / this.filesOfSide(p.key, f)) * marchDepthSpacingOf(p.key));
            }
            const canSpawn = (p: WarSpawn): boolean => p.pool > 0 &&
                (allOut || (batchPop.get(p) ?? 0) + Math.max(1, p.pop) <= laneQuota);
            if (inCity) this.planCityPosts(ports.filter(canSpawn), allOut ? Infinity : laneQuota);
            else for (const p of ports) p.cityPost = undefined;
            if (this.batchSeq) this.batchSeq[f]++;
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
                // 旗手出生时定（见 FLAG_EVERY）；队里最后一面旗的旗手死了由同队接旗（见 Scene13SquadFlag）。代表士兵不挂旗，且不消耗本口旗手计数。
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
                const dep = (behind.get(s) ?? 0) + (s.shift?.back ?? 0) + ((slotIdx / files) | 0) * spDep;
                const slotY = ((slotIdx % files) - (files - 1) / 2) * sp + (s.shift?.side ?? 0);

                const uFwd = s.turn?.fwd ?? this.advanceVec[s.f];
                const uSide = s.turn?.side ?? this.sideVec[s.f];
                let spawnX = s.x - uFwd.x * dep + uSide.x * slotY;
                let spawnY = s.y - uFwd.y * dep + uSide.y * slotY;
                // 🔴 [2026-12-28 主人令「守方的出兵口要在城门前列阵」「守方三个出兵口，城外两个，城中一个，最后的一批才出现在城中」]
                //    城里那一批城门没破前原地守着，只打射程内的；城门破了再反击（2026-10-18 主人令）
                const outsideFirst = s.f === 1 && this.battleType === 'siege' && !!this.deCity && !inCity && s.outFwd !== undefined;
                let faceFwd = uFwd;
                if (outsideFirst) {
                    const B = this.defOutsideBase(), F = B.fwd, S = B.side;   // 正对攻来的敌军（见 defOutsideBase）
                    faceFwd = F;
                    spawnX = B.x + F.x * s.outFwd! + S.x * s.outSide! - F.x * dep + S.x * slotY;
                    spawnY = B.y + F.y * s.outFwd! + S.y * s.outSide! - F.y * dep + S.y * slotY;
                    if (inMarch) this.holdLanes.add(s.lane);
                    if (!posts.has(s)) posts.set(s, { f, lane: s.lane, x: B.x + F.x * s.outFwd! + S.x * s.outSide!, y: B.y + F.y * s.outFwd! + S.y * s.outSide!, side: S });
                } else if (s.f === 1 && this.battleType === 'siege' && this.deCity) {
                    [spawnX, spawnY] = this.cityPostSpot(s, ((slotIdx / files) | 0) * spDep, ((slotIdx % files) - (files - 1) / 2) * sp, isHeroSlot ? this.playerSetup!.heroKey : s.key);
                } else if (s.sentry) {
                    [spawnX, spawnY] = this.tournamentSentrySpot(s.f, spawnX, spawnY);   // 城中心出生不压墙、不进建筑、不叠人
                }
                if (!outsideFirst && s.sites && !posts.has(s)) posts.set(s, { f, lane: s.lane, x: s.x, y: s.y, side: uSide, turn: s.turn });
                const sentryPost = s.sentry && !isRep;
                if (sentryPost) this.tournament!.sentries[s.f]++;
                // 🔴 [2026-10-11 主人令] 陆战口径：水/树林/建筑一律可通行 ⇒ 士兵落位不再避水（原三步避水已删）
                const manKey = isHeroSlot ? this.playerSetup!.heroKey : s.key;
                const spawnedMan: WarMan = shapeMan({
                    f: s.f, key: manKey, jx, jy, tally: isRep ? undefined : s.tally,
                     ...(isRep ? { hero: true } : { leads: s.leads }),
                    zid: this.manSeq++,
                    x: spawnX,
                    y: spawnY,
                    tx: spawnX, ty: spawnY,
                    hp: isRep ? this.heroMaxHp(manKey, s.f) : this.statsFor(s.key, s.f).hp,
                    dir: (isRep || outsideFirst || !!s.turn) ? this.dir8(faceFwd.x, faceFwd.y) : this.dir8(tgt.x - s.x, tgt.y - s.y),
                    ph: Math.random() * 8, st: 0, foe: null, next: Math.random() * 0.2,
                    fightT: 0, aimT: isRep ? 0.033 : (s.spawned % 15) * 0.033, lock: 0, atkSt: 0, atkFlip: false,
                    prevX: spawnX, prevY: spawnY,
                    anchorX: spawnX, anchorY: spawnY, netT: 0,
                    stuckT: 0, sepX: 0, sepY: 0, y0: s.y,
                    flag: bearer, fo: Math.random() * 600,
                    march: (inMarch || waveMarch) && !outsideFirst && !s.sentry, port: (inMarch || waveMarch) && !outsideFirst && !s.sentry ? s : null, dep, slotY, pop: s.pop,
                    lane: s.lane, outside1: outsideFirst || undefined, post: posts.get(s),
                    guardPost: sentryPost ? { x: spawnX, y: spawnY, sentry: true }
                        : (s.f === 1 && this.battleType === 'siege' && !!this.deCity && !outsideFirst && !this.isDefenderGateDestroyed())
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
            this.raiseStandards();
            freshSquads(this, firstNew);
            if (this.deployT <= 0) this.camera.arrive(this.men.slice(firstNew).filter((m) => this.lineup ? m.leads : this.spawns[m.lane]?.commander));
            if (this.tournament && !ports[0].sentry) this.spawnViewerTroops(f, true, this.deployT > 0 || waveMarch);   // 守城的第五批不列阵，援军由 tickViewerTroops 另从城外派
            // 🔴 [2026-10-14] 城外阵贴墙校正：defOutsideBase 按「每队 50 人」估最后一排，实际每队人数随队数、兵种人口而变
            //    （实测 9 队时有的队排到 6~7 排，最后一排压到墙上）⇒ 整批出生后按实际站位，顺着阵的朝向整体挪到「离墙最近的一人正好 defGap」。
            if (outsideMen.length) {
                // 首批列阵：守城的玩家本人、维序者同在城外阵里（见 setupPlayerUnits），一起挪
                // 🔴 [2027-01-01 主人「攻方却在守方和城中间」] 后面各批只按本批的兵量：他们早已各处走动，人在城里时，整批会被推到「连他也出了城墙」为止，甩到攻方身后
                if (this.deployT > 0) for (const u of [this.heroMan, this.keeperMan]) {
                    if (u && u.f === f && u.hp > 0 && !outsideMen.includes(u)) outsideMen.push(u);
                }
                this.standOffWall(outsideMen);
            }
        }
        this.batchCd = BATCH_COOLDOWN;
    }

    /** 仅剩最后一位保底武将，且前面还有超过一波的余兵未出 → 留到最后一波再上（即使前面武将都已败阵也继续压阵） */
    private reserveHeldForLastWave(f: 0 | 1, ports: readonly WarSpawn[]): boolean {
        const waiting = this.relay?.reserves[f];
        if (!waiting || waiting.length !== 1) return false;
        const leftPop = poolPop(ports);
        return leftPop > 0 && leftPop + poolPop(waiting[0].ports) > this.sideCap * BATCH_FULL;
    }

    /**
     * 乱斗：先算全军分几批，再把武将排进各批（见 planGeneralWaves），各领各的一份上阵。返回这一批的出兵口，ports 是还没出完的。
     *   · 谁在第几批上场开打时就排定，排在同一批的几员一起上；
     *   · 每员武将只有一支主将队，打光就败阵；前面的都败了，后面的也不提前来，仍等自己那一批，空档由九队接着打；
     *     只有兵已出完（被计策抽走等），下一员才提前上，前一员没出完的兵归他；最后一位保底的始终留到最后一批；
     *   · 名下已没有兵的（兵太少，或被计策抽光），接过场上人最多的一队当主将队。
     * 🔴 [2026-12-28 主人令「出兵是一万一批，你把武将按批出阵。要保留头阵，和保底」；2026-12-30「我改了出兵规则，要留坐镇的的武将」，并给出各兵力的上场表]
     */
    private relayBatch(f: 0 | 1, ports: WarSpawn[]): WarSpawn[] {
        const r = this.relay!, waiting = r.reserves[f], squad = this.sideCap / SIDE_LANES;
        if (!waiting.length) return ports;
        const curWave = this.batchSeq?.[f] ?? 0;
        if (!poolPop(waiting[0].ports)) {   // 计策抽兵先抽到他头上：剩下几员重新分兵、重排批次（仍保底最后一位），前面没出完的兵先出
            sharePool(waiting.map(w => w.ports), squad, [], this.sideCap);
            const rest = waiting.reduce((n, w) => n + poolPop(w.ports), 0), ahead = poolPop(ports);
            const from = curWave + (ahead ? waveCountOf(ahead, this.sideCap) : 0);
            const sched = planGeneralWaves(waiting.length, waveCountOf(rest, this.sideCap));
            if (rest) waiting.forEach((w, i) => { w.deployWave = from + sched[i]; });
        }
        if (this.reserveHeldForLastWave(f, ports)) return ports;
        const beaten = this.noGeneralLeft(f);
        // 前一员的主将队还没派出去，就不能让下一员接走他的兵，否则头阵那位永远上不了场；同一批的几员由下面「装得下就一起上」带出
        const scheduledDue = waiting[0].deployWave !== undefined && curWave >= waiting[0].deployWave && !ports.some(p => p.commander && p.pool > 0);
        const onTime = (): boolean => (waiting[0].deployWave ?? 0) <= curWave;
        let batch = ports;
        const enter = (): string => {
            const { generalId } = waiting.shift()!;
            r.waveOut[f]++;
            r.heirs[f].push(generalId);
            return generalId;
        };
        if ((beaten && onTime()) || !batch.length || scheduledDue) {
            const next = waiting[0].ports, left = batch.filter(p => r.pools.includes(p));
            if (poolPop(left) + poolPop(next) > 0) {
                enter();
                sharePool([next], squad, left);
                for (const p of next) this.spawns[p.lane] = p;
                batch = [...next.filter(p => p.pool > 0), ...batch.filter(p => !left.includes(p))];
            } else {
                if (!beaten) return batch;
                const squads = new Map<number, WarMan[]>();
                for (const m of this.men) {
                    if (m.f !== f || m.hp <= 0 || m.hero || m.siegeW || m.vt) continue;
                    const sq = squadOf(m), squad = squads.get(sq);
                    if (squad) squad.push(m); else squads.set(sq, [m]);
                }
                if (!squads.size) return batch;
                const gid = enter();
                r.risen[f].push(gid);
                for (const m of [...squads.values()].reduce((a, b) => b.length > a.length ? b : a)) m.leads = gid;
                this.raiseStandards();
                return batch;
            }
        }
        while (waiting.length && onTime() && poolPop(waiting[0].ports) > 0 && poolPop(batch) + poolPop(waiting[0].ports) <= this.sideCap * BATCH_FULL) {
            batch = [...batch, ...waiting[0].ports.filter(p => p.pool > 0)];
            enter();
        }
        return batch;
    }

    /**
     * 🔴 [2026-12-26 主人令「主将队全部战死才换将」「军队照常出，减半，和到时间」]
     * 出兵看场上减半或到点（见 spawnTick），换将另算：掌帅武将的主将队还有一个兵活着，就仍由他指挥；
     * 死光了，由已上场、主将队还有人的武将接掌，名将优先，见 nextCommander。没人可接，帅位空着，等下一位随自己那一波上场接掌；五将出尽就不换。
     * 乱入者、维序者会复活，不算主将队的兵。
     * 🔴 [2026-12-26 主人令「已经阵亡的武将，就是主将队都死光的要有播报，立绘要变灰」] 谁阵亡了记在 fallen，解说与立绘都看它。
     */
    private tickTournamentCommand(): void {
        const t = this.lineup!, now: [Set<string>, Set<string>] = [new Set(), new Set()];
        for (const m of this.men) if (m.leads && m.hp > 0) now[m.f].add(m.leads);
        for (const f of [0, 1] as const) {
            for (const gid of t.standing[f]) {
                if (now[f].has(gid)) continue;
                t.fallen[f].push(gid);
            }
            t.standing[f] = now[f];
            const heirs = t.heirs[f], lead = this.sideGeneralId[f];
            if (lead && now[f].has(lead)) continue;
            const gid = nextCommander(heirs, now[f]);
            if (!gid) continue;
            heirs.splice(heirs.indexOf(gid), 1);
            this.setCommand(f, gid, getGeneralEliteConfig(gid)?.tier ?? null);
        }
    }

    /** 武将逐批上场的战斗：已上场的武将全都败了阵（主将队死光），眼下没有武将在阵 */
    noGeneralLeft(f: 0 | 1): boolean {
        const t = this.lineup;
        return !!t && t.fallen[f].length > 0 && !t.standing[f].size;
    }
    /** 武将败尽，再没有武将可来 */
    generalsSpent(f: 0 | 1): boolean {
        return this.noGeneralLeft(f) && !this.lineup!.reserves[f].length;
    }

    /**
     * 有武将在阵：主将队已经出阵，还有人活着。集气、放计、名将压制都看它。
     * 🔴 [2026-12-29 主人「攻击方主将都没上场呢，就能发武将技呀」「一个武将带着10万人，岂不是整场都能放武将技，那还要多武将做什么」]
     *    主将队没出阵之前不集气、不放计。
     * 🔴 [2026-12-30 主人「主将队打光了，武将就要下阵。要不换将，重新集气，要不就没有武将了，不能放武将技」]
     *    晋级赛、乱斗、史实战役同一条，不分模式；没有武将的一方不放计。
     */
    generalAfield(f: 0 | 1): boolean {
        return !!this.lineup?.standing[f].size;
    }

    /** 每支主将队一面将旗。晋级赛只认跟着武将的兵（与换将、阵亡同一口径，旗倒＝阵亡），其他模式认第 10 口出来的兵 */
    private raiseStandards(): void {
        raiseStandards(this.men, m => this.lineup ? !!m.leads : !!this.spawns[m.lane]?.commander);
    }

    /** 观众的兵一发弹幕就算进本方兵力：还没上阵的记在一个只计数的出兵口里，兵力条、判负、出击判定都从兵力池一起算到 */
    private countViewerLine(f: 0 | 1): WarSpawn | null {
        const lines = this.viewerAid!.lines, n = (this.viewerTroopSource?.waiting(f) ?? 0) * Math.round(VIEWER_TROOPS / this.troopsPerSprite);
        let line = lines.find(p => p.f === f);
        if (!line) {
            if (!n) return null;
            lines.push(line = { ...this.spawns.find(p => p.f === f)!, viewers: true, lane: -9, pool: 0, pop: 1, commander: undefined, sentry: undefined });
        }
        this.initPool[f] += Math.max(0, n - line.pool);
        line.pool = n;
        return n ? line : null;
    }

    /** 观众的兵用哪些出兵口：本方当前这一批的九口，前排在先；主将队不算（有的主将队是法师）。第五将在城里守着时换到城外；攻城战守方用城门外列阵的阵位 */
    private viewerPorts(f: 0 | 1): WarSpawn[] {
        const ports = this.spawns.filter(p => p.f === f && !p.commander && !p.playerElite).sort((a, b) => a.row - b.row);
        if (!this.viewersOutside(f)) return ports.map(p => p.sentry ? this.sentryPortOutside(p) : p);
        const B = this.defOutsideBase(), turn = { base: { x: B.x, y: B.y }, fwd: B.fwd, side: B.side };
        const spot = (p: WarSpawn) => ({ x: B.x + B.fwd.x * (p.outFwd ?? 0) + B.side.x * (p.outSide ?? 0), y: B.y + B.fwd.y * (p.outFwd ?? 0) + B.side.y * (p.outSide ?? 0) });
        // 首批守军列阵后整体贴过墙（见 standOffWall），跟着挪同样远
        const held = this.holdLanes.size ? this.men.find(m => m.f === 1 && m.outside1 && !m.vt && m.post && this.spawns[m.lane]) : undefined;
        const from = held && spot(this.spawns[held.lane]), dx = from ? held!.post!.x - from.x : 0, dy = from ? held!.post!.y - from.y : 0;
        return ports.map(p => { const at = spot(p); return { ...p, turn, x: at.x + dx, y: at.y + dy }; });
    }
    /** 攻城战守方：观众的兵一律从城外来，在攻方最新一批去的那座门前列阵，不从城里冒出来 */
    private viewersOutside(f: 0 | 1): boolean { return f === 1 && !this.tournament && this.battleType === 'siege' && !!this.deCity; }

    /**
     * 🔴 [2026-12-22 主人「弹幕发 2，出一队兵助阵」] 晋级赛：观众的兵从本方出兵口列阵开出，每队 VIEWER_TROOPS 人，兵种＝那个口的兵。
     * 🔴 [2026-12-24 主人「观众可以随时加入，并出战。跟武将没关系。只要人数多，100队也行呀」] 不限队数，只看场上站不站得下（VIEWER_FIELD_CAP）。
     * 🔴 [2026-12-23 主人令「第五将收援军」] 第五将在城里守着时，观众的兵从城外出兵口杀来接应，不挂警戒。
     * 🔴 [2026-12-28 主人令] 乱斗的普通陆战同一套：两军列阵推进时跟在大军后头走，守城的站在门前守军的阵前，开打以后从攻方最新一批那座门的那一边陆续赶来。
     * withWave＝跟着武将这一批一起出：口上站满了武将的兵，只排前排口前面那一排，其余的随后跟上；否则九口都用，每口前后两队。
     */
    private spawnViewerTroops(f: 0 | 1, withWave: boolean, march: boolean): void {
        const line = this.countViewerLine(f);
        if (!line) return;
        const squad = Math.round(VIEWER_TROOPS / this.troopsPerSprite), room = Math.floor((VIEWER_FIELD_CAP - this.liveSoldierPop(f)) / squad);
        if (room <= 0) return;
        const outside = this.viewersOutside(f);
        // 观众的兵不另抽门：攻方从最新一批那一边来，守方去同一座门
        if (outside && this.deployT <= 0) this.useDefPost();
        // 守军还在门前按兵不动，援军只能站在阵前，免得叠在他们身上
        const infront = withWave || (outside && this.holdLanes.size > 0);
        const all = this.viewerPorts(f), row = infront ? all.filter(p => p.row === all[0].row) : all;
        const ports = this.tournament ? row : row.filter(p => this.viewerSpotFree(f, p, infront));
        if (!ports.length) return;
        const orders = this.viewerTroopSource!.take(f, Math.min(room, ports.length * (withWave || !this.tournament ? 1 : 2)));
        line.pool -= orders.length * squad;
        this.viewerAid!.squads[f].push(...orders);
        if (orders.length > 0 && this.deployT <= 0 && ports.length > 0) {
            this.playBattleSound('tournament_viewer_rally', ports[0].x, ports[0].y);
        }
        if (march && this.deployT <= 0 && !this.marching && !this.waveMarch[f]) {
            this.adv[f] = 0;
            this.waveMarch[f] = true;
        }
        orders.forEach((vt, n) => {
            const s = ports[n % ports.length];
            const count = Math.max(1, Math.round(squad / Math.max(1, s.pop)));
            const files = this.filesOfSide(s.key, f), sp = marchSpacingOf(s.key), spDep = marchDepthSpacingOf(s.key);
            const rows = Math.ceil(count / files);
            const back = infront ? -(rows + 1) : rows * Math.floor(n / ports.length);   // 跟武将同出：在他前面，空一排
            const fwd = s.turn?.fwd ?? this.advanceVec[f], side = s.turn?.side ?? this.sideVec[f];
            // 前一拨已经走出去一段才跟上来的：锚点往后挪同样远，跟着同一个推进距离走，人仍从出兵口起步
            const port = { ...s, x: s.x - fwd.x * this.adv[f], y: s.y - fwd.y * this.adv[f] };
            const stats = this.statsFor(s.key, f), first = this.men.length;
            const post: WarMan['post'] = outside || s.sites ? { f, lane: s.lane, x: s.x, y: s.y, side, turn: outside ? undefined : s.turn } : undefined;
            for (let i = 0; i < count; i++) {
                const dep = (((i / files) | 0) + back) * spDep;
                const slotY = (((i + (files >> 1)) % files) - (files - 1) / 2) * sp;   // 头一个兵扛旗、顶着观众的名字，站前排正中
                const [x, y] = this.fieldBound(s.x - fwd.x * dep + side.x * slotY, s.y - fwd.y * dep + side.y * slotY);
                this.men.push(shapeMan({
                    f, key: s.key, vt, zid: this.manSeq++,
                    jx: (Math.random() - 0.5) * 2 * AIM_JITTER, jy: (Math.random() - 0.5) * 2 * AIM_JITTER,
                    x, y, tx: x, ty: y, hp: stats.hp, dir: this.dir8(fwd.x, fwd.y),
                    ph: Math.random() * 8, st: 0, foe: null, next: Math.random() * 0.2,
                    fightT: 0, aimT: (i % 15) * 0.033, lock: 0, atkSt: 0, atkFlip: false,
                    prevX: x, prevY: y, anchorX: x, anchorY: y, netT: 0,
                    stuckT: 0, sepX: 0, sepY: 0, y0: s.y,
                    flag: i === 0, fo: Math.random() * 600,
                    march, port: march ? port : null, dep, slotY, pop: s.pop, lane: s.lane, outside1: outside || undefined, post,
                    claims: 0, claimsNext: 0, atkers: 0, atkNext: 0, fadeT: DEPLOY_FADE, fadeMax: DEPLOY_FADE,
                }));
            }
            freshSquads(this, first);
            this.camera.enlist(vt.uid, this.men.slice(first));
        });
    }

    /** 这个口（或口前头那一块）站得下一队：前一队观众的兵已经走开了 */
    private viewerSpotFree(f: 0 | 1, p: WarSpawn, infront: boolean): boolean {
        const fwd = p.turn?.fwd ?? this.advanceVec[f], files = this.filesOfSide(p.key, f);
        const depth = Math.ceil(VIEWER_TROOPS / this.troopsPerSprite / Math.max(1, p.pop) / files) * marchDepthSpacingOf(p.key);
        const at = infront ? depth * 0.5 : -depth * 0.5, x = p.x + fwd.x * at, y = p.y + fwd.y * at, r2 = (files * marchSpacingOf(p.key) * 0.5) ** 2;
        return !this.men.some(m => m.vt && m.f === f && m.hp > 0 && (m.x - x) ** 2 + (m.y - y) ** 2 < r2);
    }

    /** 观众发了弹幕就出兵，不等武将；前一拨列阵的还没走出出兵口就先等一等，免得撞进方阵 */
    private tickViewerTroops(): void {
        for (const f of [0, 1] as const) {
            if (!this.countViewerLine(f) || this.deployT > 0) continue;
            if (this.viewersOutside(f)) { this.spawnViewerTroops(f, false, false); continue; }
            if (this.marching || this.waveMarch[f]) {
                const u = this.advanceVec[f], front = Math.max(...this.viewerPorts(f).map(p => p.x * u.x + p.y * u.y)) + 60;
                if (this.men.some(m => m.f === f && m.hp > 0 && m.march && m.x * u.x + m.y * u.y < front)) continue;
            }
            this.spawnViewerTroops(f, false, !!this.tournament || this.marching);
        }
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
    sideVer = 0;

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
            const sc = spacingClassOf(m.key);
            m.sepPad = sc === 'cav' || sc === 'large' ? SEP_PAD_CAVALRY : SEP_PAD_FOOT;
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
     *   已有本队锚点且不是自己 + 已站到槽位上（≤ LANE_TRACK_EPS；站定的放宽到 LANE_RESTART_EPS）」四条同时成立才清零。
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
            if (m.march || m.volley || (m.rg && !m.foe)) { m.sepX = 0; m.sepY = 0; continue; }
            // 🔴 [2026-10-18 主人定] 城门未破时，城里那一批守军原地待命（只原地攻击），不吃软推挤
            if (m.guardPost) {
                m.sepX = 0;
                m.sepY = 0;
                continue;
            }
            const mPanic = this.unitHasPanic(m);
            // 🔴 [2026-10-03 主人选定 A] 归队后已站定在槽位上的队员：同样清零推挤（理由见本函数头注）
            if (!mPanic && m.lane >= 0 && !m.foe) {
                const L = laneLeaders.get(squadOf(m));
                if (L === m && !this.marching && !m.siegeW && !this.remnantLanes.has(m.lane) && !this.laneTargets.has(squadOf(m))
                    && (m.tx - m.x) ** 2 + (m.ty - m.y) ** 2 <= ARRIVE_EPS * ARRIVE_EPS) {
                    m.sepX = 0;
                    m.sepY = 0;
                    continue;
                }
                if (L && L !== m && (m.noFoeSec ?? 0) >= LANE_REGROUP_SEC) {
                    // 🔴 [2026-12-22 主人「军团重新列阵的时候，已经原地等待的士兵会不停的颤抖」] 用归队时真正去的那个点（laneSlotTarget，含不许后退的投影）判「站到位」：
                    //    原来拿未投影的槽位判，站在自己槽位前面的兵永远够不着那个点 ⇒ 推挤永不清零 ⇒ 被挤开、横挪回去、再被挤开
                    const slot = this.laneSlotTarget(m, laneLeaders);
                    if (slot && (m.x - slot[0]) ** 2 + (m.y - slot[1]) ** 2 <= (m.idlePose ? LANE_RESTART_EPS : LANE_TRACK_EPS) ** 2) {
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
            const mPad = m.sepPad ?? SEP_PAD_FOOT;
            const mLarge = popCostOf(m.key) >= 2 || rm >= SEP_LARGE_RADIUS;
            // 🔴 [2026-10-13 主人报「大军自动行进时左右或上下晃」/ 2026-10-18 修「行进过程中频繁改变朝向、颤抖」]
            //    已处于本队归队编队中的领队、队员与玩家不吃**本队队友**的推挤（同上面「站定队员清零」）：
            //    防止本队内部边走边推领队或槽位间距小于两倍半径时「推开→拉回槽位→朝向反转」每帧往复颤抖；别队与敌兵照常推，交战照旧。
            const laneFollow = !mPanic && m.lane >= 0 && !m.foe && !m.march && !this.heroOrderPending(m) && laneLeaders.has(squadOf(m))
                && (m === laneLeaders.get(squadOf(m)) || (m.noFoeSec ?? 0) >= LANE_REGROUP_SEC);   // 🔴 [2026-10-27] 玩家与士兵同一口径，不再单列
            // 野外没在打的人：自己人之间少推（见下面两条）。城里不放宽，门洞里要靠互相推着才走得出去（出击自检实测会堵人）
            const calm = !mPanic && m.st === 0 && !m.foe && !(this.tournament ? this.inTournamentFort(m.x, m.y) : this.battleType === 'siege');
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
                        if (laneFollow && squadOf(o) === squadOf(m)) continue;
                        const dx = m.x - o.x, dy = m.y - o.y;
                        const dd = dx * dx + dy * dy;
                        const ro = o.sepR!;
                        // 交战中（任一有目标）：取两人里较大的余量（步、远 6 照旧 / 骑、象、车 12 挤不进步兵的缝、只能沿阵线铺开）
                        // 未交战：照旧（步骑 6，任一方大体型 2），列阵不变
                        const pad = (m.foe || o.foe)
                            ? Math.max(mPad, o.sepPad ?? SEP_PAD_FOOT)
                            : ((mLarge || o.sepLarge) ? SEP_PAD_LARGE : SEP_PAD_FOOT);
                        const gap = (rm + ro + pad) * (mPanic ? 1.85 : 1.0);      // 混乱时排斥间距放大，让士兵散得更开
                        if (dd >= gap * gap) continue;
                        // 🔴 [2026-10-20 主人报「军团移动的时候，还是会因为拥挤，产生士兵颤抖」]
                        //    两个**都在走路**的己方兵互推：推开→各自朝目标走回→再推开，每帧往复 = 颤抖。
                        //    走路的兵不再吃同样在走路的己方兵的推挤（站着的/交战的/敌兵照常推）；
                        //    几乎叠在一起（距离 < 间距 40%，即重叠超过六成）时仍推开，防叠成一团。
                        //    🔴 [2026-12-26 主人「士兵归位的时候，会不停的颤抖」] 归队的兵再放宽一档：别队没在打的自己人，站着走着都不推他
                        //    （两队位子挨着或叠着时，被邻队推开、走回位子、再被推开）。
                        if (!mPanic && m.st === 0 && o.f === m.f && o.st === 0 && (laneFollow && calm ? !o.foe : !m.idlePose && !o.idlePose) && !o.guardPost
                            && dd > (gap * 0.4) * (gap * 0.4)) continue;
                        //    两个都没在打的自己人，只蹭到一点边（重叠不到四分之一）也不推：站着等的人堆里互相轻推就是原地发抖
                        if (calm && o.f === m.f && o.st === 0 && !o.foe && dd > (gap * 0.75) * (gap * 0.75)) continue;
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
        if (!('sprite' in target) && target.unseen) return false;
        if ('sprite' in target && (target.sprite.destroyed || (!target.bld && target.sprite.obstructionDisabled))) return false;
        if ('sprite' in target && target.bld && (target.sprite.collapse || target.sprite.asset.includes('_RUBBLE'))) return false;
        const td2 = 'sprite' in target ? this.bldDist2(m.x, m.y, target) : (target.x - m.x) ** 2 + (target.y - m.y) ** 2;
        if (m.guardPost) {
            // 警戒岗：目标跑出岗位视野 1.3 倍就放掉回岗，不一路追出去
            const gp = m.guardPost;
            return target.hp > 0
                && td2 < sight * sight
                && (!gp.sentry || (target.x - gp.x) ** 2 + (target.y - gp.y) ** 2 < sight * sight * 1.69)
                && ('sprite' in target || !this.wallSeparates(m, target));
        }
        const wallKeep = 'sprite' in target && target.linked === true && !target.sprite.obstructionDisabled
            && ((this.battleType === 'siege' && m.f === 0) || !!this.tournament);
        const far = target === m.answer ? Math.max(sight, ANSWER_SHOT_R) : sight;
        return (target.hp > 0 || wallKeep)
            && td2 < far * far * 1.44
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

    /**
     * 🔴 [2026-12-29 主人「有的近战骑兵在打墙，别人射击他，他也不还手，这样不真实」]
     * 近战兵正砸门墙、拆建筑时挨了射：找正盯着自己射、又走得到（中间没有立着的敌墙）的最近敌兵。
     * 近战兵只看得见四五格，弓手在五到八格外放箭，寻敌看不见他；recentAttacker 又只管贴身的。隔在墙后的够不着，照旧砸墙。
     */
    private shooterToAnswer(m: WarMan): WarMan | null {
        if (this.battleSec - (m.hurtAt ?? -99) > 0.5) return null;
        this.foeIdx();
        let best: WarMan | null = null, bd = ANSWER_SHOT_R * ANSWER_SHOT_R;
        for (const o of this.foeIdxNot[m.f as 0 | 1]) {
            if (o.foe !== m || o.hp <= 0 || o.unseen) continue;
            const d = (o.x - m.x) ** 2 + (o.y - m.y) ** 2;
            if (d >= bd || this.wallSeparates(m, o) || this.foeWallOnLine(m, o)) continue;
            bd = d; best = o;
        }
        return best;
    }
    /** 从 m 直走到 o，路上有没有立着的敌方门墙 */
    private foeWallOnLine(m: WarMan, o: WarMan): boolean {
        const n = Math.ceil(Math.hypot(o.x - m.x, o.y - m.y) / 40);
        for (let i = 1; i < n; i++) {
            const x = m.x + (o.x - m.x) * i / n, y = m.y + (o.y - m.y) * i / n;
            if (this.wallIndex.near(this.wallGates, x, y).some((w) => w.f !== m.f && this.wallStanding(w) && this.bldDist2(x, y, w) < 40 * 40)) return true;
        }
        return false;
    }

    /** 城墙还没有缺口（城墙/城门一处都没塌）。每帧算一次。 */
    private ringOpen(): boolean {
        if (this.ringOpenSec !== this.battleSec) {
            this.ringOpenSec = this.battleSec;
            this.ringOpenVal = this.wallGates.some(b => !this.wallStanding(b));
        }
        return this.ringOpenVal;
    }

    /** 🔴 [2026-10-18 主人令] 城里那一批看城门是否被击毁，没有的话原地待命，被击毁城门发起反攻
     *  🔴 [2026-11-04 主人令「城中守军第二波发起进攻是要等城门被毁，添加一个条件，如果敌方使用并战计，让城中守军倒戈，守军也可以发起攻击」]
     *  守方城门是否已被摧毁，或攻方使用并战计策反了城中守军（满足其一即解除城内驻守限制、发起攻击） */
    isDefenderGateDestroyed(): boolean {
        if (this.defenderGarrisonDefected) return true;
        if (this.wallGates.length === 0) return !this.siegeWithWalls;
        const gates = this.wallGates.filter(b => b.f === 1 && b.key === 'STONE_GATE');
        if (gates.length > 0) return gates.some(b => !this.wallStanding(b));
        return this.ringOpen();
    }

    /** 近战兵与目标隔着城墙（仅攻方在城墙未破且城外/城内相隔时生效；守方本身可穿自家城门，不按隔墙丢目标） */
    wallSeparates(m: WarMan, o: { x: number; y: number }): boolean {
        if (this.tournament) {
            if (m.siegeW || WALL_PASS_TYPES.has(m.key)) return false;
            // 🔴 [2026-12-22 主人「远程兵不打城门吗……只会贴着墙被打」] 远程射程内照样隔墙射；射程外的墙后兵不锁，免得走到墙根干站
            if (this.statsFor(m.key, m.f, m.hero === true).rng > 65
                && (o.x - m.x) ** 2 + (o.y - m.y) ** 2 <= this.rangedShootReach2(m)) return false;
            return this.tournamentWallBetween(m.f, m.x, m.y, o.x, o.y);
        }
        // 🔴 [2026-10-27 主人令「玩家自动模式走士兵同一套逻辑」] 原来排除了玩家本人（m.hero）：玩家不吃隔墙丢目标，
        //    要靠另一条「贴墙被顶住改砍墙」补丁；现在与士兵一样，隔着没破的城墙就不锁墙后的兵。
        if (this.battleType !== 'siege' || !this.siegeWithWalls || m.f === 1 || m.siegeW
            || WALL_PASS_TYPES.has(m.key) || this.statsFor(m.key, m.f, false).rng > 65) return false;
        this.ensureGateInfo();
        const lt = m.lane >= 0 ? this.laneTargets.get(squadOf(m)) : undefined;
        const gateFocus = !!lt?.targetBld && lt.targetBld.key === 'STONE_GATE' && this.wallStanding(lt.targetBld);
        if (this.ringOpen() && !gateFocus) return false;
        return this.insideRing(m.x, m.y) !== this.insideRing(o.x, o.y);
    }

    /**
     * 🔴 [2026-12-21 主人「栅栏为什么无法阻止军队」→「做1-5」] 晋级赛：两点之间隔着敌方要塞还立着的墙圈。
     * 每座要塞三圈（等轴半距 8.5 / 14.5 / 20.5 格）；两点落在不同圈层，中间每一圈只要有一处塌了（墙段或门）就算通了。
     * 自家要塞不算隔（自家兵走自家门，同攻城战守方）。
     */
    private tournamentWallBetween(f: number, x1: number, y1: number, x2: number, y2: number): boolean {
        this.refreshTournamentBreach();
        for (const s of [0, 1] as const) {
            if (s === f) continue;
            let r1 = this.tournamentRingOf(s, x1, y1), r2 = this.tournamentRingOf(s, x2, y2);
            if (r1 === r2) continue;
            if (r1 > r2) [r1, r2] = [r2, r1];
            for (let k = r1; k < r2; k++) if (!this.tournamentBreach[s][k]) return true;
        }
        return false;
    }

    /** 晋级赛：两座要塞三圈墙各有没有缺口，每帧只算一次 */
    private refreshTournamentBreach(): void {
        if (this.tournamentBreachSec === this.battleSec) return;
        this.tournamentBreachSec = this.battleSec;
        const br = this.tournamentBreach;
        for (const row of br) row.fill(false);
        for (const b of this.wallGates) {
            if (this.wallStanding(b)) continue;
            br[b.f][this.tournamentWallRing(b)] = true;
        }
    }

    /** 晋级赛：全场有没有一个没隔着敌墙的敌兵。只与阵营、自己在敌要塞第几圈有关 ⇒ 每帧每圈只算一次 */
    private tourOpenFoeSec = -1;
    private tourOpenFoe = new Map<number, boolean>();
    private tournamentHasOpenFoe(m: WarMan): boolean {
        if (this.tourOpenFoeSec !== this.battleSec) {
            this.tourOpenFoeSec = this.battleSec;
            this.tourOpenFoe.clear();
        }
        const key = m.f * 4 + this.tournamentRingOf(1 - m.f, m.x, m.y);
        let any = this.tourOpenFoe.get(key);
        if (any === undefined) {
            any = this.men.some(o => o.f !== m.f && o.hp > 0 && !o.siegeW && !o.unseen && !this.tournamentWallBetween(m.f, m.x, m.y, o.x, o.y));
            this.tourOpenFoe.set(key, any);
        }
        return any;
    }
    /** 晋级赛：由外往里第一圈还没有缺口的敌墙上，离自己最近的城门；路已通或没有门 → null */
    private tournamentGateFor(m: WarMan): WarBuilding | null {
        this.refreshTournamentBreach();
        const s = 1 - m.f as 0 | 1;
        for (let k = this.tournamentRingOf(s, m.x, m.y) - 1; k >= 0; k--) {
            if (this.tournamentBreach[s][k]) continue;
            let g: WarBuilding | null = null, gd = Infinity;
            for (const b of this.wallIndex.gates(this.wallGates)) {
                if (b.f !== s || !this.wallStanding(b) || this.tournamentWallRing(b) !== k) continue;
                const d = this.bldDist2(m.x, m.y, b);
                if (d < gd) { gd = d; g = b; }
            }
            if (g) return g;
        }
        return null;
    }

    /** 晋级赛：人在第 s 座敌要塞第 ring 圈时，前方不隔着完整墙圈的还立着的城门：由外往里，到第一圈还没缺口的为止 */
    private tournamentGatesAhead(s: 0 | 1, ring: number): WarBuilding[] {
        this.refreshTournamentBreach();
        let k = ring - 1;
        while (k > 0 && this.tournamentBreach[s][k]) k--;
        return this.wallIndex.gates(this.wallGates).filter((b) => {
            if (b.f !== s || !this.wallStanding(b)) return false;
            const w = this.tournamentWallRing(b);
            return w < ring && w >= k;
        });
    }

    /** 本队锁定的是一队打得到的敌兵（不是门或建筑，也没隔着没破的墙圈） */
    private laneSeeksMen(m: WarMan): boolean {
        const t = m.lane >= 0 ? this.laneTargets.get(squadOf(m)) : undefined;
        return t?.targetLane !== undefined && !(this.tournament && this.tournamentWallBetween(m.f, m.x, m.y, t.x, t.y));
    }

    /** m 正打着门墙 b，敌兵 o 是不是隔在这面墙后面：两人连线穿过墙线的那一点上，还有没有立着的门墙。
     *  城角两面墙都挨着，不能只认城门那面的墙线，按自己正对它的方向判 */
    private beyondWall(b: WarBuilding, m: { f: number; x: number; y: number }, o: { x: number; y: number }): boolean {
        const g = isWallPost(b) ? null : b.section?.gate ?? (b.key === 'STONE_GATE' ? b : null);
        if (!g) return (o.x - b.x) * (b.x - m.x) + (o.y - b.y) * (b.y - m.y) > 0;
        // 墙沿一条格轴走，只看另一条格轴上两人是不是分在墙线两侧
        const n = this.gateOutwardNormal(g, m.x, m.y), k = n.x * n.y > 0 ? 0 : 1, at = this.tileAB(g.x, g.y)[k];
        const dm = this.tileAB(m.x, m.y)[k] - at, dO = this.tileAB(o.x, o.y)[k] - at;
        if (dm * dO >= 0) return false;
        const t = dm / (dm - dO), x = m.x + (o.x - m.x) * t, y = m.y + (o.y - m.y) * t;
        return this.wallIndex.near(this.wallGates, x, y).some((w) => w.f !== m.f && this.wallStanding(w) && this.bldDist2(x, y, w) < 40 * 40);
    }

    /** 近战兵到墙前沿墙展开。只选敌方有门的墙段，晋级赛还要在当前可攻的圈上。 */
    private nearestSectionWall(m: { f: number; x: number; y: number }, r2: number, ahead?: WarBuilding[]): WarBuilding | null {
        let best: WarBuilding | null = null, dist = Math.min(r2, WALL_NEAR_REACH ** 2);
        for (const b of this.wallIndex.near(this.wallGates, m.x, m.y)) {
            if (b.f === m.f || !b.section || b.key === 'STONE_GATE' || !this.wallStanding(b)) continue;
            if (ahead && !ahead.includes(b.section.gate)) continue;
            const d = this.bldDist2(m.x, m.y, b);
            if (d < dist) { best = b; dist = d; }
        }
        return best;
    }

    /** 晋级赛：前方的门墙与可到达的建筑按距离选择。 */
    private tournamentStructureFor(m: { f: number; x: number; y: number }, r2: number, melee: boolean): WarBuilding | null {
        const s = 1 - m.f as 0 | 1;
        if (this.tournamentRingR(s, m.x, m.y) > 21 + Math.sqrt(r2) / TAC_TILE_H) return null;   // 离敌要塞还远（圈层距每格最少 48px）
        let t: WarBuilding | null = null, td = r2;
        const near = (b: WarBuilding): void => {
            const d = this.bldDist2(m.x, m.y, b);
            if (d < td) { td = d; t = b; }
        };
        const ahead = this.tournamentGatesAhead(s, this.tournamentRingOf(s, m.x, m.y));
        for (const b of ahead) near(b);
        const wall = melee && this.nearestSectionWall(m, td, ahead);
        if (wall) near(wall);
        for (const b of this.defBuildings) {
            if (b.f === s && this.wallStanding(b) && !this.tournamentWallBetween(m.f, m.x, m.y, b.x, b.y)) near(b);
        }
        return t;
    }

    /** 晋级赛第 s 座要塞城中心（与 buildDeCity 落要塞的原点同一处） */
    private tournamentFortCenter(s: number): { x: number; y: number } {
        return { x: this.worldCX + (s === 0 ? -TOURNAMENT_FORT_X : TOURNAMENT_FORT_X), y: this.worldCY + TOURNAMENT_FORT_Y - TAC_TILE_H / 2 };
    }

    /** 晋级赛第五批出生点：取离阵位最近、还没人占的城中心空地（中圈石墙以内，不压墙、门、建筑）。没空地了就按原阵位。 */
    private tournamentSentrySpot(s: 0 | 1, x: number, y: number): [number, number] {
        const t = this.tournament!;
        t.sentrySpots ??= [this.buildSentrySpots(0), this.buildSentrySpots(1)];
        let best: { x: number; y: number; used: boolean } | null = null, bd = Infinity;
        for (const p of t.sentrySpots[s]) {
            if (p.used) continue;
            const d = (p.x - x) ** 2 + (p.y - y) ** 2;
            if (d < bd) { bd = d; best = p; }
        }
        if (!best) return [x, y];
        best.used = true;
        return [best.x, best.y];
    }

    private citySpots: { x: number; y: number; used: boolean }[] | null = null;
    /** 城圈以内的空落点（不压墙、不进建筑）；城墙还没建好 = null */
    private cityFreeSpots(): { x: number; y: number; used: boolean }[] | null {
        this.ensureGateInfo();
        const r = this.ringBox;
        if (!r) return null;
        return this.citySpots ??= this.freeSpots({ x: this.worldCX + ((r.a0 + r.a1) - (r.b0 + r.b1)) * TAC_TILE_W / 4, y: this.worldCY + ((r.a0 + r.a1) + (r.b0 + r.b1)) * TAC_TILE_H / 4 }, Math.min(r.a1 - r.a0, r.b1 - r.b0) / 2 - 1);
    }

    /**
     * 守方在城里守的那一批：固定方阵 3-3-3（三排各三队），主将在前排正中再往前一排；
     * 全阵以城心居中、朝敌军方向展开，遇到城内建筑由 settle 就近让开。
     * 🔴 [2026-12-31 主人「城中排阵用方阵 3-3-3」]
     */
    private planCityPosts(ports: readonly WarSpawn[], quota: number): void {
        const free = this.cityFreeSpots(), r = this.ringBox;
        const [ca, cb] = r ? [(r.a0 + r.a1) / 2, (r.b0 + r.b1) / 2] : this.tileAB(this.deCityCenter.x, this.deCityCenter.y);
        const R = r ? Math.min(r.a1 - r.a0, r.b1 - r.b0) / 2 - 1 : Math.max(6, (this.deCity!.width - 400) / (2 * TAC_TILE_W) - 2);
        const spots = (free ?? []).filter(p => !p.used).map(p => this.tileAB(p.x, p.y));
        const u = this.advanceVec[1], v = this.sideVec[1], taken: [number, number][] = [];
        const at = (a: number, b: number) => ({ x: this.worldCX + (a - b) * TAC_TILE_W / 2, y: this.worldCY + (a + b) * TAC_TILE_H / 2 });
        /** 在 (a, b) 附近几格里挑最空旷、又不挨着别队的一处 */
        const settle = (a: number, b: number): { x: number; y: number } => {
            let best: [number, number] = [a, b], score = -Infinity;
            const near = spots.filter(([p, q]) => Math.abs(p - a) < 6 && Math.abs(q - b) < 6);
            if (near.length) for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
                const x = a + i, y = b + j;
                if (Math.max(Math.abs(x - ca), Math.abs(y - cb)) > R - 2) continue;
                let n = 0;
                for (const [p, q] of near) if (Math.abs(p - x) <= 2.5 && Math.abs(q - y) <= 2.5) n++;
                for (const [p, q] of taken) n -= 40 * Math.max(0, 6 - Math.max(Math.abs(p - x), Math.abs(q - y)));
                n -= 2 * Math.hypot(i, j);
                if (n > score) { score = n; best = [x, y]; }
            }
            taken.push(best);
            return at(...best);
        };
        const post = (p: WarSpawn, c: { x: number; y: number }): void => {
            const ranks = Math.ceil(Math.min(p.pool, quota / Math.max(1, p.pop)) / this.filesOfSide(p.key, 1));
            p.cityPost = { ...c, half: Math.max(0, ranks - 1) * marchDepthSpacingOf(p.key) / 2 };
        };
        // 城中守军固定方阵 3-3-3：三排各三队；主将站在前排正中再往前一排（同老方阵矛头位）
        if (!ports.length) return;
        const leads = ports.filter(p => p.commander);
        const squads = ports.filter(p => !p.commander).sort((a, b) => a.lane - b.lane);
        const blockOf = (p: WarSpawn): { width: number; depth: number } => {
            const files = this.filesOfSide(p.key, 1), radius = this.radiusOf(p.key);
            const ranks = Math.max(1, Math.ceil(Math.min(p.pool, quota / Math.max(1, p.pop)) / files));
            return { width: (files - 1) * marchSpacingOf(p.key) + 2 * radius, depth: (ranks - 1) * marchDepthSpacingOf(p.key) + 2 * radius };
        };
        const all = [...squads, ...leads];
        const widest = Math.max(1, ...all.map(p => blockOf(p).width));
        const deepest = Math.max(1, ...all.map(p => blockOf(p).depth));
        // 3×3 方阵按等距 400px 排（够老城圈里摆开、相邻队也不挤；大块头再按实际队宽队深撑开）
        const step = Math.max(400, widest + 120, deepest + 30);
        const colStep = step, rowStep = step;
        const center = at(ca, cb);
        const put = (p: WarSpawn, fwd: number, lat: number): void => {
            const wx = center.x + u.x * fwd + v.x * lat, wy = center.y + u.y * fwd + v.y * lat;
            let [a, b] = this.tileAB(wx, wy);
            const da = a - ca, db = b - cb, d = Math.max(Math.abs(da), Math.abs(db));
            if (d > R - 2) { a = ca + da * (R - 2) / d; b = cb + db * (R - 2) / d; }
            post(p, settle(a, b));
        };
        const rowN = Math.max(3, Math.ceil(squads.length / 3));
        const rowFwd = (r: number): number => (leads.length ? rowN / 2 - (r + 1) : (rowN - 1) / 2 - r) * rowStep;
        squads.forEach((p, i) => put(p, rowFwd(Math.floor(i / 3)), ((i % 3) - 1) * colStep));
        leads.forEach((p, i) => put(p, leads.length ? rowN / 2 * rowStep : 0, (i - (leads.length - 1) / 2) * colStep));
    }

    /** 城里守军一个人的落点：在本队那处列阵（back＝第几排的纵深，lat＝横位），取最近、还没人占的空地 */
    private cityPostSpot(s: WarSpawn, back: number, lat: number, key: string): [number, number] {
        const C = s.cityPost ?? { ...this.deCityCenter, half: 0 }, u = this.advanceVec[1], v = this.sideVec[1], ahead = C.half - back;
        const x = C.x + u.x * ahead + v.x * lat, y = C.y + u.y * ahead + v.y * lat;
        let best: { x: number; y: number; used: boolean } | null = null, bd = Infinity;
        for (const p of this.cityFreeSpots() ?? []) {
            const d = p.used ? Infinity : (p.x - x) ** 2 + (p.y - y) ** 2;
            if (d < bd) { bd = d; best = p; }
        }
        if (best) { best.used = true; return [best.x, best.y]; }
        return this.settleCitySpawn(x, y, key);
    }

    /** 第 s 座要塞中圈石墙以内、每半格一个的空落点（与 settleCitySpawn 同一套占地框：墙门按 0.65 格、建筑按自身占地，外加身位） */
    private buildSentrySpots(s: number): { x: number; y: number; used: boolean }[] {
        this.ensureGateInfo();
        return this.freeSpots(this.tournamentFortCenter(s), 13.5);   // 中圈墙线 14.5 − 墙件半厚 0.58 − 身位
    }

    /** 以 c 为中心、半边 R 格以内每半格一个的空落点 */
    private freeSpots(c: { x: number; y: number }, R: number): { x: number; y: number; used: boolean }[] {
        const [ca, cb] = this.tileAB(c.x, c.y);
        const RAD = 0.35;
        const obs: { a: number; b: number; la: number; lb: number }[] = [];
        for (const sp of this.decorSprites) {
            const ob = sp.obstruction;
            if (sp.layer !== 'world' || !ob || sp.obstructionDisabled || sp.destroyed) continue;
            const [sa, sb] = this.tileAB(sp.x, sp.y);
            if (Math.abs(sa - ca) > R + 4 || Math.abs(sb - cb) > R + 4) continue;
            const wall = this.wallBySprite?.has(sp) || this.gateSpriteSet?.has(sp);
            obs.push({ a: sa, b: sb, la: (wall ? 0.65 : ob.x) + RAD, lb: (wall ? 0.65 : ob.y) + RAD });
        }
        const out: { x: number; y: number; used: boolean }[] = [];
        for (let a = -R; a <= R; a += 0.5) {
            for (let b = -R; b <= R; b += 0.5) {
                const pa = ca + a, pb = cb + b;
                if (obs.some(o => Math.abs(pa - o.a) < o.la && Math.abs(pb - o.b) < o.lb)) continue;
                out.push({ x: this.worldCX + (pa - pb) * (TAC_TILE_W / 2), y: this.worldCY + (pa + pb) * (TAC_TILE_H / 2), used: false });
            }
        }
        return out;
    }

    /**
     * 第五批警戒岗全部撤岗出击，两种情况任一即可：
     * 🔴 [2026-12-21 主人令「第五批出现后，并且兵力高于敌方，就全军出击」] 本方总兵力（场上 + 未出）超过敌方；
     * 🔴 [2026-12-21 主人令「守方第五批如果中间层城门被毁，也全军出击」] 本方要塞中间一圈（石墙圈，圈线 14.5）有城门被毁。
     */
    private releaseTournamentSentries(alive: readonly number[]): void {
        const t = this.tournament;
        if (!t) return;
        for (const f of [0, 1] as const) {
            if (!t.sentries[f] || (alive[f] <= alive[1 - f] && !this.tournamentMidGateDown(f))) continue;
            t.sentries[f] = 0;
            const c = this.tournamentFortCenter(f);
            this.playBattleSound('tournament_sortie_horn', c.x, c.y);
            for (const u of this.men) {
                if (u.f !== f || !u.guardPost?.sentry) continue;
                u.guardPost = undefined;
                u.stuckT = 0;
                u.aimT = 0;
            }
        }
    }

    /**
     * 🔴 [2026-12-22 主人「如果兵力处于优势，那么第五批就不要从城里出，直接从城外出，出来也是全军出击，从城里出会卡路的」]
     * 第五批上场那一刻本方总兵力（场上＋未出，同判负口径）高于敌方 ⇒ 改从本方开局抽定的第五批城外出兵口列阵（阵距恢复原样），
     * 不挂警戒（sentry），出来就是全军出击。兵力不占优照旧在城中心警戒。
     */
    private sentryWaveOutsideIfAhead(f: 0 | 1, ports: WarSpawn[]): void {
        if (this.hasMoreTroops(f)) for (const p of ports) Object.assign(p, this.sentryPortOutside(p));
    }
    /** 此刻总兵力（场上＋未出，同判负口径）多过对方 */
    private hasMoreTroops(f: 0 | 1): boolean {
        const alive = [0, 0];
        for (const s of this.troopPools) alive[s.f] += Math.max(0, s.pool) * s.pop;
        for (const m of this.men) if (m.hp > 0 && !m.siegeW) alive[m.f] += m.pop;
        return alive[f] > alive[1 - f];
    }
    /** 第五批的城中心出兵口换到城外：城中心阵位＝城心＋半距阵位偏移（见出兵口生成处 sentry ? 0.5），城外按整距摆回 */
    private sentryPortOutside(p: WarSpawn): WarSpawn {
        const f = p.f as 0 | 1, c = this.tournamentFortCenter(f), turn = this.tournamentWaveTurn(f, 4);
        return { ...p, x: turn.base.x + (p.x - c.x) * 2, y: turn.base.y + (p.y - c.y) * 2, turn, sentry: undefined };
    }

    /** 第 s 座要塞中间一圈的城门有没有被毁（门件落在离圈线 14.5 最近的位置：等轴半距 11.5～17.5） */
    tournamentMidGateDown(s: number): boolean {
        const c = this.tournamentFortCenter(s);
        return this.wallGates.some((b) => {
            if (b.f !== s || b.key !== 'STONE_GATE' || this.wallStanding(b)) return false;
            const r = Math.abs(b.x - c.x) / TAC_TILE_W + Math.abs(b.y - c.y) / TAC_TILE_H;
            return r >= 11.5 && r < 17.5;
        });
    }

    /** 晋级赛：点在第 s 座要塞的第几圈之内（0 内城、1 中圈、2 外圈栅栏内、3 栅栏外）。圈心比排版原点（tournamentFortCenter）低半格，三圈墙恰在 8.5 / 14.5 / 20.5。 */
    tournamentRingOf(s: number, x: number, y: number): number {
        const r = this.tournamentRingR(s, x, y);
        return r < 8.5 ? 0 : r < 14.5 ? 1 : r < 20.5 ? 2 : 3;
    }
    /** 晋级赛：在任一座要塞的三圈墙里 */
    inTournamentFort(x: number, y: number): boolean {
        return !!this.tournament && (this.tournamentRingOf(0, x, y) < 3 || this.tournamentRingOf(1, x, y) < 3);
    }
    tournamentRingR(s: number, x: number, y: number): number {
        return Math.abs(x - this.worldCX - (s === 0 ? -TOURNAMENT_FORT_X : TOURNAMENT_FORT_X)) / TAC_TILE_W
            + Math.abs(y - this.worldCY - TOURNAMENT_FORT_Y) / TAC_TILE_H;
    }
    /** 晋级赛：墙段、城门属于哪一圈（0 内、1 中、2 外）。墙件正落在圈线上，取最近的那圈，不能用 tournamentRingOf */
    tournamentWallRing(b: WarBuilding): number {
        const r = this.tournamentRingR(b.f, b.x, b.y);
        return r < 11.5 ? 0 : r < 17.5 ? 1 : 2;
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
        const lt = m.lane >= 0 ? this.laneTargets.get(squadOf(m)) : undefined;
        const gateFocus = !!lt?.targetBld && lt.targetBld.key === 'STONE_GATE' && this.wallStanding(lt.targetBld);
        return (!this.ringOpen() || gateFocus) && !this.insideRing(m.x, m.y);
    }

    /**
     * 🔴 [2026-10-21 主人令「远程兵最后打建筑」「不是视野内，是地图中优先打人」]
     * 攻城战攻方**普通远程兵**（无攻城加成）：全图还有打得到的敌兵，就先去打人，不碰城门/建筑。
     * 「打得到」：城墙未破、自己在城外时，墙里射程外的敌兵不算（隔墙够不着，见 rangedHoldsOutside）。
     * 🔴 [2026-10-21 主人批「先追本队锁定的敌队」] 顺序：本队锁定的敌队（laneTargets.targetLane）里最近那个 →
     *    本队没锁敌队（或那队已打不到）→ 全图最近的敌兵；都没有 → null（才轮到城门/建筑）。不是普通远程兵恒 null。
     * 忍者同走这条：墙挡不住他，全图敌兵都打得到，不去砍门拆房。
     */
    private rangedMapFoe(m: WarMan): WarMan | null {
        if (!this.rangedMapFoeEligible(m)) return null;
        const tour = !!this.tournament && !isNinja(m.key);
        const hold = !tour && this.rangedHoldsOutside(m);
        const reach2 = (hold || tour) ? this.rangedShootReach2(m) : 0;
        const laneFoe = m.lane >= 0 ? this.laneTargets.get(squadOf(m))?.targetLane : undefined;
        this.foeIdx();
        let laneRes: WarMan | null = null, lbd = Infinity;
        // 先只看本队锁定的那一队（几十人）：够近（MARCH_R 内）直接返回，太远则与全图最近敌兵比较，防盲从千里外的队级目标
        const laneList = laneFoe !== undefined ? this.foeIdxLane.get(laneFoe) : undefined;
        if (laneList) {
            for (let i = 0; i < laneList.length; i++) {
                const o = laneList[i];
                if (o.f === m.f || o.hp <= 0 || o.siegeW || o.unseen) continue;
                const d = (o.x - m.x) ** 2 + (o.y - m.y) ** 2;
                if (hold && d > reach2 && this.insideRing(o.x, o.y)) continue;
                if (tour && d > reach2 && this.tournamentWallBetween(m.f, m.x, m.y, o.x, o.y)) continue;
                if (d < lbd) { lbd = d; laneRes = o; }
            }
        }
        if (laneRes && lbd <= MARCH_R * MARCH_R) return laneRes;
        let allRes: WarMan | null = null, bd = Infinity;
        const foes = this.foeIdxNot[m.f as 0 | 1];
        for (let i = 0; i < foes.length; i++) {
            const o = foes[i];
            if (o.f === m.f || o.hp <= 0 || o.siegeW || o.unseen) continue;
            const d = (o.x - m.x) ** 2 + (o.y - m.y) ** 2;
            if (hold && d > reach2 && this.insideRing(o.x, o.y)) continue;
            if (tour && d > reach2 && this.tournamentWallBetween(m.f, m.x, m.y, o.x, o.y)) continue;
            if (d < bd) { bd = d; allRes = o; }
        }
        return (laneRes && lbd <= bd * SQUAD_PREF_K * SQUAD_PREF_K) ? laneRes : allRes;
    }
    /** 晋级赛：进了第 f 方要塞栅栏（圈层 < 3）的敌兵和攻城器械，每帧算一次 */
    private tourIntrudersSec = -1;
    private tourIntruders: [WarMan[], WarMan[]] = [[], []];
    private tournamentIntruders(f: 0 | 1): WarMan[] {
        if (this.tourIntrudersSec !== this.battleSec) {
            this.tourIntrudersSec = this.battleSec;
            const [a, b] = this.tourIntruders;
            a.length = 0; b.length = 0;
            for (const o of this.men) {
                if (o.hp <= 0 || o.unseen) continue;
                const s = 1 - o.f as 0 | 1;
                if (this.tournamentRingOf(s, o.x, o.y) < 3) this.tourIntruders[s].push(o);
            }
        }
        return this.tourIntruders[f];
    }
    /** 离 m 最近、打得到（没隔敌墙，远程在射程内可隔墙）的入城敌兵；没有或 m 是攻城器械 / 警戒兵 → null。
     *  入城的冲车、投石车只叫近战回去砍：箭射不动器械 */
    tournamentIntruderFor(m: WarMan, from: { x: number; y: number } = m): WarMan | null {
        if (!this.tournament || m.siegeW || m.guardPost) return null;
        const list = this.tournamentIntruders(m.f as 0 | 1);
        if (!list.length) return null;
        const reach2 = m.key && this.statsFor(m.key, m.f, m.hero === true).rng > 65 ? this.rangedShootReach2(m) : 0;
        let best: WarMan | null = null, bd = Infinity;
        for (const o of list) {
            if (o.siegeW && reach2 > 0) continue;
            const d = (o.x - from.x) ** 2 + (o.y - from.y) ** 2;
            if (d >= bd || (d > reach2 && this.tournamentWallBetween(m.f, from.x, from.y, o.x, o.y))) continue;
            bd = d; best = o;
        }
        return best;
    }

    /**
     * 🔴 [2026-12-22 主人「印度的象队在斯巴达的城里，可是斯巴达的弓箭手却去打印度的城，不是应该优先全图打兵吗」]
     * 满图优先打人：攻城战只管攻方；晋级赛双方都管（第五批警戒兵除外，照旧守岗）。
     * 晋级赛「打得到」＝没隔着敌方立着的墙圈，或在射程内可隔墙射。
     */
    private rangedMapFoeEligible(m: WarMan): boolean {
        if (!m.key || m.siegeW || (WALL_PASS_TYPES.has(m.key) && !isNinja(m.key))) return false;
        if (this.tournament ? m.guardPost?.sentry === true : (this.battleType !== 'siege' || m.f !== 0)) return false;
        if (isNinja(m.key)) return true;
        return this.statsFor(m.key, m.f, m.hero === true).rng > 65 && !this.rangedHitsBuildings(m.key, m.f, m.hero === true);
    }
    /** 只问「有没有」：与 !!rangedMapFoe(m) 等价，找到第一个就停 */
    private rangedMapFoeAny(m: WarMan): boolean {
        if (!this.rangedMapFoeEligible(m)) return false;
        const tour = !!this.tournament && !isNinja(m.key);
        const hold = !tour && this.rangedHoldsOutside(m);
        const reach2 = (hold || tour) ? this.rangedShootReach2(m) : 0;
        this.foeIdx();
        const foes = this.foeIdxNot[m.f as 0 | 1];
        let any = false;
        for (let i = 0; i < foes.length; i++) {
            const o = foes[i];
            if (o.f === m.f || o.hp <= 0 || o.siegeW || o.unseen) continue;
            const d = (o.x - m.x) ** 2 + (o.y - m.y) ** 2;
            if (hold && d > reach2 && this.insideRing(o.x, o.y)) continue;
            if (tour && d > reach2 && this.tournamentWallBetween(m.f, m.x, m.y, o.x, o.y)) continue;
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
    rosterVer = 0;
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
            const sq = squadOf(o), arr = byLane.get(sq);
            if (arr) arr.push(o); else byLane.set(sq, [o]);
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
            if (o.f === m.f || o.hp <= 0 || o.siegeW || o.unseen) continue;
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
            if (o.f === m.f || o.hp <= 0 || o.siegeW || o.unseen) continue;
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
        for (const target of this.campWalls) target.claims = 0;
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

    /** 攻城武器的目标：🔴 [2026-12-28 主人令「攻城武器优先攻击城门，建筑」]
     *  🔴 [2026-12-28 主人「士兵变攻城武器改为接近城墙和城门都变，现在打墙不变」] 在墙边变出来的，手边没有城门和建筑，就地砸这段墙（门墙共用血槽），不绕远路去找门。
     *  其余：城还没破、人在城外 → 只给城门；城破了或已进城 → 城门和建筑（含箭塔）同档，就近打；都没了才给剩下的城墙段。
     *  同档内由调用方取离自己最近的那个；全空返回 []，调用方转去打兵。
     *  🔴 [2026-10-15 主人令「有坍塌动画的都是建筑」] 营寨也进了 `defBuildings` ⇒ 这里**必须按阵营过滤**，
     *    否则攻方的攻城武器会把自己营寨当成第一档目标去砸。
     *  🔴 [2026-12-22 主人「为什么士兵攻城的时候，只打城门，城墙，不打建筑呢？太不真实了」] 晋级赛分三圈墙，次序细一些：
     *  前方城门（没隔着完整墙圈的）→ 走得到的建筑 → 剩下的门墙。门破进了城就拆建筑，不回头去拆已经越过的门和墙。 */
    private siegeFirstTier(m: { f: number; x: number; y: number; key?: string }): WarBuilding[] {
        const tier = this.siegeFarTier(m);
        const hand2 = Math.max(m.key ? this.statsFor(m.key, m.f as 0 | 1).rng + this.radiusOf(m.key) : 0, TOURNAMENT_SIEGE_CONVERT_R) ** 2;
        const inHand = (b: WarBuilding): boolean => this.bldDist2(m.x, m.y, b) <= hand2;
        if (tier.some(inHand)) return tier;
        const s = 1 - m.f as 0 | 1, ahead = this.tournament ? null : this.siegeGatesAhead();
        const gates = ahead ? ahead.gates.filter(g => g.f === s && ahead.outside(m, g)) : this.tournamentGatesAhead(s, this.tournamentRingOf(s, m.x, m.y));
        const walls = gates.flatMap(g => g.section?.members.filter(b => b !== g && this.wallStanding(b) && inHand(b)) ?? []);
        return walls.length ? walls : tier;
    }

    /** 手边没有门墙时往哪儿去，分档见 siegeFirstTier */
    private siegeFarTier(m: { f: number; x: number; y: number }): WarBuilding[] {
        const attackerF = m.f;
        const bldOk = (b: WarBuilding): boolean => b.hp > 0 && !b.sprite.destroyed && !b.sprite.collapse && !b.sprite.asset.includes('_RUBBLE');
        const enemy = (b: WarBuilding): boolean => b.f !== attackerF;
        const standing = (b: WarBuilding): boolean => bldOk(b) && !b.sprite.obstructionDisabled && enemy(b);
        if (this.tournament) {
            const s = 1 - m.f as 0 | 1;
            const ahead = this.tournamentGatesAhead(s, this.tournamentRingOf(s, m.x, m.y));
            if (ahead.length > 0) return ahead;
            const open = this.defBuildings.filter(b => bldOk(b) && enemy(b) && !this.tournamentWallBetween(m.f, m.x, m.y, b.x, b.y));
            if (open.length > 0) return open;
        }
        const gates = this.wallGates.filter(b => b.key === 'STONE_GATE' && standing(b));
        const blds = [...this.defBuildings.filter(b => bldOk(b) && enemy(b)), ...this.campWalls.filter(b => b.key === 'STONE_GATE' && standing(b))];
        const walls = this.wallGates.filter(b => b.key !== 'STONE_GATE' && standing(b));
        const shut = !!this.tournament || (this.wallGates.length > 0 && !this.ringOpen() && !this.insideRing(m.x, m.y));
        for (const tier of shut ? [gates, walls, blds] : [[...gates, ...blds], walls]) if (tier.length > 0) return tier;
        return [];
    }

    /**
     * 🔴 [2026-10-15 主人令「让每一队有一个统一的攻击目标」「把每个受到攻击的目标只限制最多被4队攻击，其他的可以去攻击其他目标，实在没有目标打，可以原地待命」]
     * 每帧维护每支分队（50 人）唯一的「队级攻击目标（Lane Target）」：
     *   1. 每个目标（敌方分队 targetLane 或守城建筑/城门 targetBld）最多只允许 MAX_LANE_ATTACKERS = 4 支分队同时锁定攻击；
     *   2. 超出 4 队的分队自动分流去攻击其他未满 4 队的目标；若所有可打目标均已满 4 队，则不分配队级目标；
     *      [2026-10-26 主人令] 野战未分到目标的队伍由领队带队、队员保持槽位，按本队最低速度前进（含自动跟随的玩家）；
     *   3. 攻城战守军最后一批若在城里，城门被摧毁前原地待命，城门被摧毁后集体发动反攻。
     */
    private isInsideAttackerCamp(x: number, y: number): boolean {
        if (this.battleType !== 'siege') return false;
        const cityCen = this.deCity ? this.deCityCenter : this.spawnBases[1];
        const bases = this.spawns.find(s => s.f === 0)?.sites?.map(t => t.turn.base) ?? [this.spawnBases[0]];
        return bases.some(b => {
            const campDist = Math.hypot(b.x - cityCen.x, b.y - cityCen.y);
            return campDist >= 900 && Math.hypot(x - b.x, y - b.y) < 580
                && Math.hypot(x - cityCen.x, y - cityCen.y) > campDist * 0.55;
        });
    }

    /** 攻城战的城心（守方「入城者」判据用）；非攻城战返回 null */
    defCityCenter(): { x: number; y: number } | null {
        if (this.battleType !== 'siege') return null;
        return this.deCity ? this.deCityCenter : (this.spawnBases[1] ?? null);
    }

    private defenderCityReturnGoal(m: WarMan): { x: number; y: number } {
        if (m.guardPost) return m.guardPost;
        // 🔴 [2026-10-20 主人令「第一波守军没目标时回城外列阵位置」] 城外出来的守军没目标时回自己出来的那座城门前，不穿城门回城
        if (m.post?.f === 1) return this.fieldBoundPt(m.post.x, m.post.y);
        const sp = m.lane >= 0 ? this.spawns[m.lane] : undefined;
        if (sp) return { x: sp.x, y: sp.y };
        return this.deCity ? this.deCityCenter : this.spawnBases[1];
    }

    private updateLaneTargets(): void {
        const MAX_LANE_ATTACKERS = 4;
        const laneInfo = new Map<number, { f: number; lane: number; x: number; y: number; n: number; pop: number; post: WarMan['post']; inside: number; meleeOnly: boolean; guard: boolean; seen: number; ninja: boolean }>();
        if (this.battleType === 'siege' && this.siegeWithWalls) this.ensureGateInfo();
        const regularLanes = new Set<number>();
        for (const m of this.men) {
            if (m.hp > 0 && m.lane >= 0 && !m.siegeW && !m.hero) regularLanes.add(squadOf(m));
        }
        for (const m of this.men) {
            // 本队尚有普通兵存活时按普通兵算分队重心；若全场仅剩玩家本人（且不在攻方营地内），玩家自身也计入分队以正常获得队级目标；
            // 伏兵（lane=-1）按阵营归入虚拟分队（-10 - m.f），使对方常规分队能感知并锁定伏兵群
            if (m.hp <= 0 || m.siegeW) continue;
            if (m.lane < 0 && m.hero) continue;
            if (m.hero && (regularLanes.has(squadOf(m)) || (this.battleType === 'siege' && m.f === 0 && this.isInsideAttackerCamp(m.x, m.y)))) continue;
            const laneKey = squadOf(m);
            const inR = (this.battleType === 'siege' && this.siegeWithWalls && this.insideRing(m.x, m.y)) ? 1 : 0;
            const isMelee = !WALL_PASS_TYPES.has(m.key) && this.statsFor(m.key, m.f, false).rng <= 65;
            const isGuard = !!m.guardPost;
            const seen = m.unseen ? 0 : 1, ninja = isNinja(m.key);
            const mPop = Math.max(1, m.pop ?? 1);
            const cur = laneInfo.get(laneKey);
            if (!cur) {
                laneInfo.set(laneKey, { f: m.f, lane: m.lane, x: m.x, y: m.y, n: 1, pop: mPop, post: m.post, inside: inR, meleeOnly: isMelee, guard: isGuard, seen, ninja });
            } else if (cur.guard && !isGuard) {
                // 本队尚有城外作战的守军存活时，分队目标只按城外的算，不被城里 guardPost 守军污染
                cur.x = m.x;
                cur.y = m.y;
                cur.n = 1;
                cur.pop = mPop;
                cur.post = m.post;
                cur.inside = inR;
                cur.meleeOnly = isMelee;
                cur.guard = false;
                cur.seen = seen;
                cur.ninja = ninja;
            } else if (!cur.guard && isGuard) {
                continue;
            } else {
                cur.x += m.x;
                cur.y += m.y;
                cur.n++;
                cur.pop += mPop;
                cur.inside += inR;
                cur.seen += seen;
                if (!ninja) cur.ninja = false;
                if (!isMelee) cur.meleeOnly = false;
            }
        }
        for (const info of laneInfo.values()) {
            info.x /= info.n;
            info.y /= info.n;
        }
        for (const lane of [...this.laneTargets.keys()]) {
            if (!laneInfo.has(lane)) {
                this.laneTargets.delete(lane);
                this.laneSwitchAt.delete(lane);
            }
        }

        const cityCen = this.deCity ? this.deCityCenter : this.spawnBases[1];
        // 🔴 [2026-12-29 主人「两军就不会在同一个地方，反复拉锯了」] 外圈还没破口时，攻方各队（城寨也算）只管自己这座门：
        //    敌兵还在另一座门那边（差出 300px 才算），就不横穿过去找他们，先打眼前这座门；守军自己会赶过来
        const doors = this.battleType === 'siege' && this.siegeCamp && !this.passGate && !this.ringOpen() ? this.siegeLanes.map(l => l.to) : [];
        const doorOf = (p: { x: number; y: number }): 0 | 1 => Math.hypot(p.x - doors[0].x, p.y - doors[0].y) <= Math.hypot(p.x - doors[1].x, p.y - doors[1].y) ? 0 : 1;
        const atOtherDoor = (info: { f: number; x: number; y: number }, e: { x: number; y: number }): boolean => {
            if (info.f !== 0 || doors.length !== 2) return false;
            const mine = doors[doorOf(info)], other = doors[1 - doorOf(info)];
            return Math.hypot(e.x - other.x, e.y - other.y) + 300 < Math.hypot(e.x - mine.x, e.y - mine.y);
        };
        const canReachLane = (info: { f: number; x: number; y: number; inside: number; n: number; meleeOnly: boolean; guard: boolean; ninja: boolean }, eInfo: { x: number; y: number; inside: number; n: number; seen: number }): boolean => {
            if (eInfo.seen === 0) return false;   // 整队都是还没露面的忍者
            if (atOtherDoor(info, eInfo)) return false;
            if (this.battleType === 'siege') {
                // 攻城战守方绝不远征打进攻方营地，只迎击已离开营地逼近城池之敌
                if (info.f === 1 && this.isInsideAttackerCamp(eInfo.x, eInfo.y)) return false;
                // 城门被摧毁前，城门刷新的守军原地守门；城门被摧毁后 guard 已清除，集体发动反攻
                if (info.f === 1 && info.guard) return false;
                if (this.siegeWithWalls) {
                    if (info.f === 0 && !info.ninja && !this.ringOpen() && info.inside === 0 && eInfo.inside === eInfo.n) return false;
                }
            }
            if (info.guard && (eInfo.x - info.x) ** 2 + (eInfo.y - info.y) ** 2 > 420 * 420) return false;
            return true;
        };
        // 门没破时，守在城里不出来的那批，隔得远就先不管
        const farGuard = (info: { f: number; x: number; y: number }, e: { guard: boolean; x: number; y: number }): boolean =>
            this.battleType === 'siege' && info.f === 0 && e.guard && Math.hypot(e.x - info.x, e.y - info.y) > 520;

        const squadQuota = Math.max(25, this.sideCap / SIDE_LANES);
        const laneClaims = new Map<number, { count: number; pop: number }>();
        const addClaim = (eLane: number, pop: number): void => {
            const c = laneClaims.get(eLane);
            if (c) { c.count++; c.pop += pop; } else laneClaims.set(eLane, { count: 1, pop });
        };
        const subClaim = (eLane: number, pop: number): void => {
            const c = laneClaims.get(eLane);
            if (!c) return;
            c.count--; c.pop -= pop;
            if (c.count <= 0) laneClaims.delete(eLane);
        };
        const isLaneFull = (eLane: number): boolean => {
            const c = laneClaims.get(eLane);
            if (!c || c.count < MAX_LANE_ATTACKERS) return false;
            return c.count >= MAX_LANE_ATTACKERS * 2 || c.pop >= MAX_LANE_ATTACKERS * squadQuota * 0.75;
        };
        const bldClaims = new Map<WarBuilding, number>();

        // 第一遍拆为 1A 保旧定额 + 1B 合规改向：避免边保旧边跨目标抢占名额造成每帧互踢（2026-12-30）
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
                if (!eInfo || eInfo.f === info.f || !canReachLane(info, eInfo)) {
                    this.laneTargets.delete(lane);
                    continue;
                }
                // 满员后凑过去的守军/近战围攻队不占名额
                if (prev.extra) {
                    prev.x = eInfo.x;
                    prev.y = eInfo.y;
                    continue;
                }
                if (isLaneFull(prev.targetLane)) {
                    this.laneTargets.delete(lane);
                    continue;
                }
                prev.x = eInfo.x;
                prev.y = eInfo.y;
                addClaim(prev.targetLane, info.pop);
            } else if (prev.targetBld !== undefined) {
                const gatesOnly = this.battleType === 'siege' && this.siegeWithWalls && !this.ringOpen() && info.inside === 0;
                // 🔴 [2026-10-30 主人定「先把当前目标打掉，再去下一个目标」] 正打的城门打到倒，不因别处破口转火；正拆的房子遇到敌队就放下（见下一段）
                if (!this.wallStanding(prev.targetBld) || (gatesOnly && prev.targetBld.key !== 'STONE_GATE') || (bldClaims.get(prev.targetBld) ?? 0) >= MAX_LANE_ATTACKERS) {
                    this.laneTargets.delete(lane);
                } else {
                    prev.x = prev.targetBld.x;
                    prev.y = prev.targetBld.y;
                    bldClaims.set(prev.targetBld, (bldClaims.get(prev.targetBld) ?? 0) + 1);
                }
            }
        }
        // 1B 合规中途改向：只遍历 1A 保留下来的非 extra 敌队锁定者，绝不挤掉其他已保留友队
        const defScore = (d: number, cd: number): number => d * 0.65 + cd * 0.75;
        for (const [lane, info] of existingEntries) {
            const prev = this.laneTargets.get(lane);
            if (!prev || prev.extra || prev.targetLane === undefined) continue;
            const eInfo = laneInfo.get(prev.targetLane);
            if (!eInfo) continue;
            const prevD = Math.hypot(eInfo.x - info.x, eInfo.y - info.y);
            if (prevD <= 360 || this.battleSec - (this.laneSwitchAt.get(lane) ?? -99) < SQUAD_SWITCH_SEC) continue;
            const defSiege = this.battleType === 'siege' && info.f === 1;
            const prevCityD = defSiege ? Math.hypot(eInfo.x - cityCen.x, eInfo.y - cityCen.y) : 0;
            let interceptLane = prev.targetLane, interceptInfo = eInfo;
            let bestD = prevD, bestScore = defScore(prevD, prevCityD);
            for (const [oLane, oInfo] of laneInfo) {
                if (oLane === prev.targetLane || oInfo.f === info.f || !canReachLane(info, oInfo) || farGuard(info, oInfo) || isLaneFull(oLane)) continue;
                const oD = Math.hypot(oInfo.x - info.x, oInfo.y - info.y);
                if (defSiege) {
                    const oCityD = Math.hypot(oInfo.x - cityCen.x, oInfo.y - cityCen.y);
                    const oScore = defScore(oD, oCityD);
                    const nearIntercept = oD < 260 && oD + 160 < prevD && oCityD <= prevCityD + 120 && oD < bestD;
                    const cityThreat = prevCityD > 420 && oScore + 220 < bestScore;
                    if (nearIntercept || cityThreat) {
                        bestD = oD;
                        bestScore = oScore;
                        interceptLane = oLane;
                        interceptInfo = oInfo;
                    }
                } else if (oD < 300 && oD + 140 < bestD) {
                    bestD = oD;
                    interceptLane = oLane;
                    interceptInfo = oInfo;
                }
            }
            if (interceptLane !== prev.targetLane) {
                subClaim(prev.targetLane, info.pop);
                addClaim(interceptLane, info.pop);
                prev.targetLane = interceptLane;
                prev.x = interceptInfo.x;
                prev.y = interceptInfo.y;
                this.laneSwitchAt.set(lane, this.battleSec);
            }
        }

        // 🔴 [2026-12-28 主人令「让士兵优先找兵打，如果碰到建筑再攻击建筑」] 正拆房子的分队：有打得到、还没满额的敌队，就放下房子去打人。
        //    正在打的城门照旧打完（门后的兵本来就要破门才够得着；门外近处来了敌兵，由每个兵自己转身，见 leaveBld）
        for (const [lane, t] of this.laneTargets) {
            const info = laneInfo.get(lane);
            if (!info || !t.targetBld?.bld) continue;
            for (const [eLane, e] of laneInfo) {
                if (e.f === info.f || isLaneFull(eLane) || farGuard(info, e) || !canReachLane(info, e)) continue;
                this.laneTargets.delete(lane);
                bldClaims.set(t.targetBld, (bldClaims.get(t.targetBld) ?? 1) - 1);
                break;
            }
        }

        // 第二遍：为尚无目标的分队分配未满额的新目标；若眼前 420px 内有战事而未满额目标在远方，就近围攻不弃近追远
        if (this.battleType === 'siege' && this.centerBld === undefined) this.centerBld = this.pickCenterBuilding();
        for (const [lane, info] of laneInfo) {
            const had = this.laneTargets.get(lane);
            if (lane < 0 || (had && !had.extra)) continue;
            const uF = this.fwdOf({ f: info.f, lane: info.lane, post: info.post }), uS = this.sideOf({ f: info.f, lane: info.lane, post: info.post });
            let bestELane: number | undefined, bestEScore = Infinity, bestERawDist = Infinity;
            let nearestELane: number | undefined, nearestEDist = Infinity;
            let noGateELane: number | undefined, noGateScore = Infinity;
            let fallbackCityELane: number | undefined, fallbackCityDist = Infinity, fallbackRawDist = Infinity;
            for (const [eLane, eInfo] of laneInfo) {
                if (eInfo.f === info.f || !canReachLane(info, eInfo)) continue;
                const dx = eInfo.x - info.x, dy = eInfo.y - info.y;
                const rawDist = Math.hypot(dx, dy);
                if (farGuard(info, eInfo)) continue;
                if (rawDist < nearestEDist) {
                    nearestEDist = rawDist;
                    nearestELane = eLane;
                }
                const cityDist = (this.battleType === 'siege' && info.f === 1) ? Math.hypot(eInfo.x - cityCen.x, eInfo.y - cityCen.y) : 0;
                if (this.battleType === 'siege' && info.f === 1 && cityDist < fallbackCityDist) {
                    fallbackCityDist = cityDist;
                    fallbackCityELane = eLane;
                    fallbackRawDist = rawDist;
                }
                if (isLaneFull(eLane)) continue;
                const claims = laneClaims.get(eLane)?.count ?? 0;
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
            if (had?.extra && had.targetLane !== undefined) {
                const hadInfo = laneInfo.get(had.targetLane);
                const hadD = hadInfo ? Math.hypot(hadInfo.x - info.x, hadInfo.y - info.y) : Infinity;
                if (hadInfo && hadD <= 450 && (bestELane === undefined || bestERawDist > hadD + 380)) continue;
            }
            if (nearestELane !== undefined && nearestEDist < 420 && (bestELane === undefined || (bestERawDist > nearestEDist + 450 && bestERawDist > 600))) {
                const nearInfo = laneInfo.get(nearestELane)!;
                this.laneTargets.set(lane, { targetLane: nearestELane, x: nearInfo.x, y: nearInfo.y, extra: true });
                continue;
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
                if (bestELane !== undefined && bestEInfo) {
                    noteReassign();
                    this.laneTargets.set(lane, { targetLane: bestELane, x: bestEInfo.x, y: bestEInfo.y });
                    addClaim(bestELane, info.pop);
                    if (had?.targetLane !== bestELane) this.laneSwitchAt.set(lane, this.battleSec);
                    continue;
                }
                const gatesOnly = this.siegeWithWalls && !this.ringOpen() && info.inside === 0;
                const gates = this.wallGates.filter(b => b.key === 'STONE_GATE');
                let pool = gatesOnly ? gates : [...this.defBuildings, ...gates];
                // 守军还在另一座门那边：全军打眼前这座，不受每门 4 队的限制，免得多出来的队又绕去别处
                const own = gates.length > 0 && info.inside === 0 && [...laneInfo.values()].some(e => e.f === 1 && !e.guard && e.inside < e.n && atOtherDoor(info, e));
                if (own) {
                    const door = doors[doorOf(info)];
                    pool = [...gates].sort((p, q) => Math.hypot(p.x - door.x, p.y - door.y) - Math.hypot(q.x - door.x, q.y - door.y)).slice(0, 1);
                }
                let bestBld: WarBuilding | undefined, bestBldScore = Infinity;
                for (const b of pool) {
                    if (b.f === info.f || !this.wallStanding(b)) continue;
                    const bClaims = bldClaims.get(b) ?? 0;
                    if (bClaims >= MAX_LANE_ATTACKERS && !own) continue;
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
                addClaim(bestELane, info.pop);
                if (had?.targetLane !== bestELane) this.laneSwitchAt.set(lane, this.battleSec);
            } else if (!had && this.battleType === 'siege' && info.f === 1 && fallbackCityELane !== undefined) {
                // 攻城战守方：若场上敌队均已满额围攻，仍向离城最近的敌队迎击靠拢，不在防区原地发呆
                const eInfo = laneInfo.get(fallbackCityELane)!;
                this.laneTargets.set(lane, { targetLane: fallbackCityELane, x: eInfo.x, y: eInfo.y, extra: true });
            }
        }
    }

    /** behind：正砸着的门墙，隔在它后面的敌兵不算 */
    search(m: { x: number; y: number; f: number }, radius: number, minRange = 0, reserve = true, behind?: WarBuilding): WarMan | WarBuilding | null {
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
            ? this.laneTargets.get(squadOf(wm as WarMan)) : undefined;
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
        const ninja = isNinja(wm.key);
        const outOnly = m.f === 0 && this.battleType === 'siege' && this.siegeWithWalls && !!wm.key && !ninja
            && !(m as { siegeW?: boolean }).siegeW && this.statsFor(wm.key, m.f as 0 | 1, (m as { hero?: boolean }).hero === true).rng <= 65
            && (this.ensureGateInfo(), !this.insideRing(m.x, m.y)) && (!this.ringOpen() || gateFocus);
        // 🔴 [2026-10-20 主人报「远程不攻击建筑后，远程兵就在城外转，也进不了城」]
        //    攻方远程在城外、墙还封着：城里的敌兵只在**射程内**才锁（隔墙放箭，同 DE）；射程外的不锁 ——
        //    原来会锁上墙后够不着的兵，朝他走、顶在墙上被推挤着打转（远程又不打墙门，卡死）。
        const rangedOutReach2 = this.rangedHoldsOutside(m as WarMan) ? this.rangedShootReach2(m as WarMan) : 0;
        // 晋级赛：隔着敌方要塞还没破的墙圈够不着，不锁；远程在射程内照样隔墙射
        const tourSep = !!this.tournament && !!wm.key && !(m as { siegeW?: boolean }).siegeW && !WALL_PASS_TYPES.has(wm.key);
        const tourRanged = tourSep && this.statsFor(wm.key!, m.f as 0 | 1, (m as { hero?: boolean }).hero === true).rng > 65;
        const tourReach2 = tourRanged ? this.rangedShootReach2(m as WarMan) : 0;
        // 🔴 [2026-10-27 主人令「军队寻敌左右摇摆不定。固定下，野战，攻城战，优先前方」] 下面所有「谁更近」的比较
        //    改用前方加权距离²（frontScore）：正前方按原距离，横向 ×SEARCH_LAT_K、身后 ×SEARCH_BACK_K。
        //    左右两个差不多远的敌人不再来回换，正对面那个稳赢。双方各按自己的前进方向算，仍对称。
        //    分数恒 ≥ 真实距离²，所以下面圈层提前结束（floor 判据）照旧成立；视野半径照旧按真实距离筛。
        // 🔴 [2026-10-27 主人令「防守方优先守城，优先打身后的，或者说是进城的」] 攻城战守方：
        //    进城（墙圈内）或比自己更靠近城心的攻方兵（例：攻方敌战计伏兵出在城外阵位）算「入城者」，
        //    视野内有入城者就先打入城者（按真实距离挑最近），盖过分路带与本队目标。
        const fwdU = typeof wm.lane === 'number' ? this.fwdOf(m as WarMan) : this.fwdOf({ f: m.f });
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
            if (behind && this.beyondWall(behind, m, o)) return;
            if (tourSep && d > tourReach2 && this.tournamentWallBetween(m.f, m.x, m.y, o.x, o.y)) return;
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
            if (prefLane !== undefined && (squadOf(o) === prefLane || d < 65 * 65)) {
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
                if (o.f === m.f || o.hp <= 0 || o.unseen) continue;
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
                            if (o.f === m.f || o.hp <= 0 || o.unseen) continue;
                            const d = (o.x - m.x) ** 2 + (o.y - m.y) ** 2;
                            if (d < r2) consider(o, d);
                        }
                    }
                }
            }
        }
        const isHero = (m as { hero?: boolean }).hero === true;
        // 入城者 → 分路带 → 本队目标敌队 → 全视野；每档内 空闲 → 够得着 → 最近（候选在 consider 闭包里赋值，故用数组取第一个非空，免得 TS 把它们收窄成 null）
        const pTop = pFree ?? pInRange ?? pBest, pTopD = pFree ? pFd : pInRange ? pRd : pBd, nearD = free ? fd : inRange ? rd : bd;
        if (pTop && pTopD > nearD * SQUAD_PREF_K * SQUAD_PREF_K) { pFree = null; pInRange = null; pBest = null; }
        const manChosen = ([iFree, iInRange, iBest, bFree, bInRange, bBest, pFree, pInRange, pBest, free, inRange, best] as Array<WarMan | WarBuilding | null>)
            .find((c) => c !== null) ?? null;
        // 🔴 [2026-12-28 主人令「攻城武器优先攻击城门，建筑」] 目标分档见 siegeFirstTier；够得着就打，够不着就一路走过去，不停下打兵。
        //    只有近战冲车被敌兵贴脸挡住（reach + 18px 内）时先撞开他。
        // 晋级赛双方都可能有器械，各打对方要塞；攻城战只有攻方有（convertSiegeEngines）
        if ((m as { siegeW?: boolean }).siegeW && (!!this.tournament || ((this.battleType === 'siege' || !!this.deCampaignMapId) && m.f === 0))) {
            const mKey = (m as { key?: string }).key ?? '';
            const st = this.statsFor(mKey, m.f as 0 | 1);
            const rng = st.rng ?? 0;
            const reach = Math.max(rng, 65) + this.radiusOf(mKey);
            const reach2 = reach * reach;
            const bw = rng <= 65 && (this.siegeWithWalls || this.wallGates.length > 0 || this.campWalls.length > 0) ? this.blockedWall(m as Partial<WarMan>) : null;
            const tier = this.siegeFirstTier(m);
            // 门、建筑够得着，或只是擦着墙往那边走，就不改打墙；被墙顶死超过 1.5 秒才砸墙
            if (bw && bw.f !== m.f && !(bw.key !== 'STONE_GATE'
                && ((wm.stuckT ?? 0) <= 1.5 || tier.some((b) => this.bldDist2(m.x, m.y, b) <= reach2)))) {
                if (reserve) bw.claims++;
                return bw;
            }
            if (tier.length > 0) {
                let pick: WarBuilding | null = null, pd = Infinity, far: WarBuilding | null = null, fard = Infinity;
                for (const b of tier) {
                    const d = this.bldDist2(m.x, m.y, b);
                    const s = Math.sqrt(d);
                    if (s < fard) { fard = s; far = b; }
                    if (minR2 > 0 && d < minR2) continue;
                    if (s < pd) { pd = s; pick = b; }
                }
                // 最近的门在射击盲区里（贴太近伤害为 0）⇒ 先不锁，由 aimAtRaw 退开再打；退不动了才换射程内别的门。
                // 建筑不必认准一座：盲区外还有别的就直接打别的，一座都没有才退开
                const blind = minR2 > 0 && fard < minRange + SIEGE_BLIND_PAD && (far?.key === 'STONE_GATE' || !pick);
                const t = blind ? ((wm.stuckT ?? 0) > 1 ? pick : null) : pick ?? far;
                const td2 = t ? this.bldDist2(m.x, m.y, t) : Infinity;
                // 城门/城墙/建筑已在射程内 ⇒ 直接锁定攻城目标
                if (t && td2 <= reach2) {
                    if (reserve) t.claims++;
                    return t;
                }
                // 进攻途中（建筑尚在射程外）：
                // 近战冲车被敌兵贴脸挡住时撞开一条路，否则会被人墙顶死在原地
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
        // 攻方先打走得到的兵，近战兵到墙前就近打门或相邻墙段。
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
            if (ninja || (mRng > 65 && (!mKey || !this.rangedHitsBuildings(mKey, m.f as 0 | 1, isHero)))) {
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
            // 本队正要去打人：路上只打伸手就够得着的门和建筑，不绕过去拆，也不顺手砍墙
            const seek = this.laneSeeksMen(m as WarMan), bldR2 = seek ? Math.min(r2, (mReach + 8) ** 2) : r2;
            const closeWall = mRng <= 65 && !seek ? this.nearestSectionWall(m, r2) : null;
            // 接近墙之前仍随队向同一目标行进。
            if (!closeWall && lt?.targetBld && this.wallStanding(lt.targetBld) && (!gatesOnly || lt.targetBld.key === 'STONE_GATE')) {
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
            //    破口在别处时，贴着另一座城门的兵仍能就近拆门墙。
            const gates = this.wallIndex.gates(this.wallGates);
            const pool = gatesOnly ? gates : [...this.defBuildings, ...gates];
            let t: WarBuilding | null = closeWall, td = closeWall ? this.bldDist2(m.x, m.y, closeWall) : bldR2;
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
        // 🔴 [2026-12-21 主人报「军团不攻击栅栏门」] 晋级赛：栅栏别处已有缺口时，门后的敌兵不再算隔墙，近战兵锁着他直奔过去、
        //    被还立着的门（或墙）顶住就一直干站。与攻城战攻方同一条（见上「近战兵已被墙/门死死顶住」）：
        //    近战兵被敌方墙门顶住超过 0.35 秒、锁的敌兵又不在挥刀距离内 ⇒ 先砍开正挡着自己的这一件。
        //    营寨栅栏同理：不分模式，敌兵隔着栅栏就先砍开它。
        if (wm.key && (wm.blockedBy?.campFence || (manChosen && this.tournament))) {
            const bgT = this.blockedWall(wm);
            const st = this.statsFor(wm.key, m.f as 0 | 1, isHero);
            const reachT = Math.max(st.rng ?? 0, 65) + this.radiusOf(wm.key);
            if (bgT && bgT.f !== m.f && (st.rng ?? 0) <= 65 && (wm.stuckT ?? 0) > 0.35
                && (!manChosen || (manChosen.x - m.x) ** 2 + (manChosen.y - m.y) ** 2 > (reachT + 18) ** 2)) {
                if (reserve) bgT.claims++;
                return bgT;
            }
        }
        // 🔴 [2026-12-22 主人「为什么士兵攻城的时候，只打城门，城墙，不打建筑呢？太不真实了」] 晋级赛双方都照攻城战攻方的规矩：
        //    视野里没有打得到的兵时就近打建筑或前方城门，近战兵也能就近攻打相邻墙段。
        //    仍以人为先：普通远程兵全场还有打得到的兵、近战兵本方城里进了敌兵，就不停下拆房子（走位见 aimAtRaw）。
        if (this.tournament && !manChosen && !guardPost && wm.key && !wm.siegeW) {
            const rng = this.statsFor(wm.key, m.f as 0 | 1, isHero).rng ?? 0, melee = rng <= 65;
            const bg = melee ? this.blockedWall(wm) : null, wall = bg && bg.f !== m.f ? bg : null;
            const seek = this.laneSeeksMen(m as WarMan);   // 同攻城战：本队正要去打人，路上只打够得着的
            const near = this.tournamentStructureFor(m, seek ? Math.min(r2, (Math.max(rng, 65) + this.radiusOf(wm.key) + 8) ** 2) : r2, melee && !seek);
            if (!near && !wall) return null;
            const goMen = ninja ? this.hasRangedMapFoe(m as WarMan) : melee || this.rangedHitsBuildings(wm.key, m.f, isHero)
                ? !!this.tournamentIntruderFor(m as WarMan) : this.tournamentHasOpenFoe(m as WarMan);
            const b = goMen ? null : near;
            const inHand = !!b && this.bldDist2(m.x, m.y, b) <= (Math.max(rng, 65) + this.radiusOf(wm.key)) ** 2;
            const pinned = !!wall && !inHand && ((wm.stuckT ?? 0) > 0.35 || (wall.key === 'STONE_GATE' && !goMen));
            const t = pinned ? wall : b ?? (goMen ? null : wall);
            if (t && reserve) t.claims++;
            return t;
        }
        const wallAtk = (this.battleType === 'siege' && m.f === 0) || !!this.tournament;
        const wallAhead = wallAtk ? this.blockedWall(m as Partial<WarMan>) : null;
        for (const b of wallAtk ? (wallAhead ? [wallAhead] : []) : this.wallGates) {   // 🔴 [2026-10-12 主人令「优先攻击其他，最后考虑城墙」] 攻方只打正挡着自己的那段墙
            if (manChosen) break;   // 🔴 [2026-10-12] 士兵优先打兵
            if (wallAtk && b.key !== 'STONE_GATE' && (this.statsFor(wm.key ?? '', m.f as 0 | 1).rng ?? 0) > 65) continue;   // 远程兵不砍墙
            // 🔴 [2026-08-23] 墙已坍塌 → 不再锁定（兜底循环同样跳过，防全塌）
            if (b.f === m.f || b.hp <= 0 || b.sprite.destroyed || b.sprite.obstructionDisabled) continue;
            const d = (b.x - m.x) ** 2 + (b.y - m.y) ** 2;
            if (d >= r2) continue;
            const tooNear = minR2 > 0 && d < minR2;
            if (b.claims >= SPREAD_CAP && !wallAtk) continue;   // 攻方打墙不封顶（墙靠推挤沿线铺开）
            if (d < bd) { bd = d; best = b; }
            if (!tooNear && d < fd) { fd = d; free = b; }
        }
        const chosen = (pFree ?? pInRange ?? pBest) ?? (free ?? inRange ?? best);
        if (chosen && reserve) chosen.claims++;
        return chosen;
    }

    /** 墙/门/垛段是否还立着（`_DAMAGED` 也算立着；_RUBBLE/已销毁/正在倒塌 = 不立） */
    wallStanding(b: WarBuilding): boolean {
        if (b.bld) return b.hp > 0 && !b.sprite.destroyed && !b.sprite.collapse && !b.sprite.asset.includes('_RUBBLE');
        return !b.sprite.destroyed && !b.sprite.obstructionDisabled && !b.sprite.collapse && !b.sprite.asset.includes('_RUBBLE');
    }

    /**
     * 🔴 [2026-10-20 主人令「城墙的坍塌不是血量0，是随机形成75.50.25.0四种效果」；2026-12-28 共用血槽后主人重申「城墙应该是随机不同程度的破碎」]
     * 每节墙随机抽一档，塌后就停在这一档的样子。与城门共用血槽的墙随城门归零一起通行，独立墙件（城垛等）血量降到这一档即通行。城门与建筑恒为 0。
     */
    wallBreachRatio(b: WarBuilding): number {
        if (b.bld || b.key === 'STONE_GATE') return 0;
        let r = this.wallBreachRatios.get(b);
        if (r === undefined) {
            r = ([0.75, 0.50, 0.25, 0] as const)[Math.floor(Math.random() * 4)];
            this.wallBreachRatios.set(b, r);
        }
        return r;
    }

    /** 画面上的完好程度。共用血槽的墙从完好走向自己的破口档，同一时刻各节破损不同；其余按血量。 */
    wallLookRatio(b: WarBuilding, hp = b.hp): number {
        const ratio = b.maxHp > 0 ? hp / b.maxHp : 1;
        if (b.bld || b.key === 'STONE_GATE') return ratio;
        if (b.section) return 1 - (1 - ratio) * (1 - this.wallBreachRatio(b));
        return b.sprite.obstructionDisabled ? this.wallBreachRatio(b) : ratio;
    }

    /** 见 scene13/Scene13CityFight.ts */
    collapseOneWall(b: WarBuilding, quiet?: boolean): void { collapseOneWall.call(this, b, quiet); }

    /** 见 scene13/Scene13CityFight.ts */
    private collapsibleSprites(): DecorSprite[] { return collapsibleSprites.call(this); }

    /** 见 scene13/Scene13CityFight.ts */
    ensureDestrAssetsFor(name: string): void { ensureDestrAssetsFor.call(this, name); }

    /** 见 scene13/Scene13CityFight.ts */
    collapseToRubble(sprite: DecorSprite, name: string, customRubble?: string): void { collapseToRubble.call(this, sprite, name, customRubble); }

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
        for (const fk of ['FX_FIRE_SMALL', 'FX_FIRE_MEDIUM', 'FX_FIRE_LARGE']) {
            this.ensureFx(fk);
        }
    }

    /** 见 scene13/Scene13CityFight.ts */
    private pickCenterBuilding(): WarBuilding | null { return pickCenterBuilding.call(this); }

    /** 见 scene13/Scene13CityFight.ts */
    trackCityBuilding(sp: DecorSprite, kind?: string, customName?: string, f?: 0 | 1): void { trackCityBuilding.call(this, sp, kind, customName, f); }

    /** 见 scene13/Scene13CityFight.ts */
    private stepArrowTowers(dt: number): void { stepArrowTowers.call(this, dt); }

    /** 见 scene13/Scene13CityFight.ts */
    fireDefBuildingVolley(baseX: number, baseY: number, lift: number, range: number, atk: number, shooters: number, name: string, shooterF?: 0 | 1): boolean { return fireDefBuildingVolley.call(this, baseX, baseY, lift, range, atk, shooters, name, shooterF); }

    /**
     * 范围伤（象兵）。
     * 伤害按 DE 公式逐个受害者算：dmgVs(攻+加成−防) / reload，再乘八环 sideBonus 与围殴。
     */
    /**
     * 【战场白热化】当前全场伤害倍率（见 ATTRITION_START_SEC）。
     * 只按本场已打的真实秒数算，攻守同一个值 —— 双方一起变快，相对强弱不变。
     */
    /** 【混】乱阵受伤倍率：混乱中的兵（不含行军入场中、玩家本人、攻城器械）受一切伤害加重，其余 ×1 */
    panicTakenMul(m: WarMan): number {
        if (!this.unitHasPanic(m)) return 1;
        if ((this.skillPanicTimer?.[m.f] ?? 0) <= 0 && m.casterPanic) return CASTER_PANIC_TAKEN;
        return this.tournament ? TOURNAMENT_SIX.panicTaken : SKILL_PANIC_TAKEN;
    }

    /**
     * 【混】让 ef 方全军乱起来：名将对普将 15 秒掉 1.5 倍血，反过来 5 秒掉一半。
     * 晋级赛普将对名将也乱满 10 秒，只把掉血减半（败、并、敌三计同样有保底）。
     */
    startPanic(ef: 0 | 1, bleedFrac: number, mult: number): void {
        const sec = SKILL_PANIC_SEC * (this.tournament ? Math.max(1, mult) : mult);
        this.skillPanicTimer[ef] = sec;
        this.skillPanicBleedRate[ef] = bleedFrac * mult / sec;
    }

    attritionMul(): number {
        const over = this.battleSec - ATTRITION_START_SEC;
        if (over <= 0) return 1;
        return Math.min(ATTRITION_CAP, 1 + over / ATTRITION_RAMP_SEC);
    }

    /**
     * 🔴 [2026-12-22] 晋级赛远程范围伤落在弹着点：半径照 DE（DE_BLAST_TILES）。
     * 原来与战象踩踏共用「以自己为圆心、半径＝射程」，一辆投石车砸着城门，四周七格内的敌兵（隔墙的也算）全在掉血。
     */
    private splashFrom(m: WarMan, foe: WarMan | WarBuilding, reach: number, shooter: WarType, dt: number, mult: number): void {
        if (this.tournament && isRangedWeapon(shooter)) this.splash(m, (DE_BLAST_TILES[m.key] ?? 0.5) * DE_TILE_PX, shooter, dt, mult, foe);
        else this.splash(m, reach, shooter, dt, mult);
    }

    private splash(m: WarMan, radius: number, shooter: WarType, dt: number, mult = 1, at: { x: number; y: number } = m): void {
        const span = Math.max(1, Math.ceil(radius / CELL_M));
        const cx = (at.x / CELL_M) | 0, cy = (at.y / CELL_M) | 0;
        const frenzyMul = this.frenzyDmgMul(m) * this.frenzyAtkSpdMul(m);   // 与主伤害同口径：伤害 × 攻速（连续伤害模型里攻速也折进 DPS）
        for (let gx = cx - span; gx <= cx + span; gx++) {
            for (let gy = cy - span; gy <= cy + span; gy++) {
                const a = this.gm.get(HKEY(gx, gy));
                if (!a) continue;
                for (const o of a) {
                    if (o.f === m.f || o.hp <= 0) continue;
                    if ((o.x - at.x) ** 2 + (o.y - at.y) ** 2 > radius * radius) continue;
                    // 范围伤不挖「盲区空洞」：贴脸的敌人照样吃溅射（最小射程只管分配新目标，见 canKeepTarget 头注）。
                    // 范围伤：近战（战象踩踏）计入围攻并吃围殴加成；远程（投石车等）都不吃（见 isRangedWeapon）
                    const dps = dmgVs(shooter, this.statsFor(o.key, o.f, o.hero === true)) * mult * frenzyMul / shooter.reload;
                    const takenSkillMul = this.shieldTakenMul(o) * this.panicTakenMul(o);
                    if (!isRangedWeapon(shooter)) o.atkNext++;
                    if (dps > 0) {
                        o.hurtBy = m;
                        o.hurtAt = this.battleSec;
                        if (!isRangedWeapon(shooter)) { o.cutBy = m; o.cutAt = this.battleSec; }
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
            // 同一门墙段受一次爆破只扣一次：优先按直接命中的部件算甲，否则取离爆心最近的部件。
            const hits = new Map<WarBuilding, { part: WarBuilding; d2: number }>();
            for (const b of [...this.wallGates, ...this.campWalls, ...this.defBuildings]) {
                if (b.hp <= 0 || b.sprite.destroyed || b.sprite.obstructionDisabled) continue;
                if (this.tournament && b.f === m.f) continue;
                // 门塔也能触发近战引爆，判定命中时同样计入整个门洞。
                const d2 = b.section ? this.bldDist2(m.x, m.y, b) : (b.x - m.x) ** 2 + (b.y - m.y) ** 2;
                if (d2 > radius * radius) continue;
                const owner = b.section?.gate ?? b;
                const old = hits.get(owner);
                if (!old || b === m.foe || (old.part !== m.foe && d2 < old.d2)) hits.set(owner, { part: b, d2 });
            }
            for (const { part } of hits.values()) {
                const bdps = dmgVs(shooter, buildingDefense(part)) * mult * frenzyMul * SUICIDE_BLD_MULT / shooter.reload;
                part.atkNext++;
                hitBuilding.call(this, part, bdps * this.sideBonus[m.f] * dt);
            }
        }
    }

    /**
     * 列阵推进：整体平移 + 前锋线接触解除（见 MARCH_REL）。
     * 待命阶段不推进（那时全军静止渐显）；解除后本方法整场空转。
     */
    private marchTick(dt: number, deploying: boolean): void {
        if (deploying) return;
        if (!this.marching) { this.tickWaveMarch(dt); return; }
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
            // 攻城战守方在城外列阵（defOutsideBase）时，spawnBases[1] 仍在城心，按基座算的剩余距离比真实两军前锋间距大数百像素；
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
                    // 斜着冲城门时，旁边的城角先到眼前，不算迎面的墙
                    if (Math.abs((b.x - this.spawnBases[0].x) * u0.y - (b.y - this.spawnBases[0].y) * u0.x) > SIEGE_FRONT_HALF) continue;
                    const p = (b.x - this.spawnBases[0].x) * u0.x + (b.y - this.spawnBases[0].y) * u0.y;
                    if (p < minP1) minP1 = p;
                }
            }
            const liveGap = (maxP0 > -Infinity && minP1 < Infinity) ? (minP1 - maxP0) : Infinity;
            const near = marchedDist >= 180 && (baseDist - (front0 + this.adv[0] + front1 + this.adv[1]) < MARCH_REL || liveGap < MARCH_REL);
            if (this.marchLingerDone(2, near)) {
                this.breakMarch();
            }
        }
    }

    /**
     * 晋级赛第二批起的列阵推进：与首批同一套（迁就本方最慢的兵整体平移；有兵看见敌兵即散开，见 stepMan 列阵段），
     * 只是各方各算各的。保底散开：推进满 180px 后，本方前锋离前方最近的敌兵或敌方立着的墙门不到 MARCH_REL（再多走 MARCH_LINGER_SEC）。
     */
    private tickWaveMarch(dt: number): void {
        for (const f of [0, 1] as const) {
            if (!this.waveMarch[f]) continue;
            const u = this.advanceVec[f];
            let spd = Infinity, front = -Infinity;
            for (const m of this.men) {
                if (m.f !== f || m.hp <= 0 || !m.march || m.co) continue;
                const sp = this.statsFor(m.key, m.f, m.hero === true).spd;
                if (sp < spd) spd = sp;
                const p = m.x * u.x + m.y * u.y;
                if (p > front) front = p;
            }
            if (spd === Infinity) { this.waveMarch[f] = false; continue; }
            this.adv[f] += spd * dt;
            let gap = Infinity;
            if (this.adv[f] >= 180) {
                const ahead = (x: number, y: number): void => {
                    const g = x * u.x + y * u.y - front;
                    if (g > -60 && g < gap) gap = g;
                };
                for (const o of this.men) if (o.f !== f && o.hp > 0 && !o.siegeW && !o.unseen) ahead(o.x, o.y);
                for (const b of this.wallGates) if (b.f !== f && this.wallStanding(b)) ahead(b.x, b.y);
            }
            if (this.marchLingerDone(f, gap < MARCH_REL)) this.disperseWaveMarch(f);
        }
    }
    /**
     * 🔴 [2026-12-22 主人「列阵行军中，如果没有看到敌人的话，可以多走一会儿」「我说的是多走一会」]
     * 保底散开（两军前锋接近）条件成立后，再保持列阵多走 MARCH_LINGER_SEC 秒才散开；这期间有兵看见敌兵照旧立即散开。
     * k：0/1＝晋级赛该方第二批起的列阵，2＝开局首批列阵。
     */
    private static readonly MARCH_LINGER_SEC = 2;
    private marchNearSince = [-1, -1, -1];
    private marchLingerDone(k: number, near: boolean): boolean {
        if (!near) return false;
        if (this.marchNearSince[k] < 0) this.marchNearSince[k] = this.battleSec;
        if (this.battleSec - this.marchNearSince[k] < Scene13WarLayer.MARCH_LINGER_SEC) return false;
        this.marchNearSince[k] = -1;
        return true;
    }
    /** 晋级赛：放开第 f 方正在列阵的这一批（只放本方，对面照旧） */
    private disperseWaveMarch(f: number): void {
        this.waveMarch[f] = false;
        this.marchNearSince[f] = -1;
        this.breakRanks(this.men.filter(u => u.f === f && u.march && !u.co));
    }
    /** 首批列阵（连同城外列阵待敌的守军）解除 */
    private breakMarch(): void {
        const ranks = this.men.filter(u => !u.co && (u.march || (u.lane >= 0 && this.holdLanes.has(u.lane))));
        this.marching = false;
        this.holdLanes.clear();
        this.breakRanks(ranks);
    }
    /** 骑兵、远程当场散开寻敌；近战步兵继续列阵压上，接战才散（见 Scene13CloseOrder） */
    private breakRanks(men: WarMan[]): void {
        for (const u of men) {
            u.march = false;
            u.port = null;
            u.noFoeSec = LANE_REGROUP_SEC;
            u.stuckT = 0;
            u.netT = 0;
        }
        holdFoot(this, men);
    }
    /** 还列着阵的步兵队（见 Scene13CloseOrder） */
    closeOrders: CloseOrder[] = [];
    closeAt = 0;

    /** 🔴 [2026-10-12 主人令] 流场寻敌：重算本场的进城 / 出城流场（每秒一次，障碍没变就用上次的） */
    private buildFlowField(): void {
        this.flowBuiltAt = this.battleSec;
        if (this.battleType !== 'siege' || !this.siegeWithWalls || !this.canvas) { this.flow.toCenter = null; this.flow.toGate = null; return; }
        this.buildDefFlowField();
        if (this.centerBld === undefined) this.centerBld = this.pickCenterBuilding();
        const goal = this.centerBld;
        if (!goal) { this.flow.toCenter = null; return; }
        this.ensureGateInfo();
        this.flow.rebuildToCenter(this, goal, (field) => {
            if (!this.ringOpen()) return false;   // 墙一处未破：门前集结照旧
            let any = false;
            for (const m of this.men) {
                if (m.f !== 0 || m.hp <= 0 || m.siegeW || WALL_PASS_TYPES.has(m.key)) continue;
                any = true;
                if (Number.isFinite(stepsAt(this, field, m.x, m.y))) return false;
            }
            return any;
        });
    }

    /** 守方出城流场：每座城门外一个终点，与 gateExit 同一算法——沿城门通道法线朝外（外圈门 110px，内圈门 54px 落入双墙夹道） */
    private buildDefFlowField(): void {
        this.ensureGateInfo();
        const r = this.ringBox;
        if (!r || !this.canvas) { this.flow.toGate = null; return; }
        const am = (r.a0 + r.a1) / 2, bm = (r.b0 + r.b1) / 2;
        const ccx = this.worldCX + (am - bm) * (TAC_TILE_W / 2), ccy = this.worldCY + (am + bm) * (TAC_TILE_H / 2);
        this.flow.rebuildGates(this, r, this.wallGates.filter((g) => g.key === 'STONE_GATE'), (g) => {
            const [ga, gb] = this.tileAB(g.x, g.y);
            const isOuterGate = Math.min(Math.abs(ga - r.a0), Math.abs(ga - r.a1), Math.abs(gb - r.b0), Math.abs(gb - r.b1)) < 1;
            const outDist = isOuterGate ? 110 : 54;
            const vn = this.gateOutwardNormal(g, ccx, ccy);
            return { x: g.x + vn.x * outDist, y: g.y + vn.y * outDist };
        });
    }

    /** 某世界坐标到中心建筑的步数；没有流场/封死/不通 = Infinity（支持 escape 在贴墙膨胀带内取紧邻可走格距离） */
    private flowDistAt(x: number, y: number, escape = 0): number {
        return this.flow.toCenter ? distAt(this, this.flow.toCenter, x, y, escape) : Infinity;
    }

    /** 寻敌结果过一道流场：攻方在城外、目的地更靠近中心时，改走流场路径（绕缺口进城） */
    private flowRedirect(m: WarMan, aim: { x: number; y: number } | null): { x: number; y: number } | null {
        if (!this.flow.toCenter || m.f !== 0 || this.heroOrderPending(m) || WALL_PASS_TYPES.has(m.key)) return aim;
        // 统一使用 escape=4 获取当前流场步数：消除「贴墙格 du=∞ 走 waypoint」与「被推开 1px 后 du<∞ 却因 dt2=∞ 走 aim」之间的逐帧跳变
        const du = this.flowDistAt(m.x, m.y, 4);
        if (!Number.isFinite(du) || du <= 6 * FLOW_SUB) return aim;
        const target = aim ?? (this.centerBld ? { x: this.centerBld.x, y: this.centerBld.y } : null);
        if (!target) return aim;
        this.ensureGateInfo();
        const lt = m.lane >= 0 ? this.laneTargets.get(squadOf(m)) : undefined;
        const gateFocus = !!lt?.targetBld && lt.targetBld.key === 'STONE_GATE' && this.wallStanding(lt.targetBld);
        if (gateFocus || !this.insideRing(target.x, target.y)) return aim;
        const dt2 = this.flowDistAt(target.x, target.y, 4);
        if (!Number.isFinite(dt2) || dt2 > du) return aim;   // 目的地在更外面 / 本身在墙上（如城门）：照旧直走
        return waypoint(this, this.flow.toCenter, m.x, m.y, 6 * FLOW_SUB, 6 * FLOW_SUB, 4) ?? aim;
    }

    private aimAt(m: WarMan): { x: number; y: number } | null {
        // 🔴 [2026-10-14 主人令「两条都做」→「按每队算」] 残兵主动找敌：本队剩不到 REMNANT_FRAC ⇒ 全图找离自己最近的敌人（不限视野），
        //    照常过流场（攻方绕缺口进城）与出城路线（守方走城门；险要的「守墙」此时不再生效，见 gateExit）。
        if (m.lane >= 0 && this.remnantLanes.has(m.lane)) {
            const siegeDef = this.battleType === 'siege' && m.f === 1;
            const siegeAtkOutClosed = this.battleType === 'siege' && this.siegeWithWalls && m.f === 0 && !isNinja(m.key)
                && (this.ensureGateInfo(), !this.ringOpen() && !this.insideRing(m.x, m.y));
            const cityCen = this.deCity ? this.deCityCenter : this.spawnBases[1];
            let t: WarMan | null = null, td = Infinity;
            for (const o of this.men) {
                if (o.f === m.f || o.hp <= 0 || o.siegeW || o.unseen) continue;
                if (siegeDef && (o.hero || this.isInsideAttackerCamp(o.x, o.y))) continue;
                if (siegeAtkOutClosed && this.insideRing(o.x, o.y)) continue;
                if (this.tournament && this.statsFor(m.key, m.f, m.hero === true).rng > 65 && this.wallSeparates(m, o)) continue;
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
    tileAB(x: number, y: number): [number, number] {
        const dx = x - this.worldCX, dy = y - this.worldCY;
        return [dx / TAC_TILE_W + dy / TAC_TILE_H, dy / TAC_TILE_H - dx / TAC_TILE_W];
    }

    /**
     * 🔴 [2026-11-04 主人报「守军刷新出来的时候，会刷到墙里」] 城内出兵口在九栋建筑上（四角箭塔贴着城墙），
     *    一队 50 人从口往后排方阵 ⇒ 后几排压到城墙上、甚至排到墙外。城内守军出生点统一过这一道：
     *    ① 夹回城墙圈内侧（离墙线留出墙件半厚 + 身位）；② 推出城内建筑的占地框。整批在城外、城心列阵的不走这里。
     */
    settleCitySpawn(x: number, y: number, key: string): [number, number] {
        if (this.battleType !== 'siege' || !this.siegeWithWalls) return [x, y];
        this.ensureGateInfo();
        const r = this.ringBox;
        if (!r) return [x, y];
        const rad = this.radiusOf(key) / 40;
        let [a, b] = this.tileAB(x, y);
        const M = 1 + rad;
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
    ensureGateInfo(): void {
        if (this.gateSpriteSet && this.ringBox !== undefined && (!this.wallGates.length || this.wallBySprite.has(this.wallGates[this.wallGates.length - 1].sprite))) return;
        bindWallSections.call(this);
        this.gateSpriteSet = new Set();
        this.wallBySprite = new Map();
        // 营寨栅栏：自家人走营门、卡满 2 秒可穿，敌人被挡住就砍
        for (const g of this.campWalls) { this.wallBySprite.set(g.sprite, g); if (g.extraSprites) for (const sp of g.extraSprites) this.wallBySprite.set(sp, g); }
        this.campRings = ([0, 1] as const).flatMap(f => {
            const at = this.campWalls.filter(b => b.f === f).map(b => this.tileAB(b.x, b.y));
            if (!at.length) return [];
            const as = at.map(p => p[0]), bs = at.map(p => p[1]);
            return [{ f, a0: Math.min(...as), a1: Math.max(...as), b0: Math.min(...bs), b1: Math.max(...bs) }];
        });
        for (const g of this.wallGates) { this.wallBySprite.set(g.sprite, g); if (g.extraSprites) for (const sp of g.extraSprites) this.wallBySprite.set(sp, g); }
        let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
        for (const g of this.wallGates) {
            const [a, b] = this.tileAB(g.x, g.y);
            a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b);
            if (g.key !== 'STONE_GATE') continue;
            this.gateSpriteSet.add(g.sprite);
            if (g.extraSprites) for (const sp of g.extraSprites) this.gateSpriteSet.add(sp);
        }
        // 晋级赛左右两座要塞：单城外框会把两座堡连成一个大框，跨线防穿墙会误判 ⇒ 不用（隔墙改按 tournamentWallBetween）
        this.ringBox = this.wallGates.length && !this.tournament ? { a0, a1, b0, b1 } : null;
    }

    /** 🔴 [2026-10-14] 险要守军据墙而守：守方士兵站在城墙圈里 ⇒ 受伤 × PASS_INSIDE_DAMAGE_TAKEN；其余一律 1 */
    private passWallTaken(o: WarMan): number {
        if (o.f !== 1 || this.defenderCityType !== 'pass' || this.battleType !== 'siege' || !this.siegeWithWalls) return 1;
        this.ensureGateInfo();
        return this.insideRing(o.x, o.y) ? PASS_INSIDE_DAMAGE_TAKEN : 1;
    }

    /** 从 (x, y) 顺着 F 走多远，才走出城墙外沿再加 pad（px）；这条线碰不到城 = -Infinity */
    private wallClear(x: number, y: number, F: { x: number; y: number }, pad: number): number {
        const [a, b] = this.tileAB(x, y), [r0, r1, s0, s1] = this.outerWall();
        const da = F.x / TAC_TILE_W + F.y / TAC_TILE_H, db = F.y / TAC_TILE_H - F.x / TAC_TILE_W;
        // 0.95＝墙件碰撞框半边；一格在垂直于墙的方向上有多少 px
        const m = 0.95 + pad * Math.hypot(TAC_TILE_W, TAC_TILE_H) / (TAC_TILE_W * TAC_TILE_H);
        let enter = -Infinity, exit = Infinity;
        for (const [p, d, lo, hi] of [[a, da, r0 - m, r1 + m], [b, db, s0 - m, s1 + m]]) {
            if (Math.abs(d) < 1e-9) { if (p <= lo || p >= hi) return -Infinity; continue; }
            const t = [(lo - p) / d, (hi - p) / d];
            enter = Math.max(enter, Math.min(...t)); exit = Math.min(exit, Math.max(...t));
        }
        return enter < exit ? exit : -Infinity;
    }

    /** 最外圈城墙的范围（地块坐标 a0、a1、b0、b1）；墙件还没建好时按城圈半径算 */
    private outerWall(): [number, number, number, number] {
        if (!this.wallGates.length) {
            const [a, b] = this.tileAB(this.deCityCenter.x, this.deCityCenter.y), h = Math.max(0, (this.deCity?.width ?? 0) - 400) / (2 * TAC_TILE_W);
            const ha = this.deCity?.halfA ?? h, hb = this.deCity?.halfB ?? h;
            return [a - ha, a + ha, b - hb, b + hb];
        }
        const r: [number, number, number, number] = [Infinity, -Infinity, Infinity, -Infinity];
        for (const g of this.wallGates) {
            const [a, b] = this.tileAB(g.x, g.y);
            r[0] = Math.min(r[0], a); r[1] = Math.max(r[1], a); r[2] = Math.min(r[2], b); r[3] = Math.max(r[3], b);
        }
        return r;
    }

    /**
     * 守方城外阵的基点与朝向：在第 post 座城门前，朝着从这座门攻来的敌军，两军面对面。
     * 整块阵沿这个朝向往外推，推到离墙最近的一人也有 defGap（有护城河的站到桥头对岸，不泡在河里）。
     * 🔴 [2026-12-28 主人「阵型可以摆正点吗，攻守双方，正冲着」]
     */
    defOutsideBase(post = this.defPost, face = this.defFaces[post]): { x: number; y: number; fwd: { x: number; y: number }; side: { x: number; y: number } } {
        const { fwd, out, slide = 0 } = face;
        // 横排方向：与攻方同右手系（fwd 顺转 90°），换门也不颠倒队序
        const side = { x: -fwd.y, y: fwd.x };
        // 这面墙正中是城门
        const [a0, a1, b0, b1] = this.outerWall();
        const alongA = out.x * out.y > 0, a = alongA ? (out.y > 0 ? a1 : a0) : (a0 + a1) / 2 + slide, b = alongA ? (b0 + b1) / 2 + slide : (out.y > 0 ? b1 : b0);
        const G = { x: this.worldCX + (a - b) * TAC_TILE_W / 2, y: this.worldCY + (a + b) * TAC_TILE_H / 2 };
        // 每队最后一排逐点量：口在基点前 outFwd，兵在口后排开 (排数−1)×行距
        const gap = this.defGap();
        let proj = -Infinity;
        for (const s of this.spawns) {
            if (s.f !== 1 || s.outFwd === undefined) continue;
            // 同 spawnTick，一头战象等多人口单位只占一个阵位，按可出的实际兵模数算纵深。
            const files = this.filesOfSide(s.key, 1), ranks = Math.max(1, Math.ceil(Math.floor(this.sideCap / SIDE_LANES / s.pop) / files));
            const back = s.outFwd - (ranks - 1) * marchDepthSpacingOf(s.key), pad = gap + this.radiusOf(s.key), sp = marchSpacingOf(s.key);
            for (let i = 0; i < files; i++) {
                const l = s.outSide! + (i - (files - 1) / 2) * sp;
                proj = Math.max(proj, this.wallClear(G.x + fwd.x * back + side.x * l, G.y + fwd.y * back + side.y * l, fwd, pad));
            }
        }
        if (!Number.isFinite(proj)) proj = this.rowDepth + 180 + gap;
        return { x: G.x + fwd.x * proj, y: G.y + fwd.y * proj, fwd, side };
    }

    /** 城外列阵的守军按实际站位整体前后挪，让离墙最近的一人正好 defGap */
    private standOffWall(men: readonly WarMan[]): void {
        const F = this.defOutsideBase().fwd, gap = this.defGap();
        let d = -Infinity;
        for (const m of men) d = Math.max(d, this.wallClear(m.x, m.y, F, gap + this.radiusOf(m.key)));
        if (!Number.isFinite(d) || Math.abs(d) <= 0.5) return;
        const posts = new Set<NonNullable<WarMan['post']>>();
        for (const m of men) {
            if (m.post) posts.add(m.post);
            m.x += F.x * d; m.y += F.y * d; m.tx += F.x * d; m.ty += F.y * d;
            m.prevX = m.x; m.prevY = m.y; m.anchorX = m.x; m.anchorY = m.y; m.y0 = m.y;
        }
        for (const p of posts) { p.x += F.x * d; p.y += F.y * d; }
    }

    /** 城外列阵最后一排离城墙外表面多远（px）：贴墙留条缝；有护城河的留到河外岸 */
    private defGap(): number {
        const w = moatCells.call(this), cell = TAC_TILE_W * TAC_TILE_H / Math.hypot(TAC_TILE_W, TAC_TILE_H);
        return DEF_WALL_GAP + (w ? (w + MOAT_BANKS - 0.95) * cell : 0);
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
        const gField = this.flow.toGate?.get(g) ?? null;
        const exitField = this.flow.toExit;
        if (this.ringOpen() && exitField) {
            const STEP_PX = 53.67 / FLOW_SUB;   // 一个小格约等于的屏幕距离（一地块 ≈ 53.67px）
            const exitSteps = stepsAt(this, exitField, m.x, m.y);
            const exitPt = Number.isFinite(exitSteps) ? endpoint(this, exitField, m.x, m.y) : null;
            if (exitPt) {
                const gOut = { x: g.x + gn.x * 110, y: g.y + gn.y * 110 };
                const gSteps = gField ? stepsAt(this, gField, m.x, m.y) : Infinity;
                const gateTotal = (Number.isFinite(gSteps) ? gSteps * STEP_PX : Math.hypot(g.x - m.x, g.y - m.y)) + Math.hypot(aim.x - gOut.x, aim.y - gOut.y);
                const gapTotal = exitSteps * STEP_PX + Math.hypot(aim.x - exitPt.x, aim.y - exitPt.y);
                const useGap = m.exitViaGap ? gapTotal <= gateTotal : gapTotal < gateTotal * 0.85;
                m.exitViaGap = useGap;
                if (useGap) return waypoint(this, exitField, m.x, m.y, -1, 4 * FLOW_SUB, FLOW_SUB) ?? exitPt;
            }
        } else {
            m.exitViaGap = false;
        }
        const wp = gField ? waypoint(this, gField, m.x, m.y, -1, 4 * FLOW_SUB, FLOW_SUB) : null;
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
            const prevD2 = (prev.x - m.x) ** 2 + (prev.y - m.y) ** 2;
            const nearD2 = (near.x - m.x) ** 2 + (near.y - m.y) ** 2;
            if (!(intr(near) && !intr(prev)) && !(nearD2 * 2.5 < prevD2 && prevD2 > 180 * 180)) {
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
        if (m.siegeW && (this.battleType === 'siege' || !!this.tournament)) {
            let g: WarBuilding | null = null, gd = Infinity;
            for (const b of this.siegeFirstTier(m)) {
                const d = Math.hypot(b.x - m.x, b.y - m.y);
                if (d < gd) { gd = d; g = b; }
            }
            // 投石、火炮贴着门或建筑、在射击盲区里打不出伤害 ⇒ 背着它退到盲区外
            const minR = MIN_RANGE_TYPES[m.key] ?? 0;
            if (g && minR > 0) {
                const d = Math.sqrt(this.bldDist2(m.x, m.y, g)), k = (minR + 30 - d) / (gd || 1);
                if (d < minR + SIEGE_BLIND_PAD) return { x: m.x + (m.x - g.x) * k, y: m.y + (m.y - g.y) * k };
            }
            if (g) return { x: g.x + m.jx, y: g.y + m.jy };
        }

        // ②¼ 🔴 [2026-12-22 主人「近战兵也要优先回城打进城的敌兵」] 晋级赛：本方要塞栅栏里有敌兵 ⇒ 近战、远程都先回城打他们
        //    （视野内正打着的照旧先打，见 ①；第五批警戒兵照旧守岗）
        const intruder = this.tournamentIntruderFor(m);
        if (intruder) return { x: intruder.x + ringX, y: intruder.y + ringY };

        // ②½ 🔴 [2026-10-21 主人令「地图中优先打人」] 攻方普通远程兵：全图还有打得到的敌兵 ⇒ 直奔最近那个，不去城门/建筑
        const mapFoe = cap.hasR ? cap.r : this.rangedMapFoe(m);
        if (mapFoe) return { x: mapFoe.x + ringX, y: mapFoe.y + ringY };
        // 晋级赛远程兵：敌兵全在墙后 ⇒ 去最近的城门，进了射程就站定射门（见 search）
        if (this.tournament && !m.siegeW && !m.guardPost && !WALL_PASS_TYPES.has(m.key)
            && this.statsFor(m.key, m.f, m.hero === true).rng > 65 && !this.tournamentHasOpenFoe(m)) {
            const g = this.tournamentGateFor(m);
            if (g) return { x: g.x + ringX, y: g.y + ringY };
        }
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
        const lt = (m.lane >= 0 && !m.siegeW) ? this.laneTargets.get(squadOf(m)) : undefined;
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
                if (this.siegeWithWalls && !(this.flow.toCenter && (Number.isFinite(this.flowDistAt(m.x, m.y))
                    || waypoint(this, this.flow.toCenter, m.x, m.y, 6 * FLOW_SUB, 6 * FLOW_SUB, 4)))) {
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
                const onBld = lt?.targetBld && this.wallStanding(lt.targetBld) ? lt.targetBld : null;
                // 中心建筑已塌、手上又没有目标：满城搜余下的守军，别围着废墟站着
                if (!onBld && this.centerBld && this.centerBld.hp <= 0) {
                    const foe = this.search(m, 13000, MIN_RANGE_TYPES[m.key] ?? 0, false);
                    if (foe) return { x: foe.x + m.jx, y: foe.y + m.jy };
                }
                const targetGoal = onBld ?? c;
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
                if (o.f === m.f || o.hp <= 0 || o.hero || o.unseen || this.isInsideAttackerCamp(o.x, o.y)) continue;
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
    fieldBound(x: number, y: number): [number, number] {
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
        if (m.lane < 0 || this.remnantLanes.has(m.lane) || flankFree(this, m)) return null;
        // 🔴 [2026-10-12 主人报「守方寻敌不知道走城门还是直接找敌人」] 城墙还挡路时守方不归队：各自走城门出城，免得跟着卡在城里的领队打转
        if (m.f === 1 && this.battleType === 'siege' && this.siegeWithWalls) return null;
        // lane 就是 spawns 的下标（建口时 lane = this.spawns.length，见 start），这里仍核一次防漂
        const sp = this.spawns[m.lane];
        if (!sp || sp.lane !== m.lane) return null;
        const leader = leaders.get(squadOf(m));
        if (!leader || leader === m) return null;
        if ((m.noFoeSec ?? 0) < LANE_REGROUP_SEC) return null;   // 🔴 [2026-10-27] 玩家与士兵同一口径（原玩家免等）
        if (this.heroOrderPending(m)) return null;
        const uFwd = this.fwdOf(m);
        // 🔴 [2026-11-07 主人报「战术模式中，探马者不和其他军团站一起」] **玩家本人例外**：
        //    真被甩在阵外（本军活兵都不在 300px 内，见 keepHeroWithTroops）时，下面两道闸都不拦他 ——
        //    ① 领队目标在身后就返回 null；② 槽位在身后一律 noBackStep、超距一律不回去。
        //    这两条是给**士兵**立的（2026-10-27「不要往回找队」，防的是锚点落后把整队拖回头），
        //    玩家不是整队的一份位移源，他归队的唯一目的就是「和本军站一起」——主人这一条令在先，
        //    所以要往回走就得让他走，否则他永远站在阵外那块空地上。
        const stranded = m.hero === true && (m === this.heroMan ? this.heroStranded : this.keeperStranded);
        // 领队自身的目标或本队队级目标明显偏离当前前进轴（夹角 >63°）时，不套用旧朝向阵型槽位，让队员直接转向追击
        const lt = !this.marching && !m.siegeW ? this.laneTargets.get(squadOf(m)) : undefined;
        // 攻方目标隔着城墙（人在城外、目标在城里，或反过来）：各走各的门和缺口，不跟领队——两人路不同，一归队就被叫回头
        if (lt && m.f === 0 && this.battleType === 'siege' && this.siegeWithWalls && this.insideRing(lt.x, lt.y) !== this.insideRing(m.x, m.y)) return null;
        const offAxis = (dx: number, dy: number): boolean => {
            const d = Math.hypot(dx, dy);
            return d > 60 && dx * uFwd.x + dy * uFwd.y < 0.45 * d;
        };
        if (!stranded && (offAxis(leader.tx - leader.x, leader.ty - leader.y)
            || offAxis(leader.tx - m.x, leader.ty - m.y)
            || (lt && (offAxis(lt.x - leader.x, lt.y - leader.y) || offAxis(lt.x - m.x, lt.y - m.y))))) return null;
        const uSide = this.sideOf(m);
        const dDep = m.dep - leader.dep;
        const dSide = m.slotY - leader.slotY;
        const sx = leader.x - uFwd.x * dDep + uSide.x * dSide;
        const sy = leader.y - uFwd.y * dDep + uSide.y * dSide;
        // 🔴 [2026-10-25 主人令「只优化归队」] 归队只做**近距离对齐**，不许把人往后拖：
        //   ① 🔴 [2026-10-27] 槽位在身后的分量一律去掉（noBackStep），只横移或往前，一步不退。
        //      绝不掉头往回走 —— 10-25 实测本局最远倒走 2474px，
        //      就是「锚点（本队出生槽位最靠中心的活兵）落在后面 ⇒ 全队槽位都在后面 ⇒ 整队往回走」。
        //   ② 槽位离自己超过上限（有队级目标时 320px，否则 LANE_REGROUP_MAX_DIST）⇒ 不回去，直接追目标或交前方索敌。
        //   ⚠️ 2026-10-03 那套「跟活动锚点必须连续跟随、不能用 8px 死区」的防颤抖算法一个字不动
        //      （返回的仍是同一套槽位坐标，只是方向/距离加了闸，见 LANE_TRACK_EPS 头注）。
        if (stranded) return this.fieldBound(sx, sy);   // 玩家落单：槽位在哪就往哪走（含往回）
        const maxRegroupDist = lt ? 320 : LANE_REGROUP_MAX_DIST;
        if ((sx - m.x) ** 2 + (sy - m.y) ** 2 > maxRegroupDist ** 2) return null;
        let [fx, fy] = this.noBackStep(m, sx, sy);
        if (lt) {
            const gx0 = lt.x - leader.x, gy0 = lt.y - leader.y, gl = Math.hypot(gx0, gy0);
            if (gl > 60) {
                const gx = gx0 / gl, gy = gy0 / gl;
                const alongGoal = (fx - m.x) * gx + (fy - m.y) * gy;
                if (alongGoal < 0) { fx -= gx * alongGoal; fy -= gy * alongGoal; }
            }
        }
        return this.fieldBound(fx, fy);
    }

    /**
     * 🔴 [2026-10-27 主人令「其他士兵也……不要往回找队」] 归队/跟队的目标点去掉往后（逆 advanceVec）的分量：
     *    只许横移或往前，一步都不往回走。取代 10-25 的「身后超过 LANE_REGROUP_MAX_BACK 才就地等」（150px 内照样后退）。
     *    用投影而不是「在后面就站住」：目标点连续变化，不会在前后边界上走走停停（防颤抖链，见 LANE_TRACK_EPS 头注）。
     */
    private noBackStep(m: WarMan, tx: number, ty: number): [number, number] {
        const u = this.fwdOf(m);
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
     *     城外列阵的守军（outside1）还有人在城外 ⇒ 这批守军与城外的攻方兵照野战拴绳；
     *     城外守军打光（或退进城）⇒ 第二段攻城，全体解除，照旧走城门 / 绕缺口 / 打墙（原样不动）。
     *     城外守军的横向轴用他们自己那座门前的阵（见 defOutsideBase），不用 sideVec。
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
        for (const s of this.troopPools) {
            const poolPop = Math.max(0, s.pool) * s.pop;
            laneAlive.set(s.lane, (laneAlive.get(s.lane) ?? 0) + poolPop);
            sideTotalAlive[s.f] += poolPop;
        }
        for (const m of this.men) {
            if (m.hp <= 0) continue;
            if (!m.siegeW) {
                sideTotalAlive[m.f] += m.pop;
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

    /** 本帧城外还有守军活着（step 开头算一次，见 refreshOutsideWave1） */
    outsideWave1Alive = false;
    private refreshOutsideWave1(): void {
        this.outsideWave1Alive = false;
        if (!(this.battleType === 'siege' && this.siegeWithWalls)) return;
        this.ensureGateInfo();
        for (const m of this.men) {
            // 🔴 [2026-10-22 查六计时修] 只算**守方**（f===1）的城外守军：被【并】策反后 f 变 0 的兵
            //    仍带 outside1，旧判据不看阵营 ⇒ 会让 outsideWave1Alive 恒真，攻城第二段解不开拴绳。
            if (m.f === 1 && m.hp > 0 && m.outside1 && !this.insideRing(m.x, m.y)) { this.outsideWave1Alive = true; return; }
        }
    }
    /** 本兵拴绳的横向轴；不拴返回 null */
    private leashAxis(m: WarMan): { x: number; y: number } | null {
        if (!this.fieldLeash) return null;
        if (m.lane < 0 || m.siegeW || m.guardPost || this.remnantLanes.has(m.lane) || flankFree(this, m)) return null;   // 🔴 [2026-10-27] 玩家与士兵一样受拴绳
        if (this.battleType === 'siege' && this.siegeWithWalls) {
            if (!this.outsideWave1Alive || this.insideRing(m.x, m.y)) return null;
            if (m.f === 1) return m.outside1 ? m.post?.side ?? this.defOutsideBaseCached().side : null;
        }
        return this.sideOf(m);
    }
    private leashHome(m: WarMan): number | null {
        const u = this.leashAxis(m);
        if (!u) return null;
        const sp = this.spawns[m.lane];
        if (!sp || sp.lane !== m.lane) return null;
        let px = sp.x, py = sp.y;
        if (m.post && m.post.f === m.f && m.post.lane === m.lane) { px = m.post.x; py = m.post.y; }
        else if (sp.f === 1 && m.outside1 && sp.outFwd !== undefined && sp.outSide !== undefined && this.battleType === 'siege' && this.deCity) {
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
    heroOrderPending(m: WarMan): boolean {
        return m === this.heroMan && this.heroClickOrder !== null;
    }

    /** 被自家墙挡着累计多少秒后允许穿自家墙，防止卡墙；所有模式同一条（2027-01-01 主人「守方被墙挡住了就5秒穿过；攻方不用，因为攻方可以攻打城墙」） */
    private static readonly OWN_WALL_PASS_SEC = 5;

    /** 见 scene13/Scene13Obstruction.ts */
    private resolveWorldObstructions(m: WarMan, activeObstructions: typeof this.decorSprites): void { resolveWorldObstructions.call(this, m, activeObstructions); }

    /** 停掉近战与冲锋两条循环音 */
    private stopTacticalLoops(): void {
        this.contactSfxOn = false;
        this.chargeSfxKey = null;
        audioManager.stopSceneAudio();
    }

    private stopChargeLoop(): void {
        if (!this.chargeSfxKey) return;
        audioManager.stopSceneLoop(this.chargeSfxKey);
        this.chargeSfxKey = null;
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
        if (this.over) return;   // 胜负一旦判定，接触/远程音景立刻停，不再起新音效
        // 🔴 [2026-12-07 主人报「如果没有近战步兵，只有远程对射的话，就没有声音了」，选「远程对射播万箭齐发」]
        //    没有近战接触、但 RANGED_STORM_WINDOW 秒内常规远程放箭满 RANGED_STORM_SHOTS 次 ⇒ 播城楼射箭同一条 arrow_storm
        //    （10 秒万箭齐发，-21 LUFS，与近战底音同量级）；每 RANGED_STORM_EVERY 秒最多起一次，大致首尾相接、不叠层。
        //    放箭人少时只有原来的轻放箭声（arrow_fire）。
        const shots = this.rangedShotSecs;
        while (shots.length && shots[0] < this.battleSec - RANGED_STORM_WINDOW) shots.shift();
        if (this.meleeContactCount === 0 && shots.length >= RANGED_STORM_SHOTS
            && this.battleSec - this.rangedStormAt >= RANGED_STORM_EVERY) {
            this.rangedStormAt = this.battleSec;
            audioManager.play('arrow_storm');
        }

        if (this.meleeContactCount > 0) {
            this.stopChargeLoop();
            this.meleeQuietSec = 0;
            // 按当前活跃近战规模平滑缩放 land_contact（残局几人对砍清爽不吵，千军绞杀饱满厚重）
            const scale = Math.min(1, 0.36 + 0.64 * Math.sqrt(Math.min(1, this.meleeContactCount / 55)));
            audioManager.setSceneLoopScale('land_contact', scale, 400);
            if (!this.contactSfxOn) {
                this.contactSfxOn = true;
                audioManager.startSceneLoop('land_contact');
            }
            return;
        }

        // 开战冲锋阶段（列阵结束、尚未见血交战）：千军奔向中线轻铺行军/马蹄底音，一接战即淡出让位
        if (!this.over && this.deployT <= 0 && this.lastKillSec <= 0 && !this.contactSfxOn) {
            let moving = 0, cav = 0;
            for (const m of this.men) {
                // 只数真在跑的：站着对射、贴墙砍门都不算冲锋
                if (m.hp <= 0 || m.siegeW || m.idlePose || m.guardPost || m.st !== 0 || m.stuckT > STUCK_IDLE_SEC) continue;
                moving++;
                const rc = rowClassOf(m.key);
                if (rc === '骑兵' || rc === '弓骑' || rc === '战车') cav++;
            }
            if (moving >= 12) {
                const want: 'march_loop' | 'cavalry_march_loop' = cav >= moving * 0.35 ? 'cavalry_march_loop' : 'march_loop';
                const scale = 0.5 + 0.5 * Math.min(1, moving / 220);
                if (this.chargeSfxKey && this.chargeSfxKey !== want) {
                    audioManager.stopSceneLoop(this.chargeSfxKey);
                    this.chargeSfxKey = null;
                }
                audioManager.setSceneLoopScale(want, scale, 450);
                if (!this.chargeSfxKey) {
                    this.chargeSfxKey = want;
                    audioManager.startSceneLoop(want);
                }
            } else {
                this.stopChargeLoop();
            }
        } else {
            this.stopChargeLoop();
        }

        if (!this.contactSfxOn) return;
        this.meleeQuietSec += dt;
        if (this.meleeQuietSec >= MELEE_QUIET_SEC) {
            this.contactSfxOn = false;
            audioManager.stopSceneLoop('land_contact');
        }
    }

    /** 轻量网格短路：点 (x, y) 半径 radius 内是否有 f 方的活敌（攻城未破墙时城外攻方不算墙内守军） */
    private hasEnemyNear(f: number, x: number, y: number, radius: number): boolean {
        const map: Map<number, WarMan[]> = (this.grSideVer === this.sideVer && (f === 0 || f === 1)) ? this.grNot[f as 0 | 1] : this.gr;
        const span = Math.max(1, Math.ceil(radius / CELL_R));
        const cx = (x / CELL_R) | 0, cy = (y / CELL_R) | 0;
        const r2 = radius * radius;
        const closedAtk = this.battleType === 'siege' && this.siegeWithWalls && !this.ringOpen() && f === 0 && !this.insideRing(x, y);
        for (let gx = cx - span; gx <= cx + span; gx++) {
            for (let gy = cy - span; gy <= cy + span; gy++) {
                const a = map.get(HKEY(gx, gy));
                if (!a) continue;
                for (let i = 0; i < a.length; i++) {
                    const o = a[i];
                    if (o.f === f || o.hp <= 0 || o.unseen) continue;
                    if (closedAtk && this.insideRing(o.x, o.y)) continue;
                    if ((o.x - x) ** 2 + (o.y - y) ** 2 < r2) return true;
                }
            }
        }
        return false;
    }

    private step(dt: number): void {
        if (this.over) return;
        // 近战接触音景：每帧重新数，本帧的计数在下面的兵种循环里累加，循环跑完在 tickContactSfx 里结账
        this.meleeContactCount = 0;
        this.fightingCount = 0;
        // ── 打不完的检测（当前只观察不动手，见 STALL_GUARD_ENFORCE）──
        this.battleSec += dt;
        this.landWxT -= dt;
        if (this.landWxT <= 0) {
            this.landWxT = 1;
            const wx = landWeatherOf(queryWeatherAt(this.getTacticalWeatherContext()));
            if (wx !== this.landWx) {
                this.landWx = wx;
                this.techStats = [new Map(), new Map()];   // 移速、射程记在兵种分表里，换档就重算
            }
        }
        if (this.pendingWallFalls.length) {
            const due = this.pendingWallFalls.filter((p) => p.at <= this.battleSec);
            if (due.length) {
                this.pendingWallFalls = this.pendingWallFalls.filter((p) => p.at > this.battleSec);
                for (const p of due) this.collapseOneWall(p.b, true);
            }
        }
        const hardStop = this.battleSec > HARD_STOP_SEC + this.battleLimitSec() - BATTLE_LIMIT_SEC;   // 比时限多留 60 秒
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
        if (this.lineup) this.tickTournamentCommand();
        if (this.viewerAid) this.tickViewerTroops();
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
        if (this.wallGates.length) this.ensureGateInfo();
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
                // 晋级赛、乱斗的解说几乎一直在讲，开战号角照吹（播报时音效自动压低）
                if (!this.over && (this.tournament || (this.relayNames && !this.battleBriefingSpeaking) || (!this.battleBriefingSpeaking && !audioManager.isSpeechDucking() && !speechAnnouncer.isSpeaking()))) {
                    audioManager.play('battle_horn', { fadeInMs: 150 });
                }
            }
        }
        const deploying = this.deployT > 0;
        this.tickScene13Skills(dt, deploying);
        // 敌军重心（每帧 O(n)，供 aimAt 兜底）。没露面的忍者不算；一方只剩这样的忍者时，对面只知道往他的营地去
        const cx = [0, 0], cy = [0, 0], cn = [0, 0], hidden = [0, 0];
        for (const m of this.men) {
            if (m.unseen) hidden[m.f]++;
            else { cx[m.f] += m.x; cy[m.f] += m.y; cn[m.f]++; }
        }
        // 双方场上都只剩没露面的忍者：谁也看不见谁就永远打不起来，一起现身
        if (!deploying && hidden[0] && hidden[1] && !cn[0] && !cn[1]) for (const m of this.men) m.unseen = false;
        this.enemyCen = [0, 1].map(f => cn[f] ? { x: cx[f] / cn[f], y: cy[f] / cn[f] } : hidden[f] ? this.spawnBases[f] : null);
        this.phaseMark('pre');
        this.marchTick(dt, deploying);
        stepCloseOrder(this, dt);
        if (this.regroupOn && !deploying && !this.marching && this.battleType !== 'siege') stepRegroup(this, dt);
        this.phaseMark('march');

        this.rebuild();
        this.phaseMark('rebuild');
        this.refreshOutsideWave1();// 🔴 [2026-10-20] 攻城战第一段（城外守军在）照野战拴绳，见 leashAxis
        if (!deploying) {
            this.syncHeroToLiveSquad();
            this.refreshRemnantLanes();
            stepSquads(this);
            this.updateLaneTargets();
            if (!this.marching) stepCavalryFlank(this);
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
            const port = this.spawns[m.lane];
            const ey = (m.slotY - (port && !port.commander ? port.shift?.side ?? 0 : 0)) / sp;   // 整队让开的那一段不算偏离中心
            const ex = (m.dep - depC) / spDep;
            const score = ex * ex + ey * ey;
            const sq = squadOf(m), best = laneLeaderScore.get(sq);
            if (best === undefined || score < best) {   // 平手时先遇到的（＝出生更早的）胜出，确定且稳定
                laneLeaders.set(sq, m);
                laneLeaderScore.set(sq, score);
            }
        }
        // 🔴 [2026-10-03 主人令]「攻城就是不归队才没事，野战有归队所以颤抖。如果野战归队少，不就颤抖也少了。
        //    附近有敌人就不用归队。」
        //    → **净空判据**：本队锚点周围 MARCH_R（300px，现成的「行军索敌半径」，含义本来就是
        //      「这个圈里出现敌兵就算遇敌」，不新造尺度）内有活敌 → 这队**本帧不设锚点** →
        //      `laneSlotTarget` 拿不到锚点直接返回 null → 全队照旧各自索敌/散开，整队不归队。
        // [性能 2026-11-23] 整帧扫一遍记下交战与四至边缘兵；领队或任一边缘兵在 MARCH_R 内有敌则全队不归队
        const fightingLanes = new Set<number>();
        const squadBounds = new Map<number, { minX: WarMan; maxX: WarMan; minY: WarMan; maxY: WarMan }>();
        for (const u of this.men) {
            if (u.hp <= 0 || u.lane < 0) continue;
            const sq = squadOf(u);
            if (!laneLeaders.has(sq)) continue;
            if (u.foe && u.foe.hp > 0) fightingLanes.add(sq * 2 + u.f);
            const b = squadBounds.get(sq);
            if (!b) {
                squadBounds.set(sq, { minX: u, maxX: u, minY: u, maxY: u });
            } else {
                if (u.x < b.minX.x) b.minX = u;
                if (u.x > b.maxX.x) b.maxX = u;
                if (u.y < b.minY.y) b.minY = u;
                if (u.y > b.maxY.y) b.maxY = u;
            }
        }
        for (const [lane, L] of laneLeaders) {
            const lt = this.laneTargets.get(lane);
            const ltClose = !!lt && (lt.x - L.x) ** 2 + (lt.y - L.y) ** 2 < 450 * 450;
            let laneFighting = ltClose || fightingLanes.has(lane * 2 + L.f);
            if (!laneFighting) {
                if (this.hasEnemyNear(L.f, L.x, L.y, MARCH_R)) {
                    laneFighting = true;
                } else {
                    const b = squadBounds.get(lane);
                    if (b) {
                        for (const pt of [b.minX, b.maxX, b.minY, b.maxY]) {
                            if (pt !== L && this.hasEnemyNear(L.f, pt.x, pt.y, MARCH_R)) {
                                laneFighting = true;
                                break;
                            }
                        }
                    }
                }
            }
            if (laneFighting) this.laneFightAt.set(lane, this.battleSec);
            // 🔴 [2026-12-22 主人「重整阵型的时候，会颤抖」] 整队脱战满 LANE_REGROUP_SEC 才开始归队：队里只要有一个人时有时无地锁上敌人，
            //    原来全队就跟着「归队 ⇄ 散开找敌」每 0.2 秒切一次目标点，人来回转身
            if (this.battleSec - (this.laneFightAt.get(lane) ?? -99) < LANE_REGROUP_SEC) laneLeaders.delete(lane);
        }

        // 🔴 [2026-10-26 主人令「战斗临时结束，本队保持阵型前进」] 暂时脱战且没有队级目标的野战分队：
        //    领队前进、队员跟随各自槽位；整队速度取本队最低值，玩家自动跟队时也不能用英雄移速超过队伍。
        //    laneLeaders 的净空判据保持不变：本队有人交战或领队附近发现敌人时不建表，照旧散开接战。
        const laneFormationSpeeds = new Map<number, number>();
        if (!this.marching && this.battleType !== 'siege') {
            for (const m of this.men) {
                if (m.hp <= 0 || m.siegeW || !laneLeaders.has(squadOf(m))
                    || this.laneTargets.has(squadOf(m)) || this.remnantLanes.has(m.lane)) continue;
                const spd = this.statsFor(m.key, m.f, false).spd;
                laneFormationSpeeds.set(squadOf(m), Math.min(laneFormationSpeeds.get(squadOf(m)) ?? Infinity, spd));
            }
        }
        // 野战无队级目标的分队：整队朝「离本队最近的敌兵」推进（每队每帧算一次）。
        // 改前固定沿开局推进方向走 ⇒ 两军错开后前方已无敌人，整队一路走到地图边。
        const standbyGoals = new Map<number, { x: number; y: number } | null>();
        const standbyGoal = (m: WarMan): [number, number] => {
            let g = standbyGoals.get(squadOf(m));
            if (g === undefined) {
                const ref = laneLeaders.get(squadOf(m)) ?? m;
                let best: WarMan | null = this.tournamentIntruderFor(m, ref), bd = best ? -1 : Infinity;   // 晋级赛先回城打入城敌兵
                for (const o of this.men) {
                    if (o.f === m.f || o.hp <= 0 || o.unseen) continue;
                    const d = (o.x - ref.x) ** 2 + (o.y - ref.y) ** 2;
                    if (d < bd) { bd = d; best = o; }
                }
                g = best ? { x: best.x, y: best.y } : null;
                standbyGoals.set(squadOf(m), g);
            }
            if (g) return this.fieldBound(g.x + m.jx, g.y + m.jy);
            const u = this.fwdOf(m);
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
        for (const b of this.campWalls) { b.atkers = b.atkNext; b.atkNext = 0; }
        for (const b of this.defBuildings) { b.atkers = b.atkNext; b.atkNext = 0; }
        // 按本帧最终锁定关系核对计数；下一帧会从零重新登记追击名额。
        for (const m of this.men) { m.claimsNext = 0; }
        for (const b of this.wallGates) { b.claimsNext = 0; }
        for (const b of this.campWalls) { b.claimsNext = 0; }
        for (const b of this.defBuildings) { b.claimsNext = 0; }
        for (const m of this.men) { if (m.foe && m.foe.hp > 0) m.foe.claimsNext++; }
        for (const m of this.men) { m.claims = m.claimsNext; }
        for (const b of this.wallGates) { b.claims = b.claimsNext; }
        for (const b of this.campWalls) { b.claims = b.claimsNext; }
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
        if (activeObstructions.length > 0) this.obstructionIndex.rebuild(activeObstructions);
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
                const sinceObs = this.battleSec - (m.lastObsAt ?? -99);
                // 刚触发墙/建筑碰撞推挤或跨圈回弹：不把反弹位移灌入 mvX/mvY，冻结本帧朝向防甩头
                if (sinceObs >= 0.08) {
                    const rawDx = m.x - m.prevX, rawDy = m.y - m.prevY;
                    // 扣除本帧友军/敌军分离推挤（sepX/sepY），只用士兵自身主动行进分量更新朝向，杜绝野外人群互推时甩头颤抖
                    const fdx = rawDx - (m.sepX ?? 0), fdy = rawDy - (m.sepY ?? 0);
                    m.mvX = (m.mvX ?? fdx) * 0.8 + fdx * 0.2;
                    m.mvY = (m.mvY ?? fdy) * 0.8 + fdy * 0.2;
                    const spdF = (this.statsFor(m.key, m.f, m.hero === true).spd || 0) * dt;
                    const movedEnough = rawDx * rawDx + rawDy * rawDy > (spdF * 0.25) ** 2;
                    if (spdF > 0 && movedEnough && m.mvX * m.mvX + m.mvY * m.mvY > (spdF * 0.3) ** 2) {
                        const inCityCongested = sinceObs < 0.45
                            || m.stuckT > 0.15
                            || (!!this.tournament && (this.tournamentRingOf(0, m.x, m.y) < 3 || this.tournamentRingOf(1, m.x, m.y) < 3));
                        if ((m.dirCd ?? 0) <= 0) {
                            const nd = this.dir8Hyst(m.dir, m.mvX, m.mvY);
                            if (nd !== m.dir) {
                                m.dir = nd;
                                m.dirCd = inCityCongested ? 0.45 : 0.22;
                                m.pendingDir = nd;
                                m.pendingDirT = 0;
                            }
                        }
                    }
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
            // 🔴 [2027-01-01 主人「守方被墙挡住了就5秒穿过，防止卡墙；攻方不用，因为攻方可以攻打城墙」] 所有模式同一条：要走路却被自家墙挡着，累计满 OWN_WALL_PASS_SEC ⇒ 穿自家墙；敌墙不在此列，攻方照旧攻打城墙
            //    只看贴没贴墙，不看 stuckT：人一挤就来回晃，stuckT 总被清掉，计时会攒不满。整队时也算，所以放在整队判断之前
            if ((m.wallGhostT ?? 0) > 0) {
                m.wallGhostT! -= dt;
            } else if (m.st === 0 && this.battleSec - (m.ownWallAt ?? -99) < 0.3) {
                m.ownWallStuckT = (m.ownWallStuckT ?? 0) + dt;
                if (m.ownWallStuckT >= Scene13WarLayer.OWN_WALL_PASS_SEC) { m.wallGhostT = 1.5; m.ownWallStuckT = 0; }
            } else if (m.ownWallStuckT) {
                m.ownWallStuckT = Math.max(0, m.ownWallStuckT - dt);
            }
            if (m.rg && !m.foe && m.st === 0) {   // 整队中：到位就站定，动了就是在走
                m.stuckT = m.stepMax < want * 0.15 ? m.stuckT + dt : 0;
                m.idlePose = m.stuckT > 0.12;
                m.netT = 0; m.anchorX = m.x; m.anchorY = m.y;
                m.prevX = m.x; m.prevY = m.y;
                continue;
            }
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
            } else if (m.idlePose && m.guardPost?.sentry && m.stepMax > 0 && !frameStuck) {
                // 警戒岗不吃推挤，动了就是在走：站久了起步当帧就迈腿，不等 stuckT 慢慢减下来
                m.idlePose = false;
                m.stuckT = 0;
            } else if (m.idlePose) {
                m.idlePose = m.stuckT > 0.1 && m.stepMax < 1.1;
            } else {
                m.idlePose = m.stuckT > STUCK_IDLE_SEC && m.stepMax < 0.45;
            }
            m.prevX = m.x; m.prevY = m.y;
        }
        // 旗手战死 → 队里只剩这一面旗就有人接过去，否则原地留下一面倒下的军旗。men 数组只在这一处出人，死亡侦测放这里最稳。
        for (const m of passFlags(this.men)) this.fallenFlags.push({ x: m.x, y: m.y, f: m.f, t: 0, fo: m.fo, std: m.std });
        this.men = this.men.filter(m => m.hp > 0);
        this.squadFlagT -= dt;
        if (this.squadFlagT <= 0) { this.squadFlagT = 1; fillFlags(this.men); this.raiseStandards(); }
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
        // 留下的尸体：死亡动画播完 → 躺在地上慢慢淡没（不再参与排序）
        this.stepCorpses(dt);
        // 溃逃兵：反向移动 + 渐隐，跑完即消失（主人 2026-08-16）；穿林涉水同受地形减速
        for (const f of this.fleers) {
            const fSpdK = this.terrainSpeedAt(f.x, f.y) * this.uphillSpeedK(f.x, f.y, f.vx, f.vy);
            f.t += dt / this.finale.rate;
            f.x += f.vx * fSpdK * dt;
            f.y += f.vy * fSpdK * dt;
            f.ph += dt * 8;
        }
        this.fleers = this.fleers.filter(f => f.t < FLEE_DUR);

        // 胜负：一方兵力枯竭（池 + 场上全灭）才算输（2026-08-11 主人修复后口径）
        const alive = [0, 0];
        for (const s of this.troopPools) alive[s.f] += Math.max(0, s.pool) * s.pop;
        // 🔴 [2026-10-16 主人令「攻方没兵力了，攻方应该算输呀，攻城武器和乱入者不算兵力」]
        //    攻城武器（siegeW）不计兵力；乱入者/维序者首条命即为本队那 1 名普通兵（pop=s.pop），首次阵亡（heroDown）即置 pop=0，复活后永不占判负兵力。
        this.convertSiegeEngines();
        for (const m of this.men) if (m.hp > 0 && !m.siegeW) alive[m.f] += m.pop;
        this.releaseTournamentSentries(alive);
        this.refreshRemnantLanes();
        if (this.centerBld === undefined) this.centerBld = this.pickCenterBuilding();
        const timeUp = this.battleSec >= this.battleLimitSec();
        // 武将技交战判据：肉搏、对射、拆墙都算（见 engagedQuietSec）
        this.engagedQuietSec = this.fightingCount > 0 ? 0 : this.engagedQuietSec + dt;
        // 近战接触音景结账：本帧兵种循环已把 meleeContactCount 数完，这里决定淡入还是淡出。
        this.tickContactSfx(dt);
        // 🔴 [2026-10-26 主人令「双方有一方无兵即算输」；2026-12-29 主人令「改，主建筑塌了继续巷战，打到一方没兵为止」]
        //    野战与攻城统一：池＋场上可计兵力任一方归零，立即判该方负。中心建筑被拆不算城破，守军接着巷战。
        const noTroopDecision = alive[0] <= 0 || alive[1] <= 0;
        if (noTroopDecision || timeUp) {
            this.over = true;
            // 🔴 [2026-11-20 主人令] 判负不掐战术播报；退场由 BattleSceneLayer 等 isBattleBriefingSpeaking 变假后再 exit
            this.stopTacticalLoops();
            // 🔴 [2026-10-15 主人令] 攻城战到点（时限见 battleLimitSec）两边都还有兵＝没攻下，算打平，同时无兵也算平；野战到点按残兵多少判胜负
            const isDraw = this.tournament ? alive[0] === alive[1]
                : this.battleType === 'siege' && (alive[0] > 0) === (alive[1] > 0);
            const attackerLost = alive[0] <= 0 || (timeUp && alive[1] > 0 && alive[0] <= alive[1]);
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
            if (resultWinner === 'attacker') alive[0] += this.siegeCrewLeft();
            const left: [number, number] = [Math.round(alive[0] * this.troopsPerSprite), Math.round(alive[1] * this.troopsPerSprite)];
            const record = this.legionTally.record(this.tournament ? '晋级赛' : this.battleType === 'siege' ? '攻城' : '野战', this.tallyTitle, resultWinner, left, this.troopsPerSprite);
            if (record) void saveBattleRecord(record);
            const finale = noTroopDecision && this.finale.settle(), survivors = this.survivorsOf(alive);
            this.beginLinger();
            (window as any).game?.battleScene?.beginLingerAfterDefeat?.(finale ? FINALE_LINGER_MS : undefined);
            this.onDecision?.(resultWinner, survivors);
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
            this.breakMarch();
        }
        // 🔴 [2026-08-23 → 2026-10-15 规则沿革]
        //    · 曾规定「攻城战开局双方按兵不动（30 秒待命），等攻城器把墙砸塌」（2026-08-23/09-09）；
        //    · 2026-10-11 去掉待命闸、2026-10-13「所有都改为开局就动」⇒ **开局待命已作废**
        //      （现在只有上面的 `deploying` 列阵渐显 2.5 秒会让人站住）。
        // 【胜】固己防：10 秒无敌期间，全军真实血量（m.hp）持续往上涨（对称混战计，折合己方全军初始 10% 总血量）
        if (this.unitHasShield(m) && !m.siegeW) {
            const baseMaxHp = m.hero ? this.heroMaxHp(m.key, m.f) : this.statsFor(m.key, m.f).hp;
            const capHp = Math.max(baseMaxHp, m.skillMaxHp ?? baseMaxHp);
            const healPerSec = m.skillHealPerSec ?? ((capHp - m.hp) / SKILL_SHIELD_SEC);
            if (m.hp < capHp && healPerSec > 0) {
                m.hp = Math.min(capHp, m.hp + healPerSec * dt);
            }
        }
        if (m.volley && stepVolley(this, m, dt)) return;   // 败战计的弓箭手正在齐射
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
        // 🔴 [2026-10-18 主人定] 攻城战城里那一批看城门是否被击毁，没有的话原地待命，被击毁城门发起反攻
        const isGuard = !!m.guardPost;
        // 🔴 [2026-10-27 主人令「自动模式下玩家走士兵同一套逻辑，守方本队在城里待命时玩家也一起待命」]
        //    原 heroHunt（玩家在「自动」下不吃列阵待敌 holdLanes 与分队待命 laneStandby、一直自己找敌人）已删，取代 10-20 / 10-21 的两条例外。
        //    玩家本队全灭时没有锚点 / 队级目标：与士兵一样落到下面的 aimAt（③ 本队目标 → ④ 全图最近敌人），不会原地站死。
        // 🔴 [2026-10-15 → 2026-10-26] 每个目标最多 4 队攻击；超出 4 队且场上已无其他可打目标的分队不设队级目标，野战仍继续前进
        const laneStandby = !this.marching && !m.march && m.lane >= 0 && !this.heroOrderPending(m) && !m.siegeW && !isGuard
            && !this.remnantLanes.has(m.lane) && !this.laneTargets.has(squadOf(m)) && !flankFree(this, m);
        // 🔴 [2026-09-09 主人定「两个选项：自动 / 待命」] 待命要把**玩家本人**也算进去，
        //    原来写的是 `!m.hero`，本人被排除在待命之外。
        const holdCmd = this.playerCmd === 'hold' && (m === this.heroMan || this.playerCtlLanes.has(m.lane));
        // 晋级赛第五批警戒岗（sentry）：没在打就走回岗位；攻城守方驻守兵原地不动
        const sentry = m.guardPost?.sentry === true;
        if (holdCmd || (isGuard && !sentry)) { m.tx = m.x; m.ty = m.y; } else if (sentry) { m.tx = m.guardPost!.x; m.ty = m.guardPost!.y; }
        const wt = this.statsFor(m.key, m.f, m.hero === true);
        const stats = wt;
        // 地形细分减速（水体减65% ×0.35、沼泽减20% ×0.8、树林减30% ×0.7、平地 ×1.0）；【攻】振己威狂暴移速 ×1.20
        const spdK = this.terrainSpeedAt(m.x, m.y) * (this.unitHasFrenzy(m) ? SKILL_FRENZY_MOVE : 1.0) * (m.hero ? HERO_SPEED_MULT : 1);
        // 🔴 [2026-12-07 主人定] 冬季冷水失温：泡在没封冻的水里慢慢掉血，最多掉到满血 30%，冷水本身不致死
        if (this.sceneSeason === 2 && !m.siegeW && m.hp > stats.hp * WINTER_WATER_FLOOR && this.inOpenWater(m.x, m.y)) {
            m.hp = Math.max(stats.hp * WINTER_WATER_FLOOR, m.hp - stats.hp * WINTER_WATER_BLEED * dt);
        }
        // 【混】乱阵：处于混乱期的敌军胡乱走动 10 秒并持续掉血（期间停止攻击，受一切伤害加重，见 panicTakenMul）；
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
            if (m.hp <= 0.01 && m.casterConvertF !== undefined && m.casterConvertF !== m.f && !m.hero && !m.siegeW && !this.spawns[m.lane]?.commander && this.casterTurns(m)) {
                this.convertSoldierByCaster(m, m.casterConvertF);
                return;
            }
            if (isGuard || this.finale.standsFirm(m)) {   // 战术场最后一个兵乱了阵脚也不跑，原地发愣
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
                for (const wb of this.wallIndex.near(this.wallGates, m.x, m.y)) {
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
                for (const wb of this.wallIndex.near(this.wallGates, m.x, m.y)) {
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
        // 🔴 [2026-10-18 主人定] 城门还没破、守在城里的守军（isGuard）不要动、只原地攻击 ⇒ 索敌半径严格等于自身攻击距离 REACH
        // 警戒岗按正常视野索敌（敌人进视野就上前打），见 sentry
        const SIGHT = isGuard && !sentry ? REACH : Math.max(stats.sight ?? 160, stats.rng > 65 ? Math.round(stats.rng * 1.15) + 40 : 0);   // 寻敌/丢目标迟滞（DE LOS，已含羽箭/锥头/护腕视野科技；保证远程视野始终大于最大射程）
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
        // 第二、三排近战骑兵正绕过两军第一排：这一帧走向哪里（绕完那一帧返回 null，并放掉原目标，下面当场重找）
        const flank = m.flk && !holdCmd && !this.heroOrderPending(m) ? flankSpot(this, m, SIGHT) : null;
        // 🔴 [2026-10-12 主人令「士兵优先攻击士兵」] 普通士兵正在打墙/建筑时，每个索敌周期重搜一次：
        //    视野里出现敌兵就改打兵（search 已是兵优先；没兵会重新选回墙）。
        // 🔴 [2026-10-15 主人令「让每一队有一个统一的攻击目标」] 若本兵锁定的敌兵不属于本队统一的 targetLane（且不在 <75px 贴身肉搏），
        //    在索敌周期到点（m.next <= 0）时允许重搜，归拢回本队目标。
        // 🔴 [2026-10-20 主人报「武将贴着墙的时候，为什么不打墙呢」]
        //    攻方近战兵（含乱入者）锁着墙后的敌兵、被一段敌墙顶住超过 0.35 秒、敌兵又不在挥刀距离内 ⇒ 放掉这个目标重新索敌，
        //    search 攻方段据此改砍挡着自己的这段墙。
        const wallStuckBw = (m.next <= 0 && ((m.f === 0 && this.battleType === 'siege' && this.siegeWithWalls) || !!this.tournament || !!m.blockedBy?.campFence) && !m.siegeW
            && m.foe && !('sprite' in m.foe) && stats.rng <= 65 && (m.stuckT ?? 0) > 0.35
            && (m.foe.x - m.x) ** 2 + (m.foe.y - m.y) ** 2 > (REACH + 18) ** 2) ? this.blockedWall(m) : null;
        // 盯着墙后的建筑、被敌墙顶死（别处有缺口才会盯上它）：放掉重选，先砍开挡路的这段
        const bldStuck = (!!this.tournament || (this.battleType === 'siege' && m.f === 0)) && m.next <= 0 && !!m.foe && 'sprite' in m.foe && !!m.foe.bld && stats.rng <= 65
            && (m.stuckT ?? 0) > (m.siegeW ? 1.5 : 0.35) && this.bldDist2(m.x, m.y, m.foe) > REACH * REACH && this.blockedWall(m)?.f === 1 - m.f;
        const wallStuck = bldStuck || (!!wallStuckBw && wallStuckBw.f !== m.f);
        // 🔴 [2026-10-30 主人定「先把当前目标打掉，再去下一个目标」] 锁住敌兵就打到底，不因分队偏差、身后入城者中途换人（正打门、墙、建筑时见 leaveBld）
        //    例外：当目标处于【混】乱跑状态且跑出近战挥刀范围时，就近改砍身边的混乱敌兵，不再死追同一个人满场来回跑
        const panicFoeRan = m.next <= 0 && stats.rng <= 65 && m.foe && !('sprite' in m.foe)
            && this.unitHasPanic(m.foe)
            && (m.foe.x - m.x) ** 2 + (m.foe.y - m.y) ** 2 > (REACH + 24) ** 2;
        // 🔴 [2026-12-28 主人令「让士兵优先找兵打，如果碰到建筑再攻击建筑」] 士兵正打门、墙、建筑：每个索敌周期看一眼，
        // 有打得到的敌兵（晋级赛还有本方城里进了敌兵）就放手去打人；没有就把手上这座打完，不换别的建筑。
        // 近战砍门砍墙时，只认墙这一边的兵：门墙后面的够不着，放手只会来回跑
        let leaveBld = false, leaveFor: WarMan | null = null;
        if ((this.tournament || (this.battleType === 'siege' && m.f === 0)) && m.next <= 0 && !m.siegeW && !wallStuck && m.foe && 'sprite' in m.foe) {
            const atWall = stats.rng <= 65 && !m.foe.bld && !isNinja(m.key);
            const alt = this.search(m, SIGHT, MIN_RANGE_TYPES[m.key] ?? 0, false, atWall ? m.foe : undefined);
            if (alt && !('sprite' in alt)) leaveFor = alt;
            else if (stats.rng <= 65 && !holdCmd && !this.heroOrderPending(m)) leaveFor = m.answer = this.shooterToAnswer(m);
            leaveBld = !!leaveFor || (!atWall && !alt);
            if (!leaveBld) m.next = 0.2;
        }
        // 远程器械被挤进射击盲区：放掉这座门或建筑，退开再打
        const siegeBlind = (!!this.tournament || this.battleType === 'siege') && m.siegeW && m.foe && 'sprite' in m.foe
            && this.bldDist2(m.x, m.y, m.foe) < (MIN_RANGE_TYPES[m.key] ?? 0) ** 2;
        // 远程兵正绕着自己人走：路上有打得到的敌兵就先射他，不必绕到原来那个人跟前
        const arcFoe = m.next <= 0 && stats.rng > 65 && m.arc && m.arc.off !== 0
            && m.foe && !('sprite' in m.foe) && (m.foe.x - m.x) ** 2 + (m.foe.y - m.y) ** 2 >= REACH * REACH
            ? this.search(m, REACH, MIN_RANGE_TYPES[m.key] ?? 0, false) : null;
        const arcSwitch = !!arcFoe && !('sprite' in arcFoe);
        // 行军中已锁定远门的近战兵，到墙边时也要能改打面前的墙。已进入挥刀距离就继续打。
        const approachingGate = m.next <= 0 && !m.siegeW && stats.rng <= 65 && m.foe && 'sprite' in m.foe
            && m.foe.key === 'STONE_GATE' && m.foe.section && this.bldDist2(m.x, m.y, m.foe) > REACH * REACH;
        const keep = !approachingGate && !leaveBld && !siegeBlind && !arcSwitch && this.canKeepTarget(m, SIGHT)
            && !(m.siegeW && m.foe && !('sprite' in m.foe) && m.next <= 0)
            && !wallStuck
            && !panicFoeRan;
        // 被墙顶住时也不回头锁墙后放箭的人（否则又锁回墙后目标、继续贴墙干顶）
        const hunt = !flank && !!m.flk && !holdCmd && hunting(this, m);   // 骑兵绕过去了：专打对方后排
        const hit = (m.siegeW && (this.battleType === 'siege' || !!this.tournament)) || wallStuck ? null : this.recentAttacker(m, SIGHT);   // 🔴 [2026-10-12] 攻城武器不回头打人，只认城门/箭塔/中心建筑
        const hb = (hunt && hit && !mustAnswer(m, hit)) ? null : hit;
        const reactWhileChasing = keep && previousTarget && hb
            && ('sprite' in previousTarget ? !m.siegeW : (previousTarget.x - m.x) ** 2 + (previousTarget.y - m.y) ** 2 >= REACH * REACH)
            && (hb.x - m.x) ** 2 + (hb.y - m.y) ** 2 < 65 * 65;
        if (!keep) m.rangeWait = 0;
        if (flank) {
            m.foe = null;   // 绕路途中不盯人，挡路的由 flankSpot 判
        } else if (reactWhileChasing) {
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
                const huntRange = stats.rng > 65 ? Math.min(SIGHT, REACH) : SIGHT;
                const picked = leaveFor ?? (arcSwitch ? arcFoe as WarMan : null) ?? (hunt && m.stuckT <= 0.5 ? backPrey(this, m, huntRange) : null);
                m.foe = picked ?? this.search(m, SIGHT, MIN_RANGE_TYPES[m.key] ?? 0);
                if (picked) picked.claims++;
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
        if (m.march && !m.co && m.foe && !('sprite' in m.foe) && m.foe.hp > 0) {
            // 🔴 [2026-10-27 主人令「保持同速阵型，直至看到敌方」] 列阵推进中一旦有士兵在自身视野（SIGHT）内看到敌兵，骑兵、远程立即散开；近战步兵继续列阵，接战才散（2026-12-31 主人令，见 breakRanks）
            //    晋级赛第二批起的列阵（首批已散开后）只放开本方这一批
            if (!this.marching) {
                this.disperseWaveMarch(m.f);
            } else {
                this.breakMarch();
            }
            const _d2 = (m.foe.x - m.x) ** 2 + (m.foe.y - m.y) ** 2;
            if (stats.rng > 65 && _d2 <= REACH * REACH) {
                m.tx = m.x;
                m.ty = m.y;
            }
        }

        // 列阵推进期间：移动目标恒为「本口锚点 + 自己的槽位」，每帧跟着阵型走，不走 aimAt。
        // 玩家与普通士兵完全同一套推进槽位公式，不再单走 laneSlotTarget 分支。
        const rgSpot = m.rg && !m.foe && !this.heroOrderPending(m) ? regroupSpot(this, m) : null;
        const close = holdCmd ? null : closeSpot(this, m);
        if (close) {
            [m.tx, m.ty] = close;
        } else if (m.march && m.port && !holdCmd) {
            const uFwd = this.fwdOf(m);
            const uSide = this.sideOf(m);
            const fwdDist = this.adv[m.f] - m.dep;
            const sx = m.port.x + uFwd.x * fwdDist + uSide.x * m.slotY;
            const sy = m.port.y + uFwd.y * fwdDist + uSide.y * m.slotY;
            // 🔴 [2026-10-11 主人令] 陆战口径：水/树林/建筑一律可通行 ⇒ 推进槽位不再避水（原「落水则收窄 slotY」已删）
            [m.tx, m.ty] = this.fieldBound(sx, sy);
        } else if (rgSpot) {
            [m.tx, m.ty] = rgSpot;
        } else if (flank) {
            [m.tx, m.ty] = flank;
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
                    m.aimT = (m.zid % 5) * 0.03;   // 一散开就去寻敌，不在旧位子上站着被人推来推去（按号错开，免得全队同一帧算）
                } else if (this.battleType === 'siege' && m.f === 1 && !this.men.some(o => o.f !== m.f && o.hp > 0 && !o.hero && !o.unseen && !this.isInsideAttackerCamp(o.x, o.y))) {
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
                    m.aimT = (m.zid % 5) * 0.03;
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
             *   ② 马力（2026-12-01 主人报「弓骑兵能一直跑」）：连着跑满 RIDE_SHOT_RUN_MAX（20 格）就站住射，站着慢慢缓过来，缓到一半才再跑；
             *   ③ 不出地图；退到本方出生基座后方 120px 就不再往后，改为横着绕开（2027-01-01：原先停在那里挨砍，离线对打里挨砍的时间一半出在这）；
             *      撞墙、被挤住跑不动 ⇒ 原地站射 RIDE_SHOT_HOLD_SEC 再试；
             *   ④ 跑完还得够得着自己的目标：锁住的目标照打到底（10-30 主人定），不为躲人把目标跑丢。
             * 追兵 = 当前目标（若是近战兵）、砍过自己的近战兵、正冲着自己来的近战兵里最近的那个（只躲他，箭照射原目标）。
             *   砍过自己的人只要还盯着自己就一直算追兵（2026-12-24：原先只记半秒，人还在身后就停下，跑成一截截碎步）。
             * 只躲近战（远程对射不跑，08-23 主人定）；守城待命兵、玩家「待命」令、玩家点地面令未走完、列阵推进中都不跑。
             * ⚠️ 这不是 DE 还原：DE 骑射手必须停下才能射。这是按史实（帕提亚回马射、草原骑射）做的我们的设计。
             */
            const kiteR = wt.kite;
            if (this.finale.standsFirm(m)) m.kiting = false;   // 战术场最后一个兵不边退边射，站住打到底
            else if (kiteR && !isGuard && !holdCmd && !m.march && !this.heroOrderPending(m)) {
                const uB = this.fwdOf(m);
                if ((m.rideHoldT ?? 0) > 0) m.rideHoldT = Math.max(0, (m.rideHoldT ?? 0) - dt);
                let threat: WarMan | null = null;
                if (!('sprite' in foe) && foe.hp > 0 && this.statsFor(foe.key, foe.f, foe.hero === true).dmgType === 'melee') threat = foe;
                // 砍过自己的近战兵（还盯着自己，或半秒内刚砍过）比目标更近 ⇒ 躲他（无头实测：目标是远处的近战兵、贴身砍的是另一个人，原先只认目标就不跑）
                const hit = m.cutBy;
                if (hit && hit !== threat && hit.hp > 0 && hit.f !== m.f && (hit.foe === m || this.battleSec - (m.cutAt ?? -99) < 0.5)
                    && this.statsFor(hit.key, hit.f, hit.hero === true).dmgType === 'melee'
                    && (!threat || (hit.x - m.x) ** 2 + (hit.y - m.y) ** 2 < (threat.x - m.x) ** 2 + (threat.y - m.y) ** 2)) threat = hit;
                // 2027-01-01 主人令「被攻击就放风筝」：冲着自己来的近战兵逼到跟前就跑，不等他先砍一刀
                if (this.battleSec >= (m.rideLook ?? 0)) { m.rideLook = this.battleSec + 0.2; m.chaser = this.meleeChaser(m, m.kiting ? kiteR + RIDE_SHOT_GAP : kiteR); }
                const ch = m.chaser;
                if (ch && ch !== threat && ch.hp > 0 && ch.f !== m.f && ch.foe === m
                    && (!threat || (ch.x - m.x) ** 2 + (ch.y - m.y) ** 2 < (threat.x - m.x) ** 2 + (threat.y - m.y) ** 2)) threat = ch;
                if (!m.kiting && m.rideRun) m.rideRun = Math.max(0, m.rideRun - RIDE_SHOT_REST_SPD * dt);
                if (m.rideSpent && (m.rideRun ?? 0) <= RIDE_SHOT_RUN_MAX / 2) m.rideSpent = false;
                if (threat) {
                    const kd = Math.hypot(m.x - threat.x, m.y - threat.y);
                    const mySpd = stats.spd * (this.unitHasFrenzy(m) ? SKILL_FRENZY_MOVE : 1) * (m.hero ? HERO_SPEED_MULT : 1);
                    const thSpd = this.statsFor(threat.key, threat.f, threat.hero === true).spd
                        * (this.unitHasFrenzy(threat) ? SKILL_FRENZY_MOVE : 1) * (threat.hero ? HERO_SPEED_MULT : 1);
                    // 上一帧在跑、实际几乎没挪窝（撞墙、被挤住）⇒ 跑不动，原地站射一阵再试（防「原地跑」）。
                    // 看实际位移 stepMax，不看 mvX/mvY：那是定朝向用的，贴墙时冻结、又扣掉了推挤，撞墙也显示在跑
                    if (m.kiting && m.stepMax !== undefined && m.stepMax < 0.2 * stats.spd * spdK * dt) m.rideHoldT = RIDE_SHOT_HOLD_SEC;
                    if (thSpd >= mySpd || m.rideSpent || (m.rideHoldT ?? 0) > 0) m.kiting = false;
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
                        const hb = this.laneTurn(m)?.base ?? this.spawnBases[m.f];
                        // 退到底了：去掉往后的那一份，横着绕开
                        if (hb && (m.x - hb.x) * uB.x + (m.y - hb.y) * uB.y < -120 && dx * uB.x + dy * uB.y < 0) {
                            const s = this.sideOf(m), lat = rx * s.x + ry * s.y;
                            const sg = Math.abs(lat) > 0.15 ? Math.sign(lat) : m.zid % 2 ? 1 : -1;
                            dx = s.x * sg; dy = s.y * sg;
                        }
                        const step = stats.spd * spdK * this.uphillSpeedK(m.x, m.y, dx, dy) * dt;
                        const nx = m.x + dx * step, ny = m.y + dy * step;
                        const [bx, by] = this.fieldBound(nx, ny);
                        if ((m.rideRun ?? 0) + step > RIDE_SHOT_RUN_MAX) m.rideSpent = true;   // 马力用完
                        let nfd2 = 'sprite' in foe ? this.bldDist2(nx, ny, foe) : (foe.x - nx) ** 2 + (foe.y - ny) ** 2;
                        // 躲的是砍过自己的人、一跑原目标就出了射程 ⇒ 改射追自己的这个人（回马射本来就是射追兵）。
                        if (threat !== foe && nfd2 >= REACH * REACH) {
                            m.foe = threat;
                            foe = threat;
                            nfd2 = (threat.x - nx) ** 2 + (threat.y - ny) ** 2;
                        }
                        if (Math.abs(bx - nx) > 0.5 || Math.abs(by - ny) > 0.5 || m.rideSpent || nfd2 >= REACH * REACH) {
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
                if (foe.hp > 0) this.fightingCount++;   // 放计的交战判据，不管音效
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
                    const uFwd = this.fwdOf(m);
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
            // 🔴 [2026-08-23] 双方待命期 / 城门未破时守在城里的守军（isGuard）：够不着**不追**——原地站桩等目标进射程
            if ((holdCmd || (isGuard && !sentry)) && !inReach) {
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
                    // 弓骑兵各奔目标射程圈上的一点，一队人散成一道弧围过去；主将队照旧直走
                    const ring = isHorseArcher(wt) && !leadSquad(this, m);
                    const fanBias = afD > REACH + 35 ? ((m.zid % 7) - 3) * (ring ? 0.35 : 0.1) : 0;
                    const ra = baseAng + fanBias;
                    const ringR = ring ? REACH * 0.85 : Math.min(CHASE_RING, Math.max(this.radiusOf(m.key) + this.radiusOf(foe.key) + 2, REACH * 0.65));
                    rawChase = this.leashPoint(m, { x: foe.x + Math.cos(ra) * ringR, y: foe.y + Math.sin(ra) * ringR }, REACH);
                }
                const chasePt = flank ? { x: flank[0], y: flank[1] } : isGuard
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
                const arc = stats.rng > 65 && !m.siegeW && !m.guardPost && !leadSquad(this, m) && !('sprite' in foe) && chasePt === rawChase
                    ? this.rangedArcDir(m, foe, ux, uy) : undefined;
                const prevAvoid = m.avoidT ?? 0;
                const prevAbs = Math.abs(prevAvoid);
                let side: 1 | -1 = prevAbs > 0 ? (prevAvoid >= 0 ? 1 : -1) : (m.jy >= 0 ? 1 : -1);
                if (blocked) {
                    if (prevAbs <= 0.05) {
                        side = costPos < costNeg - 0.25 ? 1 : costNeg < costPos - 0.25 ? -1 : (m.jy >= 0 ? 1 : -1);
                    }
                    m.avoidT = side * 0.55;
                } else if (prevAbs > 0) {
                    const nextAbs = Math.max(0, prevAbs - dt);
                    m.avoidT = nextAbs > 0 ? side * nextAbs : 0;
                }
                const avoiding = !arc && (blocked || Math.abs(m.avoidT ?? 0) > 0);
                let mvx = ux, mvy = uy;
                if (arc) {
                    [mvx, mvy] = arc;
                } else if (avoiding) {
                    // 🔴 **绕行必须保留前进分量**：纯侧滑=全军绕圈不接敌，实测步兵对镜 184s→467s、
                    //    骑兵 159s→260s（war_sim 扫 SLIDE_W=0/0.35/0.6/1）。取 0.4 一档实测与不绕行持平甚至略快。
                    const bx = ux * (1 - SLIDE_W) + (-uy * side) * SLIDE_W;
                    const by = uy * (1 - SLIDE_W) + (ux * side) * SLIDE_W;
                    const bl = Math.hypot(bx, by) || 1;
                    mvx = bx / bl; mvy = by / bl;
                }
                // 🔴 [2026-10-31 主人令「战术模式中，玩家移动速度特别慢，请修复」]
                //    追击同理：玩家用自己的兵模移速（原按所在出兵口兵种移速，被绑到慢兵那一口就整场追不上人）。
                const charge = flank ? 1 : this.chargeMul(m, foe, spdK);   // 绕的时候不冲，绕过去再冲
                const chaseSpd = stats.spd * charge;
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
                m.ph += dt * 8 * charge; // st=0 走路节奏，与尾部同式；冲锋时马腿跟着加快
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
                if (!('sprite' in foe)) this.legionTally.kill(foe.tally, m.tally, Math.max(1, m.pop));   // 同归于尽：自爆的兵也算折在对面手里
                m.hp = 0;
                this.lastKillSec = this.battleSec;
                return;
            }
            if (m.unseen) m.unseen = false;   // 忍者出手即现身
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
                // 天气再打折扣；已经贴身的不算天气。
                const wx = close ? CLEAR_LAND_WEATHER : this.landWx;
                m.accHit = Math.random() * 100 < hitPercent(m.key, wt, stats.dmgType === 'melee', wx);
                m.hussiteSecondaryHits = (m.key === 'hussite_wagon' || m.key === 'elite_hussite_wagon')
                    ? Array.from({ length: 5 }, () => Math.random() * 100 < 75 * wx.gun)
                    : undefined;
                // 攻击动作交替（主人 2026-08-11 拍板）：有冲锋组的兵种（象兵/弓骑）每轮出手翻转，
                // 在「攻击帧/冲锋帧」两套动作间轮播，丰富表现；无冲锋组的兵种不受影响。
                if (this.bank[m.key]?.sets.charge?.[m.f]?.length) m.atkFlip = !m.atkFlip;
                // 南宋火矛手充能喷火已移至下方近战出枪相位（m.ph >= 3），使喷火与刺枪动作严格对齐。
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
                    if (m.siegeW) this.playBattleSound('siege_launch', m.x, m.y);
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
                        if (!CASTER_TYPES.has(m.key) && this.rangedShotSecs.length < 256) this.rangedShotSecs.push(this.battleSec);
                        this.playBattleSound(
                            CASTER_TYPES.has(m.key)
                                ? 'monk_cast'
                                : proj === 'PROJ_GREEK_FIRE'
                                    ? 'flamethrower_fire'
                                    : 'arrow_fire',
                            m.x, m.y,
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
                        // 火枪弹丸从枪口前伸处出弹，与 spawnFirearmMuzzle 的 DE 枪口焰精准同源
                        const muzzleFwd = isFirearm && !towerFlight ? UNIT_PX * 0.55 : 0;
                        const shotX = muzzleFwd ? m.x + (ax / ad) * muzzleFwd : m.x;
                        const shotY = towerFlight
                            ? m.y
                            : (muzzleFwd ? m.y + (ay / ad) * muzzleFwd - UNIT_PX * 0.42 : m.y - muzzleLift);
                        const shotLen = muzzleFwd ? Math.max(16, ad - muzzleFwd) : ad;
                        const shotDur = exactSpeed ? shotLen / exactSpeed : baseDur + Math.random() * 0.05;
                        this.arrows.push({
                            x: shotX,
                            y: shotY,
                            dx: ndx, dy: ndy, len: shotLen,
                            t: 0, dur: shotDur, f: m.f,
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
            const target = 'sprite' in foe ? buildingDefense(foe) : this.statsFor(foe.key, foe.f, foe.hero === true);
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
            const dps = (primaryDamage + secondaryDamage) * heroRate * elevDmgMul * frenzyDmgMul / shooter.reload
                * this.waterDmgMul(m, foe, 'sprite' in foe);   // 半渡而击
            if ('sprite' in foe) {
                // 🔴 [2026-09-18 主人定·增加所有攻城武器只对建筑破坏力]
                //    目标为建筑时（城墙/城门），无论是否 wt.aoe，主目标均实打实扣血！
                if (!isRangedWeapon(shooter)) foe.atkNext++;   // 远程不计围攻人数（见 isRangedWeapon）
                if (dps > 0) hitBuilding.call(this, foe, dps * this.sideBonus[m.f] * gangMulBy(shooter, foe) * this.attritionMul() * dt);
                // 若同时为 aoe 单位且未在盲区内，对周围士兵照常执行溅射
                if (!tooClose && wt.aoe) this.splashFrom(m, foe, REACH, shooter, dt, heroRate);
            } else if (!tooClose && wt.aoe) {
                this.splashFrom(m, foe, REACH, shooter, dt, heroRate);
            } else {
                if (!isRangedWeapon(shooter)) foe.atkNext++;   // 远程不计围攻人数（见 isRangedWeapon）
                // DE accuracy：miss 的这一轮不打伤害（箭照飞、打空）
                if (dps > 0) {
                    if (!('sprite' in foe)) {
                        foe.hurtBy = m;
                        foe.hurtAt = this.battleSec;
                        if (!isRangedWeapon(shooter)) { foe.cutBy = m; foe.cutAt = this.battleSec; }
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
                        if (convertF !== undefined && !foe.hero && !foe.siegeW && !this.spawns[foe.lane]?.commander && this.casterTurns(foe)) {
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
                this.playBattleSound('siege_impact', foe.x, foe.y);
            } else if (!m.siegeW && keyStr.includes('elephant') && (stats.rng <= 65 || m.st === 2 || close) && !m.slashed && m.ph >= 3) {
                m.slashed = true;
                this.playBattleSound('elephant_attack', m.x, m.y);
            }
            if (isMeleeAttacking && !m.slashed && m.ph >= 3) {
                m.slashed = true;
                // 南宋火矛手（宋火铳）充能喷火：对齐近战刺枪命中相位，进战先喷 3 发短程火铳弹（30 秒充能）
                if (FIRE_LANCER_TYPES.has(m.key) && (m.chargeCd ?? 0) <= 0 && !('sprite' in foe)) {
                    m.chargeCd = FIRE_LANCER_CHARGE;
                    this.fireLanceVolley(m, foe);
                }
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
                    if (Math.random() < 0.5) this.playBattleSound('sword_clank', foe.x, foe.y);
                    else this.playBattleSound('siege_destroyed', foe.x, foe.y, 0.45);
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
            const slot = isGuard || rgSpot || flank ? null : this.laneSlotTarget(m, laneLeaders);
            // 🔴 [2026-10-27 主人令「玩家走士兵同一套逻辑」] 原 heroTrackMoving（10-25 玩家跟本方重心时的连续跟随口径）已删：
            //    玩家不再单独跟重心走，归队时走 laneSlotTarget 的 slot，与士兵同走 trackSlot。
            const trackSlot = !!slot || !!rgSpot || m.march || isGuard;
            // 🔴 [2026-10-31 主人令「战术模式中，玩家移动速度特别慢，请修复」]
            //    玩家本人的移速一律按**他自己这一身兵模的移速 × HERO_SPEED_MULT** 算。原来有两处把他按
            //    「所在出兵口的兵种移速」算（他自选的兵模不在军团编制里时会被绑到中军那一口，整场都跟着
            //    那一口的重步/象兵 24~38 走），列阵推进时还把身上的倍率除回去 ⇒ 玩家恒定和全场最慢的兵一个速度。
            //    归队照旧走 trackSlot 的 min(step, d)：槽位本身随队推进，所以跑快了只是尽快补到位，不会脱队乱跑。
            const normalSpd = stats.spd;
            // 脱战整队推进：普通队员不得超过本队最慢兵种；地形、坡度等原有修正照常保留。
            const formationSpd = laneStandby && !rgSpot ? laneFormationSpeeds.get(squadOf(m)) : undefined;
            // 散开后正奔着 450px 内的敌兵去（见 aimAtRaw ①）：骑兵同样冲锋；归队、列阵、整队待命不冲
            const charge = trackSlot || laneStandby || flank ? 1 : this.chargeMul(m, m.aimFoe, spdK);
            const walkSpd = (m.hero ? normalSpd : (formationSpd ?? normalSpd)) * charge;
            const step = (m.march ? normalSpd : walkSpd * spdK * this.uphillSpeedK(m.x, m.y, dx, dy)) * dt;
            // 归队、整队的人站定后，位子挪开 LANE_RESTART_EPS 才再起步；走着的跟到底，不留 1px 余量：
            // 领队趟水、爬坡或本来就慢时每帧走不到 1px，留了余量就是攒一帧走一帧，一顿一顿地抖（2026-12-26 逐帧查实）
            const arriveAt = (slot || rgSpot) && m.idlePose ? LANE_RESTART_EPS : slot || rgSpot || m.march ? 0.01 : trackSlot ? LANE_TRACK_EPS : Math.max(ARRIVE_EPS, step);
            if (stats.spd > 0 && d > arriveAt) {
                m.ph += dt * 8 * (charge - 1);   // 冲锋时马腿跟着加快（尾部照常 +8，这里补多出来的那份）
                const mv = trackSlot ? Math.min(step, d) : step;   // 跟随锚点/列阵推进/原位警戒归位：连续跟随，不迈整步
                // 跟槽位走的队员随领队，不各自绕；领队与自由行走的兵走涉水绕行
                const [wx, wy] = trackSlot ? [dx / d, dy / d] : this.wadeDir(m, dx / d, dy / d, d, dt);
                m.x += wx * mv;
                m.y += wy * mv;
                // 归队队员已靠近自身槽位（进入 <24px、维持 <36px）⇒ 朝向一律对齐领队，不看自己这几像素往哪挪。
                // 🔴 [2026-12-22 主人「重整阵型的时候，会颤抖」「不停的瞬间改变朝向」] 站在槽位前面等的兵只跟着领队横挪，每帧不到 1px：
                //    攒够 1px 挪一下（朝向按位移 → 侧着），下一帧又算站定（朝向对齐领队 → 朝前），两套朝向每 0.22 秒来回跳。
                //    现在走着、站着都只认领队的朝向；领队转向队员同帧跟转（不套受阻锁），所以也不会「队伍转了脸没转」（12-21 主人报的那条）。
                const leader = slot ? laneLeaders.get(squadOf(m)) : undefined;
                if (slot && leader && d < (m.dir === leader.dir ? 36 : 24)) {
                    this.commitManDir(m, leader.dir, dt, undefined, undefined, true);
                } else if (rgSpot && (d < 24 || (m.rg!.near && m.rg!.g.phase === 'forming'))) {
                    this.commitManDir(m, m.rg!.g.dir, dt, undefined, undefined, true);
                } else {
                    m.walked = true;
                }
            } else if (isGuard) {
                const uFwd = this.advanceVec[m.f];
                this.commitManDir(m, this.dir8(uFwd.x, uFwd.y), dt, undefined, undefined, true);
            } else if (rgSpot) {
                this.commitManDir(m, m.rg!.g.dir, dt, undefined, undefined, true);
            } else if (slot) {
                // 归队入列后朝向与领队保持一致
                const leader = laneLeaders.get(squadOf(m));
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
                || (isGuard && !sentry)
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

    /** 见 scene13/Scene13Corpses.ts */
    pushCorpse(m: WarMan): void { pushCorpse.call(this, m); }

    /** 见 scene13/Scene13Corpses.ts */
    takeCorpseSlot(f: 0 | 1): boolean { return takeCorpseSlot.call(this, f); }

    /** 见 scene13/Scene13Skills.ts */
    stepSkillKills(dt: number): void { stepSkillKills.call(this, dt); }

    /** 见 scene13/Scene13Corpses.ts */
    private stepCorpses(dt: number): void { stepCorpses.call(this, dt); }

    static readonly corpseBakeStampCache = new WeakMap<
        CanvasImageSource,
        [HTMLCanvasElement | undefined, HTMLCanvasElement | undefined, HTMLCanvasElement | undefined]
    >();

    /** 完整跑完的帧数，及巡查时上次看到的数、连续几次没动（见 frozenLooks） */
    private tickDone = 0;
    private tickSeen = -1;
    private tickStill = 0;

    /** 外面定时来看一眼：战斗连续几次没往前走（推演或绘制一直报错、或根本没人推）。按次数不按秒，页面切到后台一起变慢也不误判 */
    public frozenLooks(): number {
        if (this.tickDone !== this.tickSeen) { this.tickSeen = this.tickDone; this.tickStill = 0; }
        else this.tickStill++;
        return this.tickStill;
    }

    /** 晋级赛卡住收场：byTroops＝按剩余兵力判胜，否则这一场重赛 */
    public endFrozenBattle(byTroops: boolean): void {
        if (this.active && !this.over) this.forceResultByRatio(1, byTroops);
    }

    /** 慢动作累计落后真实时间多少毫秒，旗帜飘动按它一起放慢 */
    slowLagMs = 0;

    /** 每帧推进（GameAppLoop 场景激活分支调用；dt = 场景秒，已乘 SCENE13_TIME_SCALE） */
    /** 暂停战术推演时仍逐帧重绘：只让缩放/拖动等手动视角操作即时反映到画面，不推进任何战斗时间 */
    public renderPaused(): void {
        if (!this.active && !this.lingering) return;
        if (this.pending > 0 && !this.assetsReadyOnce && !this.useGroundGL) return;
        render.call(this);
    }

    public tick(dt: number): void {
        // 战术场最后一个兵的慢动作：只放慢战场，镜头照走真实时间
        const finale = this.finale;
        const rate = finale.rate, real = dt / GameConfig.COMBAT.SCENE13_TIME_SCALE;
        if (rate < 1) this.slowLagMs += (1 - rate) * real * 1000;
        if (import.meta.env.DEV) {
            const wall = performance.now();
            if (finale.slow && this.finaleWall) this.finaleGaps.push(wall - this.finaleWall);
            this.finaleWall = finale.slow ? wall : 0;
        }
        // 残局待命：战斗已结束、场景还没退（5 秒切换延迟）——继续跑，只是不打仗
        if (!this.active && this.lingering) {
            this.lingerStep(dt * rate);
            finale.update(this.men, this.troopPools, dt * rate, real, this.tacticalZoom);
            this.updateCamera(dt);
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
            //    连续 30 秒一张都没再到位（404/跨域/异常）才算卡死，强制判负退出，绝不永冻：
            //    按当前兵力比判（池+场上），守方（f=1）吃 0.85 城防/主场折扣。
            //    [2026-12-22] 加载慢但还在陆续到位就继续等：原来从开战起算满 30 秒就判，冷启动的晋级赛会被误判平局重赛。
            if (this.pendingStartedAt === 0 || this.pending !== this.pendingSeen) {
                this.pendingStartedAt = performance.now();
                this.pendingSeen = this.pending;
            }
            if (performance.now() - this.pendingStartedAt > 30000) {
                console.warn(`🏁 [Scene13War] 素材 30s 毫无进展（pending=${this.pending}），强制判负防死锁`);
                this.diagPush('assetTimeout', { pending: this.pending });
                this.forceResultByRatio(0.85);
            }
            this.tickDone++;   // 等素材另有上面 30 秒那道，不算卡住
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
        while (ran < (rate < 1 ? 1 : this.battleSpeed) && this.active && !this.over && (ran === 0 || performance.now() < budgetEnd)) {
            this.step(dt * rate);
            ran++;
        }
        this.effSpeed = Math.max(1, ran);
        finale.update(this.men, this.troopPools, dt * rate * ran, real, this.tacticalZoom);
        this.updateCamera(dt);
        if (import.meta.env.DEV) {
            const t1 = performance.now();
            this.phaseMark('tail');
            render.call(this);
            const t2 = performance.now();
            const stepMs = t1 - t0, renderMs = t2 - t1;
            PerformanceMonitor.getInstance().noteBattleSplit(stepMs, renderMs);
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
                    men: this.men.length, corpses: this.corpses.length + this.corpseGround.count,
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
        this.tickDone++;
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
    drawOneFlag(ctx: CanvasRenderingContext2D, x: number, y: number, f: 0 | 1, tick: number, std = false): void {
        const faction = this.paintFaction(f);
        if (std) LegionFlagDrawer.drawStandard(ctx, { x, y }, tick, faction, this.flagYear);   // 主将队的将旗是竖幡
        else LegionFlagDrawer.drawFlag(ctx, { x, y }, 5, FLAG_SCALE, tick, faction, this.flagYear, FLAG_POLE_RATIO, FLAG_POLE_LIFT);
    }
    /** 旗杆，与 drawOneFlag 成对用 */
    drawOnePole(ctx: CanvasRenderingContext2D, x: number, y: number, f: 0 | 1, std = false): void {
        const faction = this.paintFaction(f);
        if (std) LegionFlagDrawer.drawStandardPole(ctx, { x, y }, faction);
        else LegionFlagDrawer.drawPole(ctx, { x, y }, FLAG_SCALE, faction, FLAG_POLE_RATIO, FLAG_POLE_LIFT);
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
