import * as L from 'leaflet';
import { REGION_TO_DE_STYLE, resolveCityDeBuildingStyle } from './cityDeStyle';
import { legacyFenceClip, smallCityUsesStoneWall, DE_PALISADE_ANCHORS, DE_DARK_PALISADE_ANCHORS, DE_ARCHAIC_PALISADE_ANCHORS, DE_FENCE_ANCHORS, DE_STONE_ANCHORS_BY_STYLE, DE_FORTIFIED_ANCHORS_BY_STYLE, shouldUseStoneWall, deHashString, STYLE_TO_STOCKADE_FENCE, STOCKADE_FENCE_SETS, getStockadeFenceSetByStyle, getSmallCityPalisadeAnchors, normalizeStockadeCorner, buildStockadeCurveRing, stockadeCurveShape,
    // 🔴 [2026-10-02] 六形制的几何**全部收进共享模块**（围栏编辑器也要用同一份）：直边三款从这里 import 回来，
    //     本地不再留副本 —— 名字保持原样（alias），调用点一个字不用改。
    buildRingWallAndGate as computePalisadeWallAndGate, buildStockadeRectRing as computeCorralRectWall, buildStockadeTrapezoidRing as computeCorralTrapezoidWall, buildStockadeShapeRing,
    // 🔴 [2026-10-02 主人令「弧形三种只许配木栏篱笆」] 形制按材质落定，只许调这两个
    STOCKADE_SHAPE_KEYS, resolveStockadeShapeByFence,
    // 🔴 [2026-10-03 主人令「改为 9 个」] 城寨院内建筑位三张表**只此一份**（游戏与评估页共用）
    RECT_STOCKADE_SLOTS, OVAL_STOCKADE_SLOTS, TRAPEZOID_STOCKADE_SLOTS,
    // 🔴 [M4 件表版 · 2026-10-11 主人令「按文档顺序先做①件表版」] 险要/大城的两个围墙函数与件类型
    //     **搬进共享模块**（纯搬迁、一字未改）：战术侧要直接调真函数、不许复刻一份；
    //     名字保持原样（无 alias）⇒ 本文件里的调用点一个字不用改。
    computeRectWall, computeFortifiedWallAndGate, buildFortifiedRectRingOnGrid, buildCornerGateRectRingOnGrid, PASS_SQUARE_RINGS,
    type PalisadeGridPiece } from './cityWallShared';
// 🔴 [2026-10-02 主人令「自助编辑器」] 玩家在围栏编辑器里存盘的样式（自动生成的数据文件）
import { pickStockadeWallStyleByCategory, stockadeFenceCtx } from '../data/stockadeWallStyleLookup';
export { REGION_TO_DE_STYLE, resolveCityDeBuildingStyle };
import { perfDoctor } from '../debug/PerfDoctor';
import { GameMap } from '../map/GameMap';
import { City, CityType } from '../types/core';
import { FactionManager } from '../world/FactionManager';
import { GridSystem } from '../systems/GridSystem';
import { OrientationSystem } from '../core/OrientationSystem';
// import { GameConfig } from '../config/GameConfig';
import { getCityRegion, type RegionType } from './RegionSystem';
import { resolveCastleAsset } from '../config/deCastleAssets';
import { DE_SPRITE_ANCHOR, DE_SPRITE_BOX_W } from './battlefield/deSpriteSizes';
import { DE_BUILDING_FOOTPRINT } from '../data/battlefield/deBuildingFootprint';
import { FORT_RING_CENTER, tournamentFortBuildings } from './tournamentFortLayout';
import { SIEGE_CITY_SEG, applySiegeModBuildings, resolveSiegeCastle, resolveSiegeModPrefix, siegeCityPlan, type PlanBuilding, type PlanProp, type SiegeCityPlan } from './siegeCityPlans';
import { siegeTownPlan } from './siegeTownPlans';
import { siegeBigPlan } from './siegeBigPlans';
import { siegeMediumPlan } from './siegeMediumPlans';
import { siegePassBuildings } from './siegePassPlan';
import { siegeGatePlan } from './siegeGatePlan';
import { GATE_SEG, passGateOf } from './passGate';
import { garrisonPlan, GREAT_TOWER_SCALE } from './siegeGarrison';
import { bridgePieceSequence, type BridgeFamily } from '../ui/scene13/Scene13SuburbanRoads';
import { GAIA_BRIDGE_SPRITE_META } from '../ui/scene13/Scene13DeCampaignLoader';
import { STRATEGIC_CITY_BUILDING_SCALE, strategicZoomScale } from '../map/strategicSpriteScale';
import { nearestCityCulture, paintedCityKey, paintedCityLook, type PaintedCitySource } from '../map/paintedCities';
import { BATTLEFIELDS } from '../data/Battlefields';
import { CITY_WONDER_ASSETS } from '../data/CityWonders';
import { getWonderGateYear, isWonderFounded } from '../data/wonderFoundedYears';
import { roadRegistry } from '../roads/RoadRegistry';
import { CityAssetManager } from '../assets/CityAssetManager';
// [PERF] Import Territory Worker
import TerritoryWorker from '../workers/TerritoryWorker?worker';
import { TerritoryRequest, TerritoryResponse } from '../workers/TerritoryWorker';
import {
    assignHexesSubset,
    buildCityCoreIndex,
    computeAffectedCityIds,
    computeClaimsForCity,
} from './territory/TerritoryClaimEngine';
import {
    collectGroupKeysForFactions,
    hexOwnershipToFactionHexes,
} from './territory/TerritoryRenderPatch';
import { applyFlagClass, resolveCityFlagClass } from './territory/TerritoryFlagClass';
import { isBlankRebelFaction } from '../data/RebelFaction';
import { isFactionIdle } from '../data/eraFactionDisplay';
import {
    getCityImageContainerClass,
    scheduleCityMarkerTerrainSample,
} from './city-marker/CityMarkerTerrain';
import {
    CITY_MARKER_BUILDING_CLASS,
    CITY_MARKER_SIZE_BIG_CLASS,
    getCityMarkerSizeClass,
} from '../config/city-marker-tokens';
import { PerformanceMonitor } from '../debug/PerformanceMonitor';
import { startCityFlagWave } from '../ui/CityFlagWave';
import { startCityImgFlatten } from '../ui/CityImgFlatten';
import {
    isMacroMapZoom,
    MACRO_HIDDEN_INFRA_PANES,
} from '../config/StrategicView';

// ── [2026-08-26 实验] 小城 DE 建筑组合（中间磨坊 + 等轴椭圆 Y-Sorting 环绕）──
// 确定性随机（以 cityId 为种子，重渲染不闪烁）
// 🔴 [2026-10-02] `deHashString` 已移入 `./cityWallShared`（城寨栅栏材质要战略/战术/评估页三处同一个种子），
//    本文件改为 import，**不再自己留一份**。
function deMulberry32(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * 🔴 [2026-10-13 主人定「每个据点，每局一次，然后就固定好。战略和战术一致。这样最真实。」]
 * 城内 9 建筑的布局随机源：**每局一次 + 局内固定**。
 *
 * 口径（三句话）：
 *   ① **每开一局**（页面加载／新对局）→ 生成一个全新的「局种子」；
 *   ② 每座城的布局 = `deMulberry32(hash(cityId + '|' + 该局种子))` —— 同局内**恒定**：
 *      战略地图反复重绘、缩放、进战术再回来，都是同一套布局（不会跳、不会闪）；
 *   ③ 战略地图与战术模式取同一颗局种子；布局各用各的（战略地图小图，战术攻城战见 siege*Plan*.ts）。
 *
 * ⚠️ 为什么不能直接用 `Math.random()`：战略地图会随缩放重绘，第二次调用就会换一套，
 *    建筑会在玩家眼前跳动；且与战术侧的调用时机不同 ⇒ 两边对不上。
 * ⚠️ 为什么不能只用 `hash(cityId)`（旧口径）：那样同一座城**永远**是同一个布局，
 *    跨局也不会变。现在改成 `cityId + 局种子`，两个诉求同时满足。
 */
let _citySessionSeed: number | null = null;
const _citySeedCache = new Map<string, number>();
/** 🔴 [2026-10-20 主人令「所有城池，九建筑和防御塔朝向一律随机」]
 *  利用 32 位 Murmur3 avalanche 雪崩算法对每栋建筑与防御塔独立哈希，确保每栋建筑与每座防御塔各 50% 真正均匀随机朝向 */
export function cityBuildingFlip(cityId: string, itemKey: string): boolean {
    if (_citySessionSeed === null) _citySessionSeed = Math.floor(Math.random() * 0xFFFFFFFF);
    let h = deHashString(`${cityId}|${_citySessionSeed}|orient|${itemKey}`);
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
    return (h & 1) === 1;
}

function cityRnd(cityId: string): () => number {
    // 本局种子：只在**第一次**取用时生成一次（Math.random 全局只掷一回），此后整局不变
    if (_citySessionSeed === null) _citySessionSeed = Math.floor(Math.random() * 0xFFFFFFFF);
    let s = _citySeedCache.get(cityId);
    if (s === undefined) {
        s = deHashString(String(cityId) + '|' + _citySessionSeed);
        _citySeedCache.set(cityId, s);
    }
    return deMulberry32(s);
}
// 实验白名单：先只对特诺奇提特兰（阿兹特克 MESO）做小城组合渲染

// 各类建筑在据点内的相对占地尺寸比例（2026-08-26 主人定「建筑大小尽量一致」：统一 0.40，塔细高略小 0.36，城镇中心稍大 0.42）
const DE_BUILDING_SCALES: Record<string, number> = {
    MILL: 0.40,
    HOUSE: 0.40,
    BARRACKS: 0.40,
    ARCHERY_RANGE: 0.40,
    BLACKSMITH: 0.40,
    MARKET: 0.40,
    TOWER: 0.36,
    TOWN_CENTER: 0.42,
    STABLE: 0.40,
    SIEGE_WORKSHOP: 0.40,
    UNIVERSITY: 0.40,
    MONASTERY: 0.40,
    CASTLE: 0.50,  // 城堡（险要核心地标，比普通建筑大）
};

// 9 种建筑类型全部扇区随机散布（主人 2026-08-26 定「战略战术统一 9 建筑」：磨坊/民居/兵营/铁匠铺/靶场/瞭望箭塔/城镇中心/马厩/市场）
const DE_SMALL_CITY_POOL = ['MILL', 'HOUSE', 'HOUSE', 'BARRACKS', 'BLACKSMITH', 'ARCHERY_RANGE', 'TOWN_CENTER', 'STABLE', 'MARKET'];

// 城寨建筑池（15 种：定居点 / 棚屋 A~G / 哨站 / 强化哨站 / 黑暗时代房屋 / 黑暗时代磨坊 / 黑暗时代兵营 / 黑暗时代定居点 / 黑暗时代部落中心，随机取 9 种，2026-10-01 主人定）
// 🔴 [2026-10-19 主人令] 通用池移除蒙古包 A~D：非草原文明城寨不得随机出帐篷；蒙古包只给草原文明（蒙古/鲜卑/匈人/库曼等）。
const DE_STOCKADE_BUILDING_POOL = [
    'SETTLEMENT',
    'HUT_A', 'HUT_B', 'HUT_C', 'HUT_D', 'HUT_E', 'HUT_F', 'HUT_G',
    'DARK_HOUSE_AGE1', 'DARK_MILL_AGE1',
    'DARK_BARRACKS_AGE1', 'DARK_SETTLEMENT_AGE1', 'DARK_TOWN_CENTER_AGE1',
];

const DE_STOCKADE_SCALES: Record<string, number> = {
    SETTLEMENT: 0.34,
    HUT_A: 0.25, HUT_B: 0.25, HUT_C: 0.26, HUT_D: 0.25, HUT_E: 0.25, HUT_F: 0.25, HUT_G: 0.25,
    YURT_A: 0.25, YURT_B: 0.25, YURT_C: 0.25, YURT_D: 0.25,
    OUTPOST: 0.26, FORTIFIED_OUTPOST: 0.26,
    CAMP_BARRACKS: 0.30, CAMP_ARCHERY_RANGE: 0.30, CAMP_STABLE: 0.30, GREEK_WAR_TENT: 0.26,
    DARK_HOUSE_AGE1: 0.26, DARK_MILL_AGE1: 0.30,
    DARK_BARRACKS_AGE1: 0.32, DARK_SETTLEMENT_AGE1: 0.34, DARK_TOWN_CENTER_AGE1: 0.36,
};

/** 69 文化专属地标特征件集合（用于小城 & 中城环周点缀，打破 16 基础风格同质化） */
const CULTURAL_LANDMARK_SET = new Set<string>([
    'SCEN_TORII_GATE',
    'SCEN_PAGODA_A', 'SCEN_PAGODA_B', 'SCEN_PAGODA_C', 'SCEN_PAGODA_D', 'SCEN_PAGODA_E',
    'SANCHI_STUPA', 'SCEN_REKHADEUL_TEMPLE', 'SCEN_BUDDHA_STATUE', 'PAGAN_SHRINE',
    'AMPHITHEATRE', 'ARCH_OF_CONSTANTINE', 'SCEN_ARCHAIC_THOLOS', 'SCEN_HERO_SHRINE',
    'SCEN_STATUE_ALEXANDER', 'SCEN_STATUE_ARES_MARBLE', 'SCEN_STATUE_GREEK_HERO',
    'FOLWARK', 'WOODEN_FORT', 'QUIMPER_CATHEDRAL', 'SCEN_AACHEN_CATHEDRAL',
    'SCEN_HALL_OF_HEROES', 'POENARI_CASTLE', 'MINARET_OF_JAM', 'SCEN_FIRE_SHRINE',
    'SCEN_SANKORE_MADRASAH', 'SCEN_DOME_OF_THE_ROCK', 'GOL_GUMBAZ', 'SCEN_CUSHITE_PYRAMIDS',
    'SCEN_ANDEAN_RUINS',
]);

/** 城寨营地古典行军帐（GREEK_WAR_TENT）按 69 文化分配给古典地中海与波斯系 */
const CLASSICAL_WAR_TENT_STYLES = new Set<string>([
    'GREECE', 'ATHENIANS', 'SPARTANS', 'MACEDONIAN', 'THRACIAN', 'ROMA', 'PERSIAN', 'SASANIAN',
]);

/** 69 建筑风格 → 文化地标池（按据点哈希固定抽取 1 座混入小城/中城外环）
 *  键必须是 `cityWallShared.STOCKADE_FENCE_OPTIONS` 里的真实风格键；写错的键不会报错、只会静默不生效。 */
const CULTURAL_LANDMARK_BY_STYLE: Record<string, readonly string[]> = {
    // 东亚
    JAPAN: ['SCEN_TORII_GATE'],
    // SCEN_PAGODA_A／B／C 是巴厘岛的茅草重檐塔，只给马来；SCEN_HALL_OF_HEROES 是盘龙的中式楼阁，只给中原
    CENTRAL: ['SCEN_PAGODA_D', 'SCEN_PAGODA_E', 'SCEN_HALL_OF_HEROES'],
    WEI: ['SCEN_PAGODA_D', 'SCEN_PAGODA_E', 'SCEN_HALL_OF_HEROES'],
    JIANGNAN: ['SCEN_PAGODA_D', 'SCEN_PAGODA_E'],
    HUGUANG: ['SCEN_PAGODA_D', 'SCEN_PAGODA_E'],
    BASHU: ['SCEN_PAGODA_D', 'SCEN_BUDDHA_STATUE'],
    NORTHEAST: ['SCEN_PAGODA_E'],
    KOREA: ['SCEN_PAGODA_E', 'SCEN_BUDDHA_STATUE'],
    VIETNAMESE: ['SCEN_PAGODA_D', 'SCEN_BUDDHA_STATUE'],
    // 青藏、河西与西域
    // 🔴 [2026-11-09 主人「还是保留佛像吧」] 西藏只留大佛：坐佛各地通用，石狮也近藏地雪狮护法；
    //   汉式楼阁木塔（SCEN_PAGODA_E）藏地没有这种形制，不放。素材库没有藏式佛塔/寺院（唯一藏式的 TIBET_CASTLE_AGE3 已是城心城堡）。
    TIBET: ['SCEN_BUDDHA_STATUE'],
    HEXI: ['SCEN_PAGODA_E', 'SCEN_BUDDHA_STATUE'],
    WESTERN: ['SCEN_BUDDHA_STATUE', 'MINARET_OF_JAM'],
    // 东南亚
    // PAGAN_SHRINE 是波罗的海的神树圣所，与蒲甘无关，归立陶宛
    BURMESE: ['SCEN_BUDDHA_STATUE'],
    KHMER: ['SCEN_REKHADEUL_TEMPLE'],
    MALAY: ['SCEN_PAGODA_A', 'SCEN_PAGODA_B', 'SCEN_PAGODA_C'],
    // 南亚
    INDIA: ['SANCHI_STUPA', 'SCEN_REKHADEUL_TEMPLE'],
    GURJARAS: ['SCEN_REKHADEUL_TEMPLE', 'SANCHI_STUPA'],
    BENGALIS: ['SANCHI_STUPA', 'SCEN_REKHADEUL_TEMPLE'],
    MUGHAL: ['GOL_GUMBAZ', 'MINARET_OF_JAM'],
    PURU: ['SANCHI_STUPA', 'SCEN_BUDDHA_STATUE'],
    // 波斯、中亚与西亚
    PERSIAN: ['SCEN_FIRE_SHRINE', 'MINARET_OF_JAM'],
    SASANIAN: ['SCEN_FIRE_SHRINE'],
    CENTRAL_ASIA: ['MINARET_OF_JAM'],
    ORIE: ['SCEN_DOME_OF_THE_ROCK', 'MINARET_OF_JAM'],
    // 埃及、巴比伦没有合适的小件：带翼的斯芬克斯是希腊的，卡纳克、伊什塔尔门是名城的奇观
    TURKS: ['MINARET_OF_JAM', 'SCEN_DOME_OF_THE_ROCK'],
    // 非洲
    ETHIOPIANS: ['SCEN_CUSHITE_PYRAMIDS'],
    BERBER: ['SCEN_SANKORE_MADRASAH', 'AMPHITHEATRE'],
    AFRICA: ['SCEN_SANKORE_MADRASAH'],
    // 古典地中海、伊比利亚与高加索
    GREECE: ['SCEN_ARCHAIC_THOLOS', 'SCEN_HERO_SHRINE', 'SCEN_STATUE_GREEK_HERO'],
    ATHENIANS: ['SCEN_ARCHAIC_THOLOS', 'SCEN_HERO_SHRINE', 'SCEN_STATUE_GREEK_HERO'],
    SPARTANS: ['SCEN_STATUE_ARES_MARBLE', 'SCEN_HERO_SHRINE'],
    MACEDONIAN: ['SCEN_STATUE_ALEXANDER', 'SCEN_ARCHAIC_THOLOS'],
    THRACIAN: ['SCEN_HERO_SHRINE', 'SCEN_STATUE_ARES_MARBLE'],
    // 🔴 [2026-11-09 主人「凯旋门有点多」] 凯旋门只留罗马、意大利（原还有拜占庭/西西里/格鲁吉亚/亚美尼亚/保加利亚，21 城→10 城）
    ROMA: ['AMPHITHEATRE', 'ARCH_OF_CONSTANTINE'],
    BYZANTINE: ['AMPHITHEATRE'],
    LATIN: ['AMPHITHEATRE', 'ARCH_OF_CONSTANTINE'],
    SICILIANS: ['AMPHITHEATRE'],
    SPANISH: ['AMPHITHEATRE', 'QUIMPER_CATHEDRAL'],
    PORTUGUESE: ['AMPHITHEATRE', 'QUIMPER_CATHEDRAL'],
    GEORGIANS: ['POENARI_CASTLE'],
    ARMENIANS: ['SCEN_ARCHAIC_THOLOS'],
    // 西欧、中欧、北欧与东欧
    FRANKS: ['QUIMPER_CATHEDRAL'],
    BURGUNDIANS: ['QUIMPER_CATHEDRAL', 'SCEN_AACHEN_CATHEDRAL'],
    BRITONS: ['QUIMPER_CATHEDRAL'],
    CELTS: ['QUIMPER_CATHEDRAL'],
    GERMANIC: ['SCEN_AACHEN_CATHEDRAL'],
    SAXONS: ['SCEN_AACHEN_CATHEDRAL'],
    BOHEMIANS: ['SCEN_AACHEN_CATHEDRAL', 'POENARI_CASTLE'],
    VIKINGS: ['WOODEN_FORT'],
    DANES: ['WOODEN_FORT'],
    GOTHS: ['POENARI_CASTLE'],
    POLES: ['FOLWARK'],
    LITHUANIANS: ['FOLWARK', 'WOODEN_FORT', 'PAGAN_SHRINE'],
    SLAVIC: ['WOODEN_FORT', 'POENARI_CASTLE'],
    VARANGIANS: ['WOODEN_FORT'],
    MAGYAR: ['POENARI_CASTLE', 'FOLWARK'],
    BULGARIANS: ['POENARI_CASTLE'],
    // 美洲
    AMERICA: ['QUIMPER_CATHEDRAL'],
    MAYANS: ['SCEN_ANDEAN_RUINS'],
    INCA: ['SCEN_ANDEAN_RUINS'],
    MUISCA: ['SCEN_ANDEAN_RUINS'],
    MAPUCHE: ['WOODEN_FORT'],
    TUPI: ['WOODEN_FORT'],
};

function pickCityCulturalLandmark(cityId: string, buildingStyle?: string, battleYear = getWonderGateYear(), tactical = false): string | null {
    if (!buildingStyle) return null;
    const list = CULTURAL_LANDMARK_BY_STYLE[buildingStyle];
    if (!list || list.length === 0) return null;
    const idx = deHashString(cityId + '|cultural_landmark') % list.length;
    const landmark = list[idx];
    if (tactical && CITY_WONDER_ASSETS.has(landmark)) return null;
    if (cityId === 'city_malisi' && battleYear !== null && battleYear >= -325 && !isWonderFounded(landmark, battleYear)) return null;
    return landmark;
}

/* 🔴 [2026-10-03 主人令「改为 9 个」] 城寨「院内建筑位」三张表**已搬到共享模块**
 *   （`cityWallShared.ts`：`RECT_/OVAL_/TRAPEZOID_STOCKADE_SLOTS`）——游戏与评估页 `public/_citytest.html`
 *   原来各留一份，改椭圆栋数时评估页没跟着改、两边漂移（评估页仍画 7 栋）。
 *   旧椭圆表是「中 1 ＋ 环周 6 ＝ 7 栋」，现为「中 1 ＋ 前后两排各 4 ＝ **9 栋**」。 */

// 中城城堡时代建筑池（12 种，随机取 9：磨坊/民居/兵营/铁匠铺/靶场/警戒箭塔/城镇中心/马厩/市场 + 攻城武器厂/大学/修道院）
const DE_MEDIUM_CITY_POOL = ['MILL', 'HOUSE', 'BARRACKS', 'BLACKSMITH', 'ARCHERY_RANGE', 'TOWN_CENTER', 'STABLE', 'MARKET', 'SIEGE_WORKSHOP', 'UNIVERSITY', 'MONASTERY'];

// 大城帝国时代建筑池（11 种；[2026-08-27 主人定「大城必有帝国 AGE4」] 城镇中心/市场/大学 3 种 AGE4 必有，
//   城镇中心固定居中、市场/大学分布周围，其余 8 种 AGE3 随机取 6 补足周8 —— 对齐战术 SIEGE_IMPERIAL_BUILDINGS）
const DE_IMPERIAL_CITY_POOL: Array<[string, string]> = [
    ['TOWN_CENTER', 'AGE4'],
    ['MARKET', 'AGE4'],
    ['UNIVERSITY', 'AGE4'],
    ['HOUSE', 'AGE3'],
    ['BARRACKS', 'AGE3'],
    ['ARCHERY_RANGE', 'AGE3'],
    ['STABLE', 'AGE3'],
    ['BLACKSMITH', 'AGE3'],
    ['MILL', 'AGE3'],
    ['MONASTERY', 'AGE3'],
    ['SIEGE_WORKSHOP', 'AGE3'],

];

/** 🔴 [2026-10-18 主人定「漠北的应该是漠南的。真实的漠北 9 建筑都是蒙古包。」＋「中间的城堡换成蒙古包」]
 *  · 漠北（buildingStyle === 'MONGOL'）：大/中/小城/城寨/关隘的 9 栋城内建筑**全是蒙古包**
 *    （`YURT_E~L` 八种各一 ＋ 1 个重复包；城心也是包，不再放王帐城堡）。
 *  · 原先「文明建筑池里随机掺 8 个蒙古包」那套（2026-09-16 二级蒙古口径）**改归漠南（XIANBEI）** ——
 *    漠南鲜卑与漠北蒙古同为草原文化，但漠南有定居/汉式建筑混居；漠北是纯毡帐营地。
 *  · 蒙古包目录名**没有风格前缀**（是 `YURT_E`，不是 `ASIA_YURT_E_AGE2`）→ 取图必须走特例，
 *    与城寨池里的 `YURT_A~D` 同一套写法。 */
const MONGOL_CITY_YURTS = ['YURT_E', 'YURT_F', 'YURT_G', 'YURT_H', 'YURT_I', 'YURT_J', 'YURT_K', 'YURT_L'];
/** 漠北 9 栋全是蒙古包：8 种各一 ＋ 1 个重复（资产只有 YURT_E~L 八种，凑满 9 位） */
const MOBEI_YURT_RING_NINE: readonly string[] = [...MONGOL_CITY_YURTS, MONGOL_CITY_YURTS[0]];
/** 🔴 [2026-10-19 主人令] 漠北固定城镇是半游牧半定居（固定建筑 + 毡帐营地），不能全蒙古包：
 *  哈拉和林、卜古罕城、库伦、科布多、买卖城、乌城、巴拉斯城 → 9 栋各一半（4 DE 建筑 + 5 蒙古包）。
 *  曲雕阿兰（克鲁伦河牙帐营地）等纯营寨仍全蒙古包；博尔巴任无毡帐营地（回鹘固定城寨）→ 建筑风格 ASIA。 */
const MOBEI_HALF_YURT_CITIES = new Set([
    'city_karakorum', 'city_woluduobali',
    'city_kulun', 'city_kobdo', 'city_merkit', 'city_wuliyasutai', 'city_kerulen',
]);
const isMobeiHalfYurtCity = (cityId?: string): boolean => !!cityId && MOBEI_HALF_YURT_CITIES.has(cityId);
/** 半蒙古包池：4 栋 DE 建筑 + 5 栋蒙古包（随机洗牌） */
function mixHalfYurtPool(dePool: readonly string[], rnd: () => number): string[] {
    const de = [...dePool];
    const y = [...MONGOL_CITY_YURTS];
    for (let i = de.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [de[i], de[j]] = [de[j], de[i]]; }
    for (let i = y.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [y[i], y[j]] = [y[j], y[i]]; }
    return [...de.slice(0, 4), ...y.slice(0, 5)];
}
/** 🔴 [2026-09-18 主人定]「漠北蒙古的城寨的 9 建筑要和小城的 9 建筑一致，都是蒙古包」。
 *  与毡帐营地（buildYurtCampHtml）同一套 9 件：8 蒙古包 + 1 亚洲瞭望塔。
 *  ⚠️ 现在只留给旧的 `style === 'YURT'` 分支；漠北（MONGOL）已改走「9 栋全蒙古包」，见 MOBEI_YURT_RING_NINE。 */
const YURT_STOCKADE_NINE = [...MONGOL_CITY_YURTS, 'ASIA_TOWER_AGE2'];
const MONGOL_YURT_SCALE = 0.30;
const isYurtItem = (b: string): boolean => b.startsWith('YURT_');
/** 漠北（MONGOL）：9 栋全是蒙古包（城心也是包），城内地基是草地 */
export const isMobeiStyle = (buildingStyle?: string): boolean => buildingStyle === 'MONGOL';
/** 漠南（XIANBEI）：文明建筑池里随机掺蒙古包（2026-09-16 原口径写在漠北名下，2026-10-18 主人纠正后归漠南） */
const isMunanStyle = (buildingStyle?: string): boolean => buildingStyle === 'XIANBEI';
/** 🔴 [2026-10-19 主人令] 漠南鲜卑、匈人、库曼：1500 年前仍用蒙古包 ⇒ 小城 9 栋也各一半（4 DE + 5 蒙古包）。
 *  马扎尔定居后（10 世纪后）不再用蒙古包；鞑靼（CENTRAL_ASIA）是中亚定居绿洲城市，不用蒙古包（2026-10-19 修复）。 */
const STEPPE_SMALL_CITY_MIX = new Set(['XIANBEI', 'HUNS', 'CUMAN']);
/** 🔴 [2026-10-19 主人令] 漠南鲜卑、匈人、库曼的**城寨**：9 栋建筑与蒙古包各一半（4 DE 建筑 + 5 蒙古包）。
 *  鞑靼（CENTRAL_ASIA）是中亚定居绿洲城市，城寨也不配蒙古包。 */
const STEPPE_STOCKADE_MIX = new Set(['XIANBEI', 'HUNS', 'CUMAN']);
/** 🔴 [2026-10-18 主人定「把漠北城内地基换成草地」] 漠北城内地面改用草原草地 `gr7`（DE 蒙古草原纯枯草，与塞外草原主题 `palaearctic_asia_steppe` 的 baseTerrain 同源），
 *  不再铺 sr2（草地+碎石）/ rd1·rd2（石板/砖石）那套城内地基。 */
const MOBEI_GROUND_TILE = 'gr7';
const cityGroundTile = (buildingStyle: string | undefined, normal: string): string =>
    isMobeiStyle(buildingStyle) ? MOBEI_GROUND_TILE : normal;
/** 判断建筑名是否已是 SUCAI_BUILDING 下的完整目录名（蒙古包/棚屋/营寨/文化地标/已带时代后缀） */
function isRawBuildingDir(b: string): boolean {
    return b.startsWith('YURT_')
        || b.startsWith('HUT_')
        || b.startsWith('DARK_')
        || b.startsWith('CAMP_')
        || b.startsWith('SCEN_')
        || b.includes('_WONDER_')
        || b === 'SETTLEMENT'
        || b === 'OUTPOST'
        || b === 'FORTIFIED_OUTPOST'
        || b === 'GREEK_WAR_TENT'
        || CULTURAL_LANDMARK_SET.has(b)
        || /_AGE[1234](?:_(?:ATTACKUP|BOTHUP|DEFENSEUP))?$/.test(b);
}
/** 城池内单栋建筑的取图路径（蒙古包/棚屋/文化地标类无风格前缀） */
function cityBuildingSrc(style: string, b: string, age: string): string {
    return isRawBuildingDir(b) ? `/SUCAI_BUILDING/${b}/preview.png` : `/SUCAI_BUILDING/${style}_${b}_${age}/preview.png`;
}
/** 城池内单栋建筑的相对尺寸（蒙古包按 MONGOL_YURT_SCALE） */
function cityBuildingScale(b: string, fallback: number): number {
    return isYurtItem(b) ? MONGOL_YURT_SCALE : (DE_BUILDING_SCALES[b] || fallback);
}
/** 战略地图据点内单栋建筑统一按 DE 原生框宽 × STRATEGIC_CITY_BUILDING_SCALE（0.10，放大 4 倍后即 0.40）；
 *  文化专属地标特征件框宽夹在 [220, 320]，使小型祭坛/鸟居清晰可见、大型圣堂/佛塔不越出城墙。 */
function strategicCityBldgWidthFromSrc(src: string, fallbackPx: number): number {
    const m = /\/SUCAI_BUILDING\/([^/]+)\/preview\.png/.exec(src);
    const dir = m ? m[1] : undefined;
    const rawBoxW = dir ? DE_SPRITE_BOX_W[dir] : undefined;
    if (!rawBoxW) return fallbackPx;
    const boxW = (dir && CULTURAL_LANDMARK_SET.has(dir))
        ? Math.max(220, Math.min(320, rawBoxW))
        : rawBoxW;
    return boxW * STRATEGIC_CITY_BUILDING_SCALE;
}

/**
 * 🔴 [2026-10-11 主人令「你先把所有都改为1.0」＋「DE 这么设定，一定是设计好的」] **战术侧专用**的 DE 原生尺寸表。
 *
 * 战略地图的件表尺寸是**压缩值**（`DE_BUILDING_SCALES` 清一色 0.40/0.36/0.42，为一屏看清一城）；
 * 战术攻城战要 DE 原生像素（1.0）。两者共用 `buildCityStackInnerHtml`，传了这张表就走攻城布局、按素材原生像素逐类定宽；
 * **不传就是战略地图**。键：`AGE2:HOUSE` / `AGE3:MARKET`（也接受裸名，两代通用）。
 */
export interface CityNativeSizes {
    widths: Record<string, number>;
    battleYear?: number | null;
    castleW?: number;
    /** 墙体/城门/城垛**逐件**的 DE 原生框宽（键＝素材目录名，如 `WEST_WALL_POST`）。
     *  🔴 墙、门、垛三者的素材框宽各不相同（107 / 307 / 163），按同一个 widthFactor 画必然有两个偏小。 */
    spriteW?: Record<string, number>;
}

/** 取某建筑的原生宽：先 AGE 前缀，再裸名 */
function nativeW(native: CityNativeSizes | undefined, name: string, age: 'AGE2' | 'AGE3' | 'AGE4' | string): number | null {
    if (!native || !native.widths) return null;
    return native.widths[`${age}:${name}`] ?? native.widths[name] ?? null;
}

// ── [2026-08-26 第三步] 文化区 → DE 建筑风格（所有小城/关隘/中城按文化套用）──
// 主人定：中国8区/日本/朝鲜/东北→ASIA；西藏→INDI；草原→YURT(蒙古包，参照战斗模式)。
// 其余按 cities_v2.ts 实际城市构成 + CityWonders 奇观锚定真实文明（2026-08-27 修正）：
//   WEST_ASIA(安纳托利亚/两河流域=苏美尔/亚述/赫梯/巴比伦/罗姆/奥斯曼)→ORIE(近东)；
//   CENTRAL_ASIA(波斯/塞尔柱/花拉子模/帖木儿)→CEAS(鞑靼/中亚草原，2026-08-30 主人改：西域套鞑靼·赫拉特城堡风格)；BERBER(柏柏尔)→ORIE(北非)；
//   EAST(哥特/维京/匈人/条顿)→EAST 套装；ANDE(马普切/穆伊斯卡/图皮)→ANDE 套装；
//   (拜占庭已迁 LATIN，君士坦丁堡奇观=MEDI_WONDER_BYZANTINES，与 WEST_ASIA 无关)





/** 草原营地（YURT 特例）：逐水草而居——无地基/无石路。
 *  9 物件 = 8 蒙古包（全用满，与战术攻城战一致）+ 1 亚洲瞭望箭塔（随机占位，中间/周围随机，不单例）。
 *  若为险要或开启城心城堡，中间耸立成吉思汗蒙古王帐城堡（MONG_CASTLE_AGE3），四周4蒙古包环卫。
 *  2026-09-03 主人定：草原**大城/中城/小城/险要**围一圈硬木栅栏（fence=true，同战术 PALISADE），城寨仍无栅栏（纯游牧驻牧）。 */
function buildYurtCampHtml(baseSize: number, cityId: string, fence = false, centerCastle = false, factionId?: string, region?: string): string {
    const rnd = cityRnd(cityId);   // 🔴 [2026-10-13] 每局一次 + 局内固定（见 cityRnd 注释）
    const yurts = ['YURT_E', 'YURT_F', 'YURT_G', 'YURT_H', 'YURT_I', 'YURT_J', 'YURT_K', 'YURT_L']; // 8 蒙古包全用满（不剔，与战术一致）
    const TOWER = 'TOWER';
    const items: string[] = [...yurts, TOWER]; // 8 帐篷 + 1 亚洲塔 = 9 物件
    for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
    }
    const rotation = rnd() * 360;
    const W = baseSize * (fence ? 2.3 : 2.0), H = baseSize * (fence ? 2.0 : 1.7);
    const parts: string[] = [];
    const srcOf = (k: string) => k === TOWER ? '/SUCAI_BUILDING/ASIA_TOWER_AGE2/preview.png' : `/SUCAI_BUILDING/${k}/preview.png`;
    const sizeOf = (k: string, center: boolean) => k === TOWER ? baseSize * 0.26 : (center ? baseSize * 0.46 : baseSize * 0.30);

    if (centerCastle) {
        const castleDir = resolveCastleAsset('YURT', factionId, region, cityId);
        const cW = strategicCityBldgWidthFromSrc(`/SUCAI_BUILDING/${castleDir}/preview.png`, baseSize * 0.54);   // 🔴 [2026-10-12 主人令「毡帐系（YURT）险要走的是另一个 0.56，也改为0.54，全世界统一」] 0.56 → 0.54（毡帐系中心城堡，与全库城堡口径统一）
        const cgW = cW * 1.6;
        const cgH = cgW * 0.58;
        const cFlip = cityBuildingFlip(cityId, 'center');
        parts.push(
            `<img class="city-ground-base" src="/SUCAI_TERRAIN/pm1_plaza.png" style="position:absolute;left:50%;top:50%;width:${cgW.toFixed(1)}px;height:${cgH.toFixed(1)}px;transform:translate(-50%,-50%);z-index:10;opacity:0.92;pointer-events:none;" />`
        );
        parts.push(
            `<img src="/SUCAI_BUILDING/${castleDir}/preview.png" style="position:absolute;left:50%;top:50%;width:${cW.toFixed(1)}px;transform:translate(-50%,-65%)${cFlip ? ' scaleX(-1)' : ''};z-index:100;" />`
        );
    } else {
        // 中间 1 个（随机，可能是帐篷或瞭望塔）
        const centerY = items[0];
        const centerW = strategicCityBldgWidthFromSrc(srcOf(centerY), sizeOf(centerY, true));
        const centerGroundW = centerW * 2.3;
        const centerGroundH = centerGroundW * 0.58;
        parts.push(
            `<img class="city-ground-base" src="/SUCAI_TERRAIN/pm1_plaza.png" style="position:absolute;left:50%;top:50%;width:${centerGroundW.toFixed(1)}px;height:${centerGroundH.toFixed(1)}px;transform:translate(-50%,-50%);z-index:10;opacity:0.92;pointer-events:none;" />`
        );
        parts.push(`<img src="${srcOf(centerY)}" style="position:absolute;left:50%;top:50%;width:${centerW.toFixed(1)}px;transform:translate(-50%,-58%);z-index:100;" />`);
    }

    // 周围散布：一律取 8 栋（45° 扇区，9 建筑满配）
    const surroundCount = 8;
    const surround = items.slice(1, 1 + surroundCount);
    surround.forEach((y, i) => {
        const baseAngle = rotation + i * (360 / surround.length);
        const angleJitter = centerCastle ? (rnd() * 20 - 10) : (rnd() * 30 - 15);
        const angle = (baseAngle + angleJitter) * Math.PI / 180;
        const r = (centerCastle ? (0.36 + rnd() * 0.08) : (0.32 + rnd() * 0.10)) * baseSize;
        const x = Math.cos(angle) * r;
        const yy = Math.sin(angle) * r * 0.58;
        const yw = strategicCityBldgWidthFromSrc(srcOf(y), sizeOf(y, false));
        const zIndex = Math.round(100 + yy);

        const bGroundW = yw * 2.3;
        const bGroundH = bGroundW * 0.58;

        parts.push(
            `<img class="city-ground-base" src="/SUCAI_TERRAIN/pm1_plaza.png" style="position:absolute;left:50%;top:50%;width:${bGroundW.toFixed(1)}px;height:${bGroundH.toFixed(1)}px;transform:translate(calc(-50% + ${x.toFixed(1)}px),calc(-50% + ${yy.toFixed(1)}px));z-index:${zIndex - 1};opacity:0.92;pointer-events:none;" />`
        );
        parts.push(`<img src="${srcOf(y)}" style="position:absolute;left:50%;top:50%;width:${yw.toFixed(1)}px;transform:translate(calc(-50% + ${x.toFixed(1)}px),calc(-50% + ${yy.toFixed(1)}px - 15%));z-index:${zIndex};" />`);
    });

    // 🔴 [2026-09-10 主人定] 草原营地(大/中/小城)两套栅栏图随机使用：
    //    套系 1：DARK 经典原木尖桩栅栏套（b_dark_wall_palisade）
    //    套系 2：ARCHAIC 横木平切栅栏套（b_archaic_wall_palisade）
    if (fence) {
        const palisadeSet = (deHashString(cityId + '|palisade_variant') & 1) === 0
            ? DE_DARK_PALISADE_ANCHORS
            : DE_ARCHAIC_PALISADE_ANCHORS;
        const wallPieces = computePalisadeWallAndGate(baseSize);
        if (rnd() < 0.5) {
            for (const w of wallPieces) { w.x = -w.x; w.flipX = !w.flipX; }
        }
        wallPieces.forEach((w) => {
            const anchor = palisadeSet[w.type];
            const zIndex = Math.round(100 + w.y);
            const pieceW = baseSize * anchor.widthFactor;
            const pctX = w.flipX ? (100 - anchor.pctX) : anchor.pctX;
            const flip = w.flipX ? ' scaleX(-1)' : '';
            parts.push(
                `<img src="${anchor.path}" style="position:absolute;left:50%;top:50%;width:${pieceW.toFixed(1)}px;transform:translate(calc(-${pctX.toFixed(1)}% + ${w.x.toFixed(1)}px),calc(-${anchor.pctY.toFixed(1)}% + ${w.y.toFixed(1)}px))${flip};z-index:${zIndex};pointer-events:none;" />`
            );
        });
    }

    return `<div style="position:relative;width:${W.toFixed(0)}px;height:${H.toFixed(0)}px;">${parts.join('')}</div>`;
}

/* 件类型 `PalisadeGridPiece` 与险要/大城两个围墙函数已搬进 `cityWallShared`（见上面 import），本文件不再留副本。 */

/* 🔴 [2026-10-02 主人令「重设计下城寨的圆城，八角，椭圆」] 曲线围栏的**轮廓参数与拼法已全部搬进
 * `cityWallShared.ts`**（`stockadeCurveShape` / `corralPiecesFromLoop` / `buildStockadeCurveRing`）——
 * 此前游戏与评估页各留一份，两边已经漂移（验收脚本第②项逐件比对当场报不一致）。
 * **六形制的几何只有一份**，本文件与评估页、围栏编辑器都只许调共享模块。 */

/** 城寨方案A：圆城（等轴正圆，圈 144×84）——三件套标准拼法（见 AGENTS.md「三之三」） */
function computeCorralRoundWall(baseSize: number, material?: string): PalisadeGridPiece[] {
    return buildStockadeCurveRing('round', baseSize, material) as PalisadeGridPiece[];
}
/** 城寨方案B：八角（世界格切角八边形，圈 130×76）——三件套标准拼法 */
function computeCorralOctagonWall(baseSize: number, material?: string): PalisadeGridPiece[] {
    return buildStockadeCurveRing('octagon', baseSize, material) as PalisadeGridPiece[];
}
/** 城寨方案D：椭圆山脊堡（顺脊长椭圆，圈 149×57）——三件套标准拼法 */
function computeCorralOvalWall(baseSize: number): PalisadeGridPiece[] {
    return buildStockadeCurveRing('oval', baseSize) as PalisadeGridPiece[];
}
/**
 * 「大中小城寨」档位 → 据点建筑图底宽（px）。
 * 🔴 与 `renderSingleCity` 里那段 switch **必须同源**：据点怎么定档，战场的砦就怎么定档，
 *    否则同一个「小城寨」在据点与战场上会长成两个尺寸。
 */
function getCitySiegeBaseSize(cityType: string): number {
    switch (cityType) {
        case 'big_city': return 120;      // 2026-10-01 主人定：大城 140→120（ZOOM9）
        case 'medium_city': return 110;   // 2026-10-01 主人定：中城 120→110（ZOOM9）
        case 'pass': return 120;          // 险要维持原 120
        case 'stockade': return 80;    // 🔴 [2026-10-08 主人「城寨应该小一点」] 100→80（与 renderSingleCity 同源）
        case 'small_city':
        default: return 100;
    }
}

/**
 * 🔴 [2026-10-11 主人定] 城内只留一层地基：
 *    用与单栋建筑独立地基完全相同显示比例（tileW × tileH，tileH = tileW × 0.58）的无缝原图
 *    （sr2.png / rd2.png / rd1.png）铺满整个城墙圈，四周边缘做高斯柔和渐变，去掉重复叠加的第二层。
 *    战略地图与战术地图共用同一份 SVG 羽化遮罩，从源头保持一致。
 */
function buildFeatheredGroundDiv(
    W: number,
    H: number,
    tileUrl: string,
    tileW: number,
    shapeSvg: string,
    blurPx: number,
    zIndex: number = 5,
): string {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W.toFixed(0)} ${H.toFixed(0)}"><defs><filter id="f" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="${blurPx.toFixed(1)}"/></filter></defs><g filter="url(#f)">${shapeSvg}</g></svg>`;
    const encoded = encodeURIComponent(svg).replace(/[()']/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
    const maskUrl = `url(data:image/svg+xml;utf8,${encoded})`;
    const tileH = tileW * 0.58;
    return `<div class="city-ground-base" style="position:absolute;left:50%;top:50%;width:100%;height:100%;transform:translate(-50%,-50%);z-index:${zIndex};pointer-events:none;background-image:url(${tileUrl});background-repeat:repeat;background-position:50% 50%;background-size:${tileW.toFixed(1)}px ${tileH.toFixed(1)}px;opacity:0.95;-webkit-mask-image:${maskUrl};mask-image:${maskUrl};-webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;"></div>`;
}

function featheredPolygonGroundDiv(
    W: number,
    H: number,
    tileUrl: string,
    tileW: number,
    offsets: Array<[number, number]>,
    blurPx: number,
    shrink: number = 0.93,
    zIndex: number = 5,
): string {
    const cx = W / 2, cy = H / 2;
    const pts = offsets.map(([dx, dy]) => `${(cx + dx * shrink).toFixed(1)},${(cy + dy * shrink).toFixed(1)}`).join(' ');
    return buildFeatheredGroundDiv(W, H, tileUrl, tileW, `<polygon points="${pts}" fill="white"/>`, blurPx, zIndex);
}

function featheredEllipseGroundDiv(
    W: number,
    H: number,
    tileUrl: string,
    tileW: number,
    rx: number,
    ry: number,
    blurPx: number,
    shrink: number = 0.93,
    zIndex: number = 5,
): string {
    const cx = W / 2, cy = H / 2;
    return buildFeatheredGroundDiv(
        W, H, tileUrl, tileW,
        `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(rx * shrink).toFixed(1)}" ry="${(ry * shrink).toFixed(1)}" fill="white"/>`,
        blurPx, zIndex,
    );
}

function buildDeSmallCityStackHtml(baseSize: number, cityId: string, style: string, useStoneWall = false, centerCastle = false, factionId?: string, region?: string, buildingStyle?: string, native?: CityNativeSizes): string {
    if (style === 'YURT' && !native) return buildYurtCampHtml(baseSize, cityId, true, centerCastle, factionId, region); // 2026-09-03 主人定：草原小城也围栅栏
    const rnd = cityRnd(cityId);   // 🔴 [2026-10-13] 每局一次 + 局内固定（见 cityRnd 注释）
    // 🔴 [2026-10-18 主人定] 漠北（MONGOL）9 栋**全是蒙古包**（8 种各一 + 1 个重复）；城心那栋也是包（不再放王帐城堡）。
    //    漠南（XIANBEI）接手原先漠北那套「9 建筑池里随机掺蒙古包」，总数仍恒为 9。
    const isMobei = isMobeiStyle(buildingStyle);
    if (native) {
        const rawCastle = centerCastle ? resolveCastleAsset(style, factionId, region, cityId, buildingStyle) : null;
        const castle = resolveSiegeCastle(buildingStyle, native.battleYear, rawCastle);
        const plan = garrisonPlan(applySiegeModBuildings(siegeTownPlan({ style: buildingStyle ?? '', rnd, year: native.battleYear, castle }), buildingStyle, native.battleYear), 'small_city');
        const at = (p: PlanBuilding) => ({ ci: p.a + 0.5, cj: p.bb + 0.5 });
        const stone = DE_STONE_ANCHORS_BY_STYLE[style];
        return buildDeCityGridHtml(baseSize, cityId, style, false, factionId, region,
            plan.main.map((p): [string, string] => [p.b, p.age]), native, {
                seg: plan.seg,
                gateEdges: [true, true, true, true],
                wallAnchors: useStoneWall && stone ? stone : getSmallCityPalisadeAnchors(buildingStyle || style),
                groundTile: plan.ground ?? cityGroundTile(buildingStyle, 'sr2'),
                slotCenters: plan.main.map((p, k) => ({ ...at(p), isCenter: k === 0 })),
                plannedSlots: true, props: plan.props, spots: plan.spots, paths: plan.paths,
                auxBuildings: [
                    ...plan.aux.map((p) => ({ b: p.b, age: p.age, ...at(p), great: p.great })),
                    ...plan.decor.map((p) => ({ b: p.b, age: p.age, ...at(p), decorOnly: true })),
                ],
            }, buildingStyle);
    }
    // 🔴 [2026-10-19 主人令] 漠南鲜卑/匈人/库曼的小城：9 栋 = 4 栋 DE 建筑 + 5 蒙古包（各一半）；
    //    漠北三座半游牧半定居都城（哈拉和林/卜古罕城/博尔巴任）同样各一半。
    const ring = isMobei
        ? (isMobeiHalfYurtCity(cityId) ? mixHalfYurtPool(DE_SMALL_CITY_POOL, rnd) : [...MOBEI_YURT_RING_NINE])
        : (buildingStyle && STEPPE_SMALL_CITY_MIX.has(buildingStyle))
            ? mixHalfYurtPool(DE_SMALL_CITY_POOL, rnd)
            : [...DE_SMALL_CITY_POOL];
    for (let i = ring.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [ring[i], ring[j]] = [ring[j], ring[i]];
    }
    if (ring.length > 9) ring.length = 9;   // ⚠️ 掺入蒙古包后必须截到 9 栋（主人：总体不能超过 9 个）
    const rotation = rnd() * 360;
    // 混入 1 座 69 文化专属地标特征件（鸟居、佛塔、桑奇大塔、宣礼塔、战神像、木堡等），替换城心以外的一栋。
    const hasSettledBuildingPool = !isMobei && !(buildingStyle && STEPPE_SMALL_CITY_MIX.has(buildingStyle));
    const landmark = hasSettledBuildingPool
        ? pickCityCulturalLandmark(cityId, buildingStyle)
        : null;
    if (landmark && ring.length > 1) {
        const surroundLen = Math.min(8, ring.length - 1);
        ring[1 + deHashString(cityId + '|small_lm_slot') % surroundLen] = landmark;
    }

    // 容器尺寸（紧凑包裹闭合围墙与木大门）
    const W = baseSize * 2.3;
    const H = baseSize * 2.0;

    const parts: string[] = [];

    // 🔴 [2026-10-11 主人定] 城内只留一层：用与建筑独立地基完全相同显示比例（tileW × tileH）的无缝原图 sr2.png
    //    铺满整个城墙圈（5 段/边 AX=10），四周边缘柔和渐变，去掉重复叠加的第二层。
    // 🔴 [2026-10-18 主人定] 漠北城内地基＝草地 gr7（不铺碎石/石板）。
    const stepX = baseSize * 0.075, stepY = stepX * 0.58;
    const AX = 10;
    const rX = AX * stepX, rY = AX * stepY;
    const smallTileW = baseSize * 0.32 * 2.3;
    parts.push(
        featheredPolygonGroundDiv(
            W, H, `/SUCAI_TERRAIN/${cityGroundTile(buildingStyle, 'sr2')}.png`, smallTileW,
            [[0, -rY], [rX, 0], [0, rY], [-rX, 0]],
            stepX * 0.85,
        )
    );

    // 中间 1 个建筑（随机选，居中）；主人 2026-08-26「中间一个，其余6个周围分布」
    const centerB = centerCastle ? 'CASTLE' : ring[0];
    const centerFlip = (deHashString(cityId + '|center|' + centerB) & 1) === 1; // [2026-08-27] 建筑朝向随机镜像
    const castleDir = centerCastle ? resolveCastleAsset(style, factionId, region, cityId, buildingStyle) : null;
    const centerImgSrc = castleDir ? `/SUCAI_BUILDING/${castleDir}/preview.png` : cityBuildingSrc(style, centerB, 'AGE2');
    const centerW = strategicCityBldgWidthFromSrc(centerImgSrc, baseSize * (centerCastle ? 0.54 : cityBuildingScale(centerB, 0.4)));
    parts.push(
        `<img src="${centerImgSrc}" style="position:absolute;left:50%;top:50%;width:${centerW.toFixed(1)}px;transform:translate(-50%,-65%)${centerFlip ? ' scaleX(-1)' : ''};z-index:100;" />`
    );

    // 周围建筑散布：一律取 8 栋（45° 扇区，9 建筑满配）
    const surroundCount = 8;
    const surround = ring.slice(1, 1 + surroundCount);   // 文化地标已在上面混入 ring
    surround.forEach((b, i) => {
        const baseAngle = rotation + i * (360 / surround.length); // 4 建筑 = 90° 扇区，8 建筑 = 45° 扇区
        const angleJitter = centerCastle ? (rnd() * 20 - 10) : (rnd() * 30 - 15);                    // 扇区内部安全扰动
        const angle = (baseAngle + angleJitter) * Math.PI / 180;
        const r = (0.32 + rnd() * 0.10) * baseSize;
        const x = Math.cos(angle) * r;
        const y = Math.sin(angle) * r * 0.58;                     // 等轴压缩（0.58 = 2.5D 地面纵横比）
        const bSrc = cityBuildingSrc(style, b, 'AGE2');
        const bW = strategicCityBldgWidthFromSrc(bSrc, baseSize * cityBuildingScale(b, 0.32));
        const zIndex = Math.round(100 + y);                       // 动态深度
        const bFlip = (deHashString(cityId + '|' + b + '|' + i) & 1) === 1; // [2026-08-27] 建筑朝向随机镜像

        // 该建筑本体
        parts.push(
            `<img src="${cityBuildingSrc(style, b, 'AGE2')}" style="position:absolute;left:50%;top:50%;width:${bW.toFixed(1)}px;transform:translate(calc(-50% + ${x.toFixed(1)}px),calc(-50% + ${y.toFixed(1)}px - 15%))${bFlip ? ' scaleX(-1)' : ''};z-index:${zIndex};" />`
        );
    });

    // 3. 严密咬合的围墙：默认硬木栅栏（木城门）；中原/北方/江南小城用中城同款石墙（主人 2026-09-03）
    //    （石墙沿用中城 DE_STONE_ANCHORS_BY_STYLE，锚点按风格独立、同 style='ASIA'）
    // 🔴 [主人定] 小城三套城墙：石墙区随机「双门标准 / 四门雄关」，栅栏区固定双门栅栏
    const useFourGates = useStoneWall && ((deHashString(cityId + '|small_fourgates') & 1) === 1);
    const wallPieces = computePalisadeWallAndGate(baseSize, 5, useFourGates);
    // 城墙整体镜像（主人 2026-08-26「城门朝向多样化」）：随机沿垂直轴翻转，
    // 两门从「西北+东南」换成「东北+西南」，城门朝向随之翻转（NE ↔ SW），两门仍同向一致。
    if (rnd() < 0.5) {
        for (const w of wallPieces) { w.x = -w.x; w.flipX = !w.flipX; }
    }
    const stoneAnchors = DE_STONE_ANCHORS_BY_STYLE[style];
    const palisadeAnchors = getSmallCityPalisadeAnchors(buildingStyle || style);
    wallPieces.forEach((w) => {
        const anchor = (useStoneWall && stoneAnchors) ? stoneAnchors[w.type] : palisadeAnchors[w.type];
        const zIndex = Math.round(100 + w.y);
        const pieceW = baseSize * anchor.widthFactor;
        // 镜像段：素材 anchor 翻转后落在 (100-pctX)%，故 translate 用 (100-pctX) 对齐，再 scaleX(-1)
        const pctX = w.flipX ? (100 - anchor.pctX) : anchor.pctX;
        const flip = w.flipX ? ' scaleX(-1)' : '';

        parts.push(
            `<img src="${anchor.path}" style="position:absolute;left:50%;top:50%;width:${pieceW.toFixed(1)}px;transform:translate(calc(-${pctX.toFixed(1)}% + ${w.x.toFixed(1)}px),calc(-${anchor.pctY.toFixed(1)}% + ${w.y.toFixed(1)}px))${flip};z-index:${zIndex};pointer-events:none;" />`
        );
    });

    return `<div style="position:relative;width:${W.toFixed(0)}px;height:${H.toFixed(0)}px;">${parts.join('')}</div>`;
}

/** 城寨（stockade）DE 建筑渲染：大庄园、定居点、棚屋 A~G、蒙古包 A~D 随机 9 建筑（中1+周8，DE 编织篱笆围墙）
 *  2026-09-03 主人定 · 围墙用 DE 细编篱笆（s_archaic_fence），2026-09-03 按 DE 标准重新解析 box/anchor
 *  🔴 围墙形制**六选一**（0 正方 / 1 圆城 / 2 八角 / 3 矩形围栏 / 4 椭圆山脊堡 / 5 梯形隘口寨）：随 `cityId` 落定，
 *     与评估页 `public/_citytest.html` 的「城寨围栏六选一」**同一套数学**（曲线三形走共享拼法 `cityWallShared.buildStockadeCurveRing`）。
 *  🔴 [2026-10-02 主人令「请把 4 种全部用上，可以增加城寨的多样性」] 再加**栅栏材质**一轴（按建筑风格四选一）：
 *     材质表与落定函数在 `cityWallShared.STOCKADE_FENCE_SETS` / `getStockadeFenceSetByStyle`，
 *     **战略地图、攻城战场（Scene13WarLayer）、评估页三处共用同一张表**。
 *  🔴 [2026-10-02 主人令「重设计下城寨的圆城，八角，椭圆」] 曲线三形的圈放大到与直边形同档
 *     （圆城 144×84 / 八角 130×76 / 椭圆 149×57），院内建筑全在栏内（余量 11/9/7px）。 */
function buildDeStockadeStackHtml(
    baseSize: number,
    cityId: string,
    style: string,
    explicitShape?: 'square' | 'round' | 'octagon' | 'rect' | 'oval' | 'trapezoid',
    explicitFence?: 'HARDWOOD' | 'DARK' | 'ARCHAIC' | 'FENCE',
    native?: CityNativeSizes,
    buildingStyle?: string,
    fenceCtx?: ReturnType<typeof stockadeFenceCtx>,
): string {
    // 🔴 [2026-09-18 主人定]「漠北蒙古的城寨的 9 建筑要和小城的 9 建筑一致，都是蒙古包」。
    //    改前只有大城/中城/小城/险要四处有 `style === 'YURT'` 分支，**唯独城寨漏了** ——
    //    于是漠北蒙古的城寨掉进通用池（大庄园/定居点/棚屋 A~G/哨所），混着抽 9 个，不是蒙古包。
    //    ⚠️ 只换这 9 个建筑：**篱笆围墙、布局、缩放、地基一律不动**（主人 2026-09-18：
    //       「我说只改 9 建筑，你把篱笆墙怎么也给我删了」）。城寨仍是城寨，只是住的换成蒙古包。
    // 🔴 [2026-10-18 主人定] 漠北（MONGOL）城寨 = **9 栋全是蒙古包**（8 种各一 + 1 个重复），不放城心王帐；城墙/篱笆照旧不动。
    const rnd = cityRnd(cityId);   // 🔴 [2026-10-13] 每局一次 + 局内固定（见 cityRnd 注释）
    const isMobei = isMobeiStyle(buildingStyle);
    // 🔴 [2026-10-19 主人令] 漠南鲜卑/匈人/库曼/鞑靼/马扎尔的城寨：9 栋 = 4 栋 DE 建筑 + 5 蒙古包（各一半）
    const isMixedSteppeStockade = !isMobei && !!buildingStyle && STEPPE_STOCKADE_MIX.has(buildingStyle);
    const pool: string[] = isMobei
        ? [...MOBEI_YURT_RING_NINE]
        : (style === 'YURT')
            ? [...YURT_STOCKADE_NINE]
            : isMixedSteppeStockade
                ? (() => {
                    const dePool = DE_STOCKADE_BUILDING_POOL.filter((b) => !isYurtItem(b));
                    const yurtPool = [...MONGOL_CITY_YURTS];
                    for (let i = dePool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [dePool[i], dePool[j]] = [dePool[j], dePool[i]]; }
                    for (let i = yurtPool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [yurtPool[i], yurtPool[j]] = [yurtPool[j], yurtPool[i]]; }
                    return [...dePool.slice(0, 4), ...yurtPool.slice(0, 5)];
                })()
                : (() => {
                    // 按据点所属文化分流混搭（打破全图城寨千篇一律欧洲茅草屋）：
                    // 3 栋本文化建筑（民居/磨坊/兵营/哨塔）+ 2 栋边塞军营/哨所 + 4 栋山寨聚落木屋
                    const cultPool = [
                        `${style}_HOUSE_AGE2`, `${style}_HOUSE_AGE2`,
                        `${style}_MILL_AGE2`, `${style}_BARRACKS_AGE2`, `${style}_TOWER_AGE2`,
                    ].filter((k) => !!DE_SPRITE_BOX_W[k]);
                    const campPool = [
                        'CAMP_BARRACKS', 'CAMP_ARCHERY_RANGE', 'CAMP_STABLE', 'OUTPOST', 'FORTIFIED_OUTPOST',
                        ...(CLASSICAL_WAR_TENT_STYLES.has(buildingStyle || style) ? ['GREEK_WAR_TENT'] : []),
                    ];
                    const hutPool = [
                        'SETTLEMENT', 'DARK_TOWN_CENTER_AGE1',
                        'DARK_HOUSE_AGE1', 'DARK_MILL_AGE1', 'DARK_BARRACKS_AGE1', 'DARK_SETTLEMENT_AGE1',
                        'HUT_A', 'HUT_B', 'HUT_C', 'HUT_D', 'HUT_E', 'HUT_F', 'HUT_G',
                    ];
                    for (let i = cultPool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cultPool[i], cultPool[j]] = [cultPool[j], cultPool[i]]; }
                    for (let i = campPool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [campPool[i], campPool[j]] = [campPool[j], campPool[i]]; }
                    for (let i = hutPool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [hutPool[i], hutPool[j]] = [hutPool[j], hutPool[i]]; }
                    return [...cultPool.slice(0, 3), ...campPool.slice(0, 2), ...hutPool.slice(0, 4)];
                })();
    for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    // 🔴 [2026-10-02 主人定] 材质按文明历史风格匹配，形制六选一：
    // 若据点显式固定了形制/材质，则优先使用显式指定的形制与材质；否则按哈希与建筑风格回退。
    const hashShape = deHashString(cityId + '|stockade_wall_shape') % 6;
    const baseShapeIdx = (explicitShape && STOCKADE_SHAPE_KEYS.includes(explicitShape))
        ? STOCKADE_SHAPE_KEYS.indexOf(explicitShape)
        : hashShape;

    // 材质：显式指定 或 由 69 文化候选表按年代、当地木料挑（见 cityWallShared.STOCKADE_FENCE_OPTIONS）
    const builtinFence = (explicitFence && STOCKADE_FENCE_SETS[explicitFence])
        ? STOCKADE_FENCE_SETS[explicitFence]
        : getStockadeFenceSetByStyle(buildingStyle || style, fenceCtx);

    // 🔴 [2026-10-02 主人令「圆城 / 八角 / 椭圆，除了篱笆的。其他三种栅栏外围先停用」]
    //   弧形三形**只许配木栏篱笆**（只有它有 L 形转角件）；本城若掷到弧形三形而材质不是木栏篱笆 → 换成直边形制
    //   （圆城→正方 · 八角→矩形 · 椭圆→梯形）。落定函数在 cityWallShared，评估页 / 编辑器共用同一份。
    const resolvedShapeKey = resolveStockadeShapeByFence(STOCKADE_SHAPE_KEYS[baseShapeIdx], builtinFence.key);
    const shapeIdx = STOCKADE_SHAPE_KEYS.indexOf(resolvedShapeKey);

    const customStyle = pickStockadeWallStyleByCategory(style, shapeIdx < 0 ? baseShapeIdx : shapeIdx);
    const fenceSet = customStyle ? STOCKADE_FENCE_SETS[customStyle.material] : builtinFence;
    const wallAnchors = fenceSet.anchors;
    if (native) {
        const life = isMobei ? (isMobeiHalfYurtCity(cityId) ? 'mixed' : 'nomad') : isMixedSteppeStockade ? 'mixed' : 'settled';
        // 住屋以本文化民居为主，掺几间简陋棚屋
        const mod = resolveSiegeModPrefix(buildingStyle, native.battleYear);
        const home = `${mod ?? style}_HOUSE_AGE2`;
        const huts = [...(DE_SPRITE_BOX_W[home] ? [home, home, home, home, home] : []), 'HUT_A', 'HUT_B', 'HUT_C', 'DARK_HOUSE_AGE1'];
        const plan = garrisonPlan(siegeCityPlan({ kind: 'stockade', rnd, center: 'DARK_TOWN_CENTER_AGE1', life, huts }), 'stockade');
        const at = (p: PlanBuilding) => ({ ci: p.a + 0.5, cj: p.bb + 0.5 });
        return buildDeCityGridHtml(baseSize, cityId, style, false, undefined, undefined,
            plan.main.map((p): [string, string] => [p.b, p.age]), native, {
                seg: plan.seg, rawDirNames: true,
                gateEdges: [true, true, true, true],
                wallAnchors,
                groundTile: cityGroundTile(buildingStyle, 'sr2'),
                slotCenters: plan.main.map((p, k) => ({ ...at(p), isCenter: k === 0 })),
                plannedSlots: true, innerRings: plan.inners, props: plan.props,
                auxBuildings: [
                    ...plan.aux.map((p) => ({ b: p.b, age: p.age, ...at(p), great: p.great })),
                    ...plan.decor.map((p) => ({ b: p.b, age: p.age, ...at(p), decorOnly: true })),
                ],
            }, buildingStyle);
    }
    const stockadeShape = shapeIdx < 0 ? baseShapeIdx : shapeIdx;   // 形制序号照旧（院内建筑槽位随形制走）；围墙与地面裁切在有自定义样式时用样式自己的

    const isRect = stockadeShape === 3;
    const isOval = stockadeShape === 4;
    const isTrap = stockadeShape === 5;
    const hasCenterBldg = !isRect && !isTrap; // 正方/圆形/八角/椭圆 均保留中心建筑

    // 🔴 [2026-10-03 主人令「改为 9 个」] 椭圆由 7 栋改 9 栋（中心 1 ＋ 环周 8），与其余形制同档
    const buildingCount = isRect ? RECT_STOCKADE_SLOTS.length : (isOval ? 9 : (isTrap ? TRAPEZOID_STOCKADE_SLOTS.length : 9));
    const ring = pool.slice(0, buildingCount);
    const rotation = rnd() * 360;

    // 容器尺寸（紧凑包裹闭合围墙与木大门）
    const W = baseSize * 2.3;
    const H = baseSize * 2.0;

    const parts: string[] = [];

    // 🔴 [2026-10-11 主人定] 城寨城内只留一层：sr2.png 按建筑独立地基同比例平铺 + 四周边缘柔和渐变
    // 🔴 [2026-10-18 主人定] 漠北城内地基＝草地 gr7（不铺碎石/石板）。
    const stepX = baseSize * 0.075, stepY = stepX * 0.58;
    const stkTileW = baseSize * 0.32 * 2.3;
    const stkBlur = stepX * 0.85;
    const stkGroundUrl = `/SUCAI_TERRAIN/${cityGroundTile(buildingStyle, 'sr2')}.png`;

    if (customStyle) {
        const k = baseSize / (customStyle.baseSizeRef || 100);
        parts.push(featheredEllipseGroundDiv(W, H, stkGroundUrl, stkTileW, customStyle.clipRx * k, customStyle.clipRy * k, stkBlur));
    } else if (stockadeShape === 1) {
        const c = legacyFenceClip('round', baseSize, fenceSet.key) ?? stockadeCurveShape('round', baseSize);
        parts.push(featheredEllipseGroundDiv(W, H, stkGroundUrl, stkTileW, c.clipRx, c.clipRy, stkBlur));
    } else if (stockadeShape === 2 && legacyFenceClip('octagon', baseSize, fenceSet.key)) {
        const c = legacyFenceClip('octagon', baseSize, fenceSet.key)!;
        parts.push(featheredEllipseGroundDiv(W, H, stkGroundUrl, stkTileW, c.clipRx, c.clipRy, stkBlur));
    } else if (stockadeShape === 2) {
        const H8 = 5.2, c8 = 1.7, k8 = 0.94;
        const oct: Array<[number, number]> = [[-c8, c8 - 2 * H8], [c8, c8 - 2 * H8], [2 * H8 - c8, -c8], [2 * H8 - c8, c8], [c8, 2 * H8 - c8], [-c8, 2 * H8 - c8], [-2 * H8 + c8, c8], [-2 * H8 + c8, -c8]];
        parts.push(featheredPolygonGroundDiv(W, H, stkGroundUrl, stkTileW, oct.map(([u, v]) => [u * stepX * k8, v * stepY * k8]), stkBlur));
    } else if (stockadeShape === 3) {
        const u1 = 9.4 * stepX, v1 = 1.9 * stepY;
        const u2 = 1.9 * stepX, v2 = 9.4 * stepY;
        parts.push(featheredPolygonGroundDiv(W, H, stkGroundUrl, stkTileW, [[-u2, -v2], [u1, v1], [u2, v2], [-u1, -v1]], stkBlur));
    } else if (stockadeShape === 4) {
        const c = stockadeCurveShape('oval', baseSize);
        parts.push(featheredEllipseGroundDiv(W, H, stkGroundUrl, stkTileW, c.clipRx, c.clipRy, stkBlur));
    } else if (stockadeShape === 5) {
        const scale = 0.90;
        parts.push(featheredPolygonGroundDiv(
            W, H, stkGroundUrl, stkTileW,
            [[1 * stepX * scale, -7 * stepY * scale], [7 * stepX * scale, -1 * stepY * scale], [2 * stepX * scale, 10 * stepY * scale], [-10 * stepX * scale, -2 * stepY * scale]],
            stkBlur,
        ));
    } else {
        const AX = 10;
        const rX = AX * stepX, rY = AX * stepY;
        parts.push(featheredPolygonGroundDiv(W, H, stkGroundUrl, stkTileW, [[0, -rY], [rX, 0], [0, rY], [-rX, 0]], stkBlur));
    }

    // 中心建筑
    if (hasCenterBldg) {
        const centerB = ring[0];
        const centerW = strategicCityBldgWidthFromSrc(`/SUCAI_BUILDING/${centerB}/preview.png`, baseSize * (DE_STOCKADE_SCALES[centerB] || 0.25));
        const centerFlip = (deHashString(cityId + '|center|' + centerB) & 1) === 1;
        parts.push(
            `<img src="/SUCAI_BUILDING/${centerB}/preview.png" style="position:absolute;left:50%;top:50%;width:${centerW.toFixed(1)}px;transform:translate(-50%,calc(-50% - 15%))${centerFlip ? ' scaleX(-1)' : ''};z-index:100;" />`
        );
    }

    // 周围建筑
    const surround = hasCenterBldg ? ring.slice(1) : ring;
    surround.forEach((b, i) => {
        let x: number;
        let y: number;
        if (isRect) {
            const slot = RECT_STOCKADE_SLOTS[i % RECT_STOCKADE_SLOTS.length];
            const u = slot[0] + (rnd() - 0.5) * 0.4;
            const v = slot[1] + (rnd() - 0.5) * 0.3;
            const sxu = baseSize * 0.075;
            x = (u + v) * sxu;
            y = (u - v) * sxu * 0.58;
        } else if (isOval) {
            const slot = OVAL_STOCKADE_SLOTS[i % OVAL_STOCKADE_SLOTS.length];
            const u = slot[0] + (rnd() - 0.5) * 0.3;
            const v = slot[1] + (rnd() - 0.5) * 0.3;
            const sxu = baseSize * 0.075;
            x = (u + v) * sxu;
            y = (u - v) * sxu * 0.58;
        } else if (isTrap) {
            const slot = TRAPEZOID_STOCKADE_SLOTS[i % TRAPEZOID_STOCKADE_SLOTS.length];
            const u = slot[0] + (rnd() - 0.5) * 0.3;
            const v = slot[1] + (rnd() - 0.5) * 0.3;
            const sxu = baseSize * 0.075;
            x = (u + v) * sxu;
            y = (u - v) * sxu * 0.58;
        } else {
            const baseAngle = rotation + i * (360 / surround.length);
            const angleJitter = (rnd() * 30 - 15);
            const angle = (baseAngle + angleJitter) * Math.PI / 180;
            const r = (0.32 + rnd() * 0.10) * baseSize;
            x = Math.cos(angle) * r;
            y = Math.sin(angle) * r * 0.58;
        }
        const bW = strategicCityBldgWidthFromSrc(`/SUCAI_BUILDING/${b}/preview.png`, baseSize * (DE_STOCKADE_SCALES[b] || 0.25));
        const zIndex = Math.round(100 + y);
        const bFlip = (deHashString(cityId + '|' + b + '|' + i) & 1) === 1;

        parts.push(
            `<img src="/SUCAI_BUILDING/${b}/preview.png" style="position:absolute;left:50%;top:50%;width:${bW.toFixed(1)}px;transform:translate(calc(-50% + ${x.toFixed(1)}px),calc(-50% + ${y.toFixed(1)}px - 15%))${bFlip ? ' scaleX(-1)' : ''};z-index:${zIndex};" />`
        );
    });

    let wallPieces: PalisadeGridPiece[];
    if (customStyle) {
        // 🔴 玩家自助设计的围栏：按 baseSize 等比缩放（设计基准 baseSizeRef = 100）
        const k = baseSize / (customStyle.baseSizeRef || 100);
        wallPieces = customStyle.pieces.map((p) => ({
            x: p.x * k, y: p.y * k, type: p.type, flipX: !!p.flipX,
        })) as PalisadeGridPiece[];
    } else if (stockadeShape === 1) {
        wallPieces = computeCorralRoundWall(baseSize, fenceSet.key);
    } else if (stockadeShape === 2) {
        wallPieces = computeCorralOctagonWall(baseSize, fenceSet.key);
    } else if (stockadeShape === 3) {
        wallPieces = computeCorralRectWall(baseSize);
    } else if (stockadeShape === 4) {
        wallPieces = computeCorralOvalWall(baseSize);
    } else if (stockadeShape === 5) {
        wallPieces = computeCorralTrapezoidWall(baseSize);
    } else {
        wallPieces = computePalisadeWallAndGate(baseSize);
        if (fenceSet.key === 'FENCE') {
            for (const w of wallPieces) { if (w.type === 'POST') w.type = 'CORNER'; }
        }
    }
    normalizeStockadeCorner(wallPieces, fenceSet.key);

    // 玩家自定义样式**不吃随机镜像**（所见即所得）；矩形／梯形本来就不吃
    const skipMirror = isRect || isTrap || !!customStyle;
    if (!skipMirror && rnd() < 0.5) {
        for (const w of wallPieces) { w.x = -w.x; w.flipX = !w.flipX; }
    }
    wallPieces.forEach((w) => {
        const anchor = wallAnchors[w.type] || wallAnchors.POST;
        const zIndex = Math.round(100 + w.y);
        const pieceW = baseSize * anchor.widthFactor;
        const pctX = w.flipX ? (100 - anchor.pctX) : anchor.pctX;
        const flip = w.flipX ? ' scaleX(-1)' : '';

        parts.push(
            `<img src="${anchor.path}" style="position:absolute;left:50%;top:50%;width:${pieceW.toFixed(1)}px;transform:translate(calc(-${pctX.toFixed(1)}% + ${w.x.toFixed(1)}px),calc(-${anchor.pctY.toFixed(1)}% + ${w.y.toFixed(1)}px))${flip};z-index:${zIndex};pointer-events:none;" />`
        );
    });

    return `<div style="position:relative;width:${W.toFixed(0)}px;height:${H.toFixed(0)}px;">${parts.join('')}</div>`;
}

// 险要（关隘/要塞）DE 建筑渲染：中间城堡 + 兵营/靶场/民居/马厩 + 4 警戒箭塔（中1+周8，全城堡时代 AGE3，石墙绕城）。
// 2026-08-27 主人定「中间是城堡，兵营、靶场、民居、马厩 + 4 警戒箭塔；石墙作城墙素材，rd2 碎石作建筑底图」
/** 攻城战要塞、晋级赛两座大营共用的三圈要塞：内圈加固墙、中圈石墙、外圈木栅。
 *  攻城战（tournament=false）的房屋按本据点文化与年代换，中城居民在关里过日子；晋级赛是纯军营。 */
function buildFortPassHtml(baseSize: number, cityId: string, style: string, native: CityNativeSizes, tournament: boolean, factionId?: string, region?: string, buildingStyle?: string): string {
    const passCompRnd = deMulberry32(deHashString(`${cityId}|pass_compounds|${_citySessionSeed ?? 0}`));
    // 4 组军事主建筑（从兵营、马厩、靶场、铁匠铺随机洗牌组合），各配 1 座四级高级箭塔（TOWER_AGE4）
    const militaryPool: Array<'BARRACKS' | 'STABLE' | 'ARCHERY_RANGE' | 'BLACKSMITH'> = [
        'BARRACKS', 'STABLE', 'BARRACKS', 'STABLE', 'ARCHERY_RANGE', 'BLACKSMITH',
    ];
    for (let k = militaryPool.length - 1; k > 0; k--) {
        const r = Math.floor(passCompRnd() * (k + 1));
        [militaryPool[k], militaryPool[r]] = [militaryPool[r], militaryPool[k]];
    }
    const fourMilBuildings = militaryPool.slice(0, 4);
    const inner: Array<[string, string]> = [
        ['TOWER', 'AGE4'], ['TOWER', 'AGE4'], ['TOWER', 'AGE4'], ['TOWER', 'AGE4'],
        ...fourMilBuildings.map((b): [string, string] => [b, 'AGE3']),
    ];
    const passTowerSlots: Array<{ ci: number; cj: number }> = [];
    const passGarrisonSlots: Array<{ ci: number; cj: number }> = [];
    // 内圈 17×17，可用格 [-7, 8]×[-7, 8]：随机沿 i 轴或 j 轴展开两翼
    const swapAxes = passCompRnd() < 0.5;
    const pushCoord = (arr: Array<{ ci: number; cj: number }>, u: number, v: number): void => {
        arr.push({ ci: swapAxes ? v : u, cj: swapAxes ? u : v });
    };
    // 四角 6×3 区块：u ∈ [-7, -2] / [3, 8]（6 格宽 = 3 格军事建筑 + 1 格空地 + 2 格高级箭塔），v ∈ [-7, -5] / [6, 8]（3 格深）
    const sqCornerBlocks: ReadonlyArray<readonly [number, number]> = [
        [-7, -7], [3, -7], [-7, 6], [3, 6],
    ];
    for (const [u0, v0] of sqCornerBlocks) {
        const towerFirst = passCompRnd() < 0.5;
        const vShiftTower = passCompRnd() < 0.5 ? 0 : 1;
        const towerU = towerFirst ? (u0 + 0.5) : (u0 + 4.5);
        const towerV = v0 + 0.5 + vShiftTower;
        const milU = towerFirst ? (u0 + 4.0) : (u0 + 1.0);
        const milV = v0 + 1.0;
        pushCoord(passTowerSlots, towerU, towerV);
        pushCoord(passGarrisonSlots, milU, milV);
    }
    // 民居、中层、下层的格位另有一张表（tournamentFortLayout）
    const fortAux = tournamentFortBuildings(deMulberry32(deHashString(`${cityId}|pass_tier_blds|${_citySessionSeed ?? 0}`)), swapAxes)
        .map((p) => ({ b: p.b, age: p.age as string, ci: p.a + FORT_RING_CENTER, cj: p.bb + FORT_RING_CENTER }));
    const siege = tournament ? null : siegePassBuildings(buildingStyle ?? '', native.battleYear ?? null, cityRnd(cityId),
        resolveSiegeCastle(buildingStyle, native.battleYear, resolveCastleAsset(style, factionId, region, cityId, buildingStyle)) ?? 'CASTLE',
        inner, fortAux);
    const seg = PASS_SQUARE_RINGS.inner.segI, gateEdges = [true, true, true, true];
    return buildDeCityGridHtml(baseSize, cityId, style, tournament, factionId, region, siege?.main ?? inner, native, {
        seg, gateEdges,
        wallAnchors: DE_FORTIFIED_ANCHORS_BY_STYLE[style] || DE_FORTIFIED_ANCHORS_BY_STYLE['ASIA'],
        groundTile: cityGroundTile(buildingStyle, 'rd2'),
        buildingStyle: style === 'YURT' ? 'ASIA' : style,   // 毡帐系没有自己的箭塔，借亚洲木塔
        slotCenters: [
            { ci: 0.5, cj: 0.5, isCenter: true },
            ...[...passTowerSlots, ...passGarrisonSlots].map((t) => ({ ...t, isCenter: false })),
        ],
        auxBuildings: siege?.aux ?? fortAux,
        plannedSlots: !!siege,
        outer: { seg: seg + 6, wallAnchors: DE_STONE_ANCHORS_BY_STYLE[style] || DE_STONE_ANCHORS_BY_STYLE['ASIA'] },
        outerPalisade: { seg: tournament ? seg + 12 : SIEGE_CITY_SEG.pass, gateEdges, wallAnchors: getSmallCityPalisadeAnchors(buildingStyle || style) },
    }, buildingStyle);
}

/** 攻城战的关隘：长方形关城，前后两座瓮城，见 siegeGatePlan */
function buildGatePassHtml(baseSize: number, cityId: string, style: string, native: CityNativeSizes, factionId?: string, region?: string, buildingStyle?: string): string {
    const gate = passGateOf(cityId)!, alongA = gate.axis === 'a';
    const castle = resolveSiegeCastle(buildingStyle, native.battleYear, resolveCastleAsset(style, factionId, region, cityId, buildingStyle)) ?? 'CASTLE';
    const plan = siegeGatePlan({ gate, style: buildingStyle ?? '', year: native.battleYear ?? null, rnd: cityRnd(cityId), castle });
    const at = (p: PlanBuilding) => ({ ci: p.a + 0.5, cj: p.bb + 0.5 });
    const wing = gate.low ? 16 : 8;
    return buildDeCityGridHtml(baseSize, cityId, style, false, factionId, region, plan.main.map((p): [string, string] => [p.b, p.age]), native, {
        seg: alongA ? GATE_SEG.along : GATE_SEG.cross, segJ: alongA ? GATE_SEG.cross : GATE_SEG.along,
        gateEdges: [alongA, !alongA, alongA, !alongA],
        gate: {
            axis: gate.axis, inner: GATE_SEG.inner, wings: [gate.waterSide === -1 ? 5 : wing, gate.waterSide === 1 ? 5 : wing],
            innerAnchors: DE_FORTIFIED_ANCHORS_BY_STYLE[style] || DE_FORTIFIED_ANCHORS_BY_STYLE['ASIA'],
        },
        wallAnchors: DE_STONE_ANCHORS_BY_STYLE[style] || DE_STONE_ANCHORS_BY_STYLE['ASIA'],
        groundTile: cityGroundTile(buildingStyle, 'rd2'),
        buildingStyle: style === 'YURT' ? 'ASIA' : style,   // 毡帐系没有自己的箭塔，借亚洲木塔
        slotCenters: plan.main.map((p, k) => ({ ...at(p), isCenter: k === 0 })),
        plannedSlots: true, props: plan.props, paths: plan.paths,
        auxBuildings: [
            ...plan.aux.map((p) => ({ b: p.b, age: p.age, ...at(p), great: p.great })),
            ...plan.decor.map((p) => ({ b: p.b, age: p.age, ...at(p), decorOnly: true })),
        ],
    }, buildingStyle);
}

function buildDePassStackHtml(baseSize: number, cityId: string, style: string, factionId?: string, region?: string, mirror?: boolean, native?: CityNativeSizes, buildingStyle?: string, tournamentFort = false): string {
    // 攻城战：关隘是长方形关城，要塞是三圈台地；漠北不筑城，仍是古列延毡帐大营
    if (native && !tournamentFort && passGateOf(cityId)) return buildGatePassHtml(baseSize, cityId, style, native, factionId, region, buildingStyle);
    if (native) return !tournamentFort && isMobeiStyle(buildingStyle)
        ? siegePlanStackHtml(baseSize, `${cityId}|pass`, style, cityRnd(cityId), native, false, factionId, region, buildingStyle, 'pass')
        : buildFortPassHtml(baseSize, cityId, style, native, tournamentFort, factionId, region, buildingStyle);
    // 2026-09-10 主人定：草原险要去掉围墙，中心耸立蒙古要塞城堡+营帐环卫（战略地图）
    if (style === 'YURT') return buildYurtCampHtml(baseSize, cityId, false, true, factionId, region);

    // 险要矩形城容器（长8段+门 × 宽4段）
    const W = baseSize * 2.6;
    const H = baseSize * 1.9;

    const parts: string[] = [];

    // 🔴 [2026-10-11 主人定] 城内只留一层：用无缝原图 rd2.png 按建筑独立地基同比例平铺满 8×4 矩形城墙圈 + 四周边缘柔和渐变
    // 🔴 [2026-10-18 主人定] 漠北城内地基＝草地 gr7。
    {
        const stepX = baseSize * 0.075, stepY = stepX * 0.58;
        const tileW = baseSize * 0.32 * 1.1 * 2.3;   // = 中城建筑脚下地基宽（不拉伸，无缝原图 rd2.png 平铺）
        parts.push(
            featheredPolygonGroundDiv(
                W, H, `/SUCAI_TERRAIN/${cityGroundTile(buildingStyle, 'rd2')}.png`, tileW,
                [[-6 * stepX, -2 * stepY], [-2 * stepX, -6 * stepY], [6 * stepX, 2 * stepY], [2 * stepX, 6 * stepY]],
                stepX * 0.85,
            )
        );
    }

    // 中间城堡（三层选择：势力专属 → 文化区 → 风格集默认，ANDE 自动对号入座 INCA_CASTLE_AGE3）
    // 🔴 [2026-10-18 主人定] 漠北险要战略版：城心也换成蒙古包。
    if (isMobeiStyle(buildingStyle)) {
        const yurtDir = 'YURT_H';
        const centerW = strategicCityBldgWidthFromSrc(`/SUCAI_BUILDING/${yurtDir}/preview.png`, baseSize * 0.46);
        const centerFlip = cityBuildingFlip(cityId, 'center');
        parts.push(
            `<img src="/SUCAI_BUILDING/${yurtDir}/preview.png" style="position:absolute;left:50%;top:calc(50% - 8px);width:${centerW.toFixed(1)}px;transform:translate(-50%,-65%)${centerFlip ? ' scaleX(-1)' : ''};z-index:150;" />`
        );
    } else {
        const castleDir = resolveCastleAsset(style, factionId, region, cityId, buildingStyle);
        // 中间城堡（统一采用 500 + y 地面深度系统；8x4城墙保持不变；比例微调至0.56并Y轴后移8px，恢复随机镜像翻转，无论如何翻转均不出圈）
        const centerW = strategicCityBldgWidthFromSrc(`/SUCAI_BUILDING/${castleDir}/preview.png`, baseSize * 0.54);   // 🔴 [2026-10-12 主人令「改为0.54看看」] 0.56 → 0.54（战略地图；战术侧仍走素材原生宽）
        const centerFlip = cityBuildingFlip(cityId, 'center');
        const cOffsetY = -8;
        const castleZ = Math.round(500 + cOffsetY);
        parts.push(
            `<img src="/SUCAI_BUILDING/${castleDir}/preview.png" style="position:absolute;left:50%;top:calc(50% + ${cOffsetY}px);width:${centerW.toFixed(1)}px;transform:translate(-50%,-65%)${centerFlip ? ' scaleX(-1)' : ''};z-index:${castleZ};" />`
        );
    }

    // 矩形城墙：长8 SE段+门 × 宽4 NE段，两门朝外一致、四角箭塔随机洗牌分布
    // 🔴 [2026-09-11 主人定] 日本 / 青藏 的险要是「城堡 + 5」共 6 个建筑（通用险要是「城堡 + 4」）：
    //   多出来的第 5 座是**门楼箭塔**，见 computeRectWall 的 extraGateTower。
    const isJpTibet = !!region && (region.includes('JAPAN') || region.includes('TIBET'));
    const passTowerRnd = deMulberry32(deHashString(cityId + '|pass_towers'));
    const wallPieces = computeRectWall(baseSize, 8, 4, passTowerRnd, isJpTibet);
    wallPieces.forEach((w) => {
        const anchor = DE_STONE_ANCHORS_BY_STYLE[style][w.type];
        const zIndex = Math.round(500 + w.y);
        const pieceW = baseSize * anchor.widthFactor;
        const pctX = w.flipX ? (100 - anchor.pctX) : anchor.pctX;
        const flip = w.flipX ? ' scaleX(-1)' : '';
        parts.push(
            `<img src="${anchor.path}" style="position:absolute;left:50%;top:50%;width:${pieceW.toFixed(1)}px;transform:translate(calc(-${pctX.toFixed(1)}% + ${w.x.toFixed(1)}px),calc(-${anchor.pctY.toFixed(1)}% + ${w.y.toFixed(1)}px))${flip};z-index:${zIndex};pointer-events:none;" />`
        );
    });

    const transforms: string[] = [];
    if (mirror) transforms.push('scaleX(-1)');   // 镜像立绘：沿垂直轴翻转（城门朝向反过来）
    const transformStyle = transforms.length > 0 ? `transform:${transforms.join(' ')};` : '';
    return `<div style="position:relative;width:${W.toFixed(0)}px;height:${H.toFixed(0)}px;${transformStyle}">${parts.join('')}</div>`;
}

/** 大城优先用专属布局。共用文化布局时仍按各自的据点尺寸排城。 */
function siegePlanStackHtml(baseSize: number, cityId: string, style: string, rnd: () => number, native: CityNativeSizes, fortified: boolean, factionId?: string, region?: string, buildingStyle?: string, kind: 'big_city' | 'medium_city' | 'pass' = 'medium_city'): string {
    const castle = resolveSiegeCastle(buildingStyle, native.battleYear, resolveCastleAsset(style, factionId, region, cityId, buildingStyle));
    const o = { style: buildingStyle ?? '', rnd, year: native.battleYear, castle, cityId };
    const plan = garrisonPlan(applySiegeModBuildings((kind === 'big_city' && siegeBigPlan(o)) || siegeMediumPlan(o, SIEGE_CITY_SEG[kind]), buildingStyle, native.battleYear), kind);
    const at = (p: PlanBuilding) => ({ ci: p.a + 0.5, cj: p.bb + 0.5 });
    const stone = fortified ? DE_FORTIFIED_ANCHORS_BY_STYLE : DE_STONE_ANCHORS_BY_STYLE;
    const wallAnchors = plan.palisadeWall
        ? ((deHashString(cityId + '|palisade_variant') & 1) === 0 ? DE_DARK_PALISADE_ANCHORS : DE_ARCHAIC_PALISADE_ANCHORS)
        : (stone[style] || stone['ASIA']);
    return buildDeCityGridHtml(baseSize, cityId, style, false, factionId, region,
        plan.main.map((p): [string, string] => [p.b, p.age]), native, {
            seg: plan.seg,
            gateEdges: [true, true, true, true],
            wallAnchors,
            groundTile: plan.ground ?? cityGroundTile(buildingStyle, 'rd2'),
            noGround: plan.noGround,
            slotCenters: plan.main.map((p, k) => ({ ...at(p), isCenter: k === 0 })),
            plannedSlots: true,
            innerRings: plan.inners,
            props: plan.props,
            spots: plan.spots,
            paths: plan.paths,
            auxBuildings: [
                ...plan.aux.map((p) => ({ b: p.b, age: p.age, ...at(p), great: p.great })),
                ...plan.decor.map((p) => ({ b: p.b, age: p.age, ...at(p), decorOnly: true })),
            ],
        }, buildingStyle);
}

// 战略地图中城：9 建筑按 3*3 网格排列，独立随机镜像，尺寸统一 0.32；战术攻城战走 siegePlanStackHtml
function buildDeMediumCityStackHtml(baseSize: number, cityId: string, style: string, centerCastle = false, factionId?: string, region?: string, buildingStyle?: string, native?: CityNativeSizes): string {
    if (style === 'YURT' && !native) return buildYurtCampHtml(baseSize, cityId, true, centerCastle, factionId, region); // 2026-09-03 主人定：草原中城围栅栏
    const rnd = cityRnd(cityId);   // 🔴 [2026-10-13] 每局一次 + 局内固定（见 cityRnd 注释）

    // 🔴 [2026-10-18 主人定] 漠北（MONGOL）9 栋全是蒙古包（8 种各一 + 1 个重复，城心也是包）；
    //    漠南（XIANBEI）接手原先漠北那套「文明建筑池里随机掺 8 个蒙古包」。
    // 🔴 [2026-10-19 主人令] 漠南鲜卑是半游牧半定居（统万城/临潢府/朝阳/上都/归化城），中城也按 4 DE + 5 蒙古包各一半，
    //    不再用旧的随机掺 8 个。
    const ring = isMobeiStyle(buildingStyle)
        ? (isMobeiHalfYurtCity(cityId) ? mixHalfYurtPool(DE_MEDIUM_CITY_POOL, rnd) : [...MOBEI_YURT_RING_NINE])
        : (buildingStyle === 'XIANBEI'
            ? mixHalfYurtPool(DE_MEDIUM_CITY_POOL, rnd)
            : [...DE_MEDIUM_CITY_POOL]);
    for (let i = ring.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [ring[i], ring[j]] = [ring[j], ring[i]];
    }
    const pool = ring.slice(0, 9);
    // 9 建筑整体打乱，完全随机分配到 3*3 网格
    for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    // 容器尺寸（比小城宽，容纳更宽的布局与石城墙）
    const W = baseSize * 2.6;
    const H = baseSize * 2.3;
    const AUTO = 1.1;

    const parts: string[] = [];

    // [2026-10-01 主人定] 中城随机三种城墙样式之一：样式一普通双门，样式二普通四门，样式三加固双塔四门（套大城外围）
    const mediumWallStyle = deHashString(cityId + '|medium_wall_style') % 3; // 0: 双门标准, 1: 普通四门, 2: 加固双塔四门
    const isFourGates = mediumWallStyle !== 0;
    const isFortified = mediumWallStyle === 2;

    if (native) return siegePlanStackHtml(baseSize, cityId, style, rnd, native, isFortified, factionId, region, buildingStyle);

    // 🔴 [2026-10-11 主人定] 中城城内只留一层：用与建筑独立地基完全相同显示比例的无缝原图 rd2.png 铺满城墙圈（S=6, AX=12），四周边缘柔和渐变
    // 🔴 [2026-10-18 主人定] 漠北城内地基＝草地 gr7。
    const stepX = baseSize * 0.075, stepY = stepX * 0.58;
    const AX = 12; // 中城 S=6, AX=12
    const rX = AX * stepX;
    const rY = AX * stepY;
    const medTileW = baseSize * 0.32 * AUTO * 2.3;
    parts.push(
        featheredPolygonGroundDiv(
            W, H, `/SUCAI_TERRAIN/${cityGroundTile(buildingStyle, 'rd2')}.png`, medTileW,
            [[0, -rY], [rX, 0], [0, rY], [-rX, 0]],
            stepX * 0.90,
            0.93,
            10,
        )
    );

    // [2026-09-14 主人定方案 A] 中城全城严格 3*3 网格 9 建筑：旧名册城时专属城堡居中统领八方，周围 8 栋环卫
    const step = baseSize * 0.30;
    const slots: Array<{ x: number; y: number; isCenter: boolean }> = [];
    for (let r = -1; r <= 1; r++) {
        for (let c = -1; c <= 1; c++) {
            const x = (c - r) * step;
            const y = (c + r) * step * 0.58;
            slots.push({ x, y, isCenter: (r === 0 && c === 0) });
        }
    }
    slots.sort((a, b) => a.y - b.y);

    let otherIdx = 0;
    const medRingIndices: number[] = [];
    slots.forEach((slot, i) => {
        if (!slot.isCenter) medRingIndices.push(i);
    });
    const medLandmark = (!isMobeiStyle(buildingStyle) && buildingStyle !== 'XIANBEI')
        ? pickCityCulturalLandmark(cityId, buildingStyle)
        : null;
    const medLandmarkSlotIdx = (medLandmark && medRingIndices.length > 0)
        ? medRingIndices[deHashString(cityId + '|med_lm_slot') % medRingIndices.length]
        : -1;
    slots.forEach((slot, i) => {
        if (centerCastle && slot.isCenter) {
            const castleDir = resolveCastleAsset(style, factionId, region, cityId, buildingStyle);
            const cW = strategicCityBldgWidthFromSrc(`/SUCAI_BUILDING/${castleDir}/preview.png`, baseSize * 0.54);
            const zIndex = Math.round(500 + slot.y);
            const cFlip = cityBuildingFlip(cityId, 'center');
            parts.push(
                `<img src="/SUCAI_BUILDING/${castleDir}/preview.png" style="position:absolute;left:50%;top:50%;width:${cW.toFixed(1)}px;transform:translate(calc(-50% + ${slot.x.toFixed(1)}px),calc(-65% + ${slot.y.toFixed(1)}px))${cFlip ? ' scaleX(-1)' : ''};z-index:${zIndex};" />`
            );
        } else {
            const rawB = centerCastle ? pool[otherIdx++] : pool[i];
            const b = (i === medLandmarkSlotIdx && medLandmark) ? medLandmark : rawB;
            const bSrc = cityBuildingSrc(style, b, 'AGE3');
            const bW = strategicCityBldgWidthFromSrc(bSrc, baseSize * (isYurtItem(b) ? MONGOL_YURT_SCALE : 0.32) * AUTO);
            const zIndex = Math.round(500 + slot.y);
            const bFlip = cityBuildingFlip(cityId, `bldg_${i}_${b}`); // 独立随机镜像

            parts.push(
                `<img src="${cityBuildingSrc(style, b, 'AGE3')}" style="position:absolute;left:50%;top:50%;width:${bW.toFixed(1)}px;transform:translate(calc(-50% + ${slot.x.toFixed(1)}px),calc(-50% + ${slot.y.toFixed(1)}px - 15%))${bFlip ? ' scaleX(-1)' : ''};z-index:${zIndex};" />`
            );
        }
    });

    // 城墙绕城一圈（S=6；城门与城墙自然咬合；随机三种之一：样式一普通双门 / 样式二普通四门 / 样式三加固双塔四门）
    const wallPieces = isFortified
        ? computeFortifiedWallAndGate(baseSize, 6)
        : computePalisadeWallAndGate(baseSize, 6, isFourGates);
    if (!isFourGates && rnd() < 0.5) {
        for (const w of wallPieces) { w.x = -w.x; w.flipX = !w.flipX; }
    }
    const wallAnchors = isFortified
        ? (DE_FORTIFIED_ANCHORS_BY_STYLE[style] || DE_FORTIFIED_ANCHORS_BY_STYLE['ASIA'])
        : DE_STONE_ANCHORS_BY_STYLE[style];
    wallPieces.forEach((w) => {
        const anchor = wallAnchors[w.type];
        const zIndex = Math.round(500 + w.y);
        const pieceW = baseSize * anchor.widthFactor * (isFortified ? AUTO : 1.0);
        const pctX = w.flipX ? (100 - anchor.pctX) : anchor.pctX;
        const flip = w.flipX ? ' scaleX(-1)' : '';
        parts.push(
            `<img src="${anchor.path}" style="position:absolute;left:50%;top:50%;width:${pieceW.toFixed(1)}px;transform:translate(calc(-${pctX.toFixed(1)}% + ${w.x.toFixed(1)}px),calc(-${anchor.pctY.toFixed(1)}% + ${w.y.toFixed(1)}px))${flip};z-index:${zIndex};pointer-events:none;" />`
        );
    });

    return `<div style="position:relative;width:${W.toFixed(0)}px;height:${H.toFixed(0)}px;">${parts.join('')}</div>`;
}

// 大城帝国时代建筑渲染（2026-09-08 主人定：9 建筑按 3*3 网格排列，位置完全随机，独立随机镜像，尺寸统一 0.32；底层广场地基彻底覆盖城北角楼与全城）
function buildDeBigCityStackHtml(baseSize: number, cityId: string, style: string, centerCastle = false, factionId?: string, region?: string, buildingStyle?: string, native?: CityNativeSizes): string {
    if (native) return siegePlanStackHtml(baseSize, cityId, style, cityRnd(cityId), native, true, factionId, region, buildingStyle, 'big_city');
    if (style === 'YURT') return buildYurtCampHtml(baseSize, cityId, true, centerCastle, factionId, region); // 2026-09-03 主人定：草原大城围栅栏
    const rnd = cityRnd(cityId);   // 🔴 [2026-10-13] 每局一次 + 局内固定（见 cityRnd 注释）

    // 🔴 [2026-10-18 主人定] 漠北（MONGOL）大城＝9 栋全是蒙古包（城心也是包）；
    //    漠南（XIANBEI）接手原先漠北那套「辅助池再掺入 8 个蒙古包」。
    let pool: Array<[string, string]>;
    if (isMobeiStyle(buildingStyle)) {
        pool = MOBEI_YURT_RING_NINE.map((y): [string, string] => [y, 'AGE3']);
    } else {
        // [2026-09-08 主人定「大城必有帝国 AGE4」] 城镇中心/市场/大学必有 + 9 选 6 辅助建筑（含大型箭塔），共 9 栋建筑
        const noble: Array<[string, string]> = [
            ['TOWN_CENTER', 'AGE4'],
            ['MARKET', 'AGE4'],
            ['UNIVERSITY', 'AGE4'],
        ];
        const nobleKeys = new Set(noble.map(([b]) => b));
        const secondaryPool: Array<[string, string]> = DE_IMPERIAL_CITY_POOL.filter(([b]) => !nobleKeys.has(b));
        if (isMunanStyle(buildingStyle)) {
            for (const y of MONGOL_CITY_YURTS) secondaryPool.push([y, 'AGE3']);
        }
        const secondary = [...secondaryPool];
        for (let i = secondary.length - 1; i > 0; i--) {
            const j = Math.floor(rnd() * (i + 1));
            [secondary[i], secondary[j]] = [secondary[j], secondary[i]];
        }
        pool = [...noble, ...secondary.slice(0, centerCastle ? 5 : 6)];
        // 9 建筑整体洗牌打乱（中心不再固定，位置完全随机）
        for (let i = pool.length - 1; i > 0; i--) {
            const j = Math.floor(rnd() * (i + 1));
            [pool[i], pool[j]] = [pool[j], pool[i]];
        }
    }

    // 容器尺寸（比中城更大，容纳更宽的布局与石城墙）
    const W = baseSize * 2.8;
    const H = baseSize * 2.5;
    const AUTO = 1.2;

    const parts: string[] = [];

    // 🔴 [2026-10-11 主人定] 大城城内只留一层：用与建筑独立地基完全相同显示比例的无缝原图 rd1.png 铺满城墙圈（S=7, AX=14），四周边缘柔和渐变
    // 🔴 [2026-10-18 主人定] 漠北城内地基＝草地 gr7。
    const stepX = baseSize * 0.075, stepY = stepX * 0.58;
    const AX = 14;
    const rX = AX * stepX;
    const rY = AX * stepY;
    const bigTileW = baseSize * 0.32 * AUTO * 2.3;
    parts.push(
        featheredPolygonGroundDiv(
            W, H, `/SUCAI_TERRAIN/${cityGroundTile(buildingStyle, 'rd1')}.png`, bigTileW,
            [[0, -rY], [rX, 0], [0, rY], [-rX, 0]],
            stepX * 0.95,
            0.93,
            10,
        )
    );

    // [2026-09-14 主人定方案 A] 大城全城严格 3*3 网格 9 建筑：代表名城时专属城堡居中统领八方，周围 8 栋环卫
    const step = baseSize * 0.30;
    const slots: Array<{ x: number; y: number; isCenter: boolean }> = [];
    for (let r = -1; r <= 1; r++) {
        for (let c = -1; c <= 1; c++) {
            const x = (c - r) * step;
            const y = (c + r) * step * 0.58;
            slots.push({ x, y, isCenter: (r === 0 && c === 0) });
        }
    }
    slots.sort((a, b) => a.y - b.y);

    let otherIdx = 0;
    slots.forEach((slot, i) => {
        if (centerCastle && slot.isCenter) {
            const castleDir = resolveCastleAsset(style, factionId, region, cityId, buildingStyle);
            const cW = strategicCityBldgWidthFromSrc(`/SUCAI_BUILDING/${castleDir}/preview.png`, baseSize * 0.54);
            const zIndex = Math.round(500 + slot.y);
            const cFlip = cityBuildingFlip(cityId, 'center');
            parts.push(
                `<img src="/SUCAI_BUILDING/${castleDir}/preview.png" style="position:absolute;left:50%;top:50%;width:${cW.toFixed(1)}px;transform:translate(calc(-50% + ${slot.x.toFixed(1)}px),calc(-65% + ${slot.y.toFixed(1)}px))${cFlip ? ' scaleX(-1)' : ''};z-index:${zIndex};" />`
            );
        } else {
            const [b, age] = (centerCastle ? pool[otherIdx++] : pool[i]) as [string, 'AGE2' | 'AGE3'];
            const bSrc = cityBuildingSrc(style, b, age);
            const bW = strategicCityBldgWidthFromSrc(bSrc, baseSize * 0.32 * AUTO);
            const zIndex = Math.round(500 + slot.y);
            const bFlip = cityBuildingFlip(cityId, `medium_ring_${i}_${b}`); // 独立随机镜像

            parts.push(
                `<img src="${cityBuildingSrc(style, b, age)}" style="position:absolute;left:50%;top:50%;width:${bW.toFixed(1)}px;transform:translate(calc(-50% + ${slot.x.toFixed(1)}px),calc(-50% + ${slot.y.toFixed(1)}px - 15%))${bFlip ? ' scaleX(-1)' : ''};z-index:${zIndex};" />`
            );
        }
    });

    // 加固城墙绕城一圈（S=7，比中城 6 更外扩；大城用加固垛墙体系与两翼双角楼门楼体系）
    const wallPieces = computeFortifiedWallAndGate(baseSize, 7);
    if (rnd() < 0.5) {
        for (const w of wallPieces) { w.x = -w.x; w.flipX = !w.flipX; }
    }
    const fortifiedAnchors = DE_FORTIFIED_ANCHORS_BY_STYLE[style] || DE_FORTIFIED_ANCHORS_BY_STYLE['ASIA'];
    wallPieces.forEach((w) => {
        const anchor = fortifiedAnchors[w.type];
        const zIndex = Math.round(500 + w.y);
        const pieceW = baseSize * anchor.widthFactor * AUTO;
        const pctX = w.flipX ? (100 - anchor.pctX) : anchor.pctX;
        const flip = w.flipX ? ' scaleX(-1)' : '';
        parts.push(
            `<img src="${anchor.path}" style="position:absolute;left:50%;top:50%;width:${pieceW.toFixed(1)}px;transform:translate(calc(-${pctX.toFixed(1)}% + ${w.x.toFixed(1)}px),calc(-${anchor.pctY.toFixed(1)}% + ${w.y.toFixed(1)}px))${flip};z-index:${zIndex};pointer-events:none;" />`
        );
    });

    return `<div style="position:relative;width:${W.toFixed(0)}px;height:${H.toFixed(0)}px;">${parts.join('')}</div>`;
}


/** DE 一格（等轴）：地面格子 96×48；建筑占地按整数格、墙段逐格沿格线走。与 Scene13GroundLayerGL 的 TAC_TILE_W/H 同值（本文件不依赖 UI 层，故此处另写，两边必须同改）。 */
const DE_ISO_TILE_W = 96, DE_ISO_TILE_H = 48;

/** DE 建筑占地（格，边长）。数据来自本机 DE 的 empires2_x2_p1.dat 里建筑的 collision_size（半边长，格）×2：
 *  城镇中心/市场/大学/攻城武器厂/城堡 2.0→4×4；兵营/靶场/马厩/铁匠铺/修道院 1.5→3×3；房屋/磨坊 1.0→2×2；箭塔 0.5→1×1。
 *  蒙古包取 2×2；表里没有的取 3×3。 */
function deBuildingFootprint(b: string): number {
    // 文化地标：大件（原生框宽 ≥ 400，如圆形剧场、大教堂、宣礼塔、木堡）按 4×4，其余按 3×3
    if (CULTURAL_LANDMARK_SET.has(b) && !b.includes('CASTLE')) return (DE_SPRITE_BOX_W[b] ?? 0) >= 400 ? 4 : 3;
    if (b.includes('CASTLE') || b.includes('TOWN_CENTER') || b.includes('MARKET') || b.includes('UNIVERSITY')) return 4;
    if (b.includes('WONDER')) return 5;
    if (b.includes('BARRACKS') || b.includes('ARCHERY_RANGE') || b.includes('STABLE') || b.includes('BLACKSMITH') || b.includes('MONASTERY') || b.includes('SIEGE_WORKSHOP')) return 3;
    if (b.includes('HOUSE') || b.includes('MILL') || b.startsWith('YURT_')) return 2;
    if (b.includes('TOWER') || b.includes('OUTPOST')) return 1;
    return 3;
}

/**
 * 战术攻城战、晋级赛的城池：建筑、城墙全按 DE 格摆放。
 *   · 格坐标 (i, j)：x = (i − j)·48，y = (i + j)·24（等轴，一格 96×48）；格心在整数点；
 *   · 建筑按 DE 实际占地吸附到整格，用素材锚点（占地中心）对位；位置由布局表给（siegeCityPlans 等），本函数不再挪动；
 *   · 城墙按格逐件：每边 角楼＋墙＋城门 4 格＋墙＋角楼，全在格心上。
 */
/** 战术侧「按格摆放」城池的城型参数 */
interface CityGridSpec {
    /** 每段墙格数（角到角 = 2·seg + 5） */
    seg: number;
    /** 另一边（j 轴）每段墙格数；不传＝正方 */
    segJ?: number;
    /** 关隘：两道瓮城内墙离圈心多远（同 seg 的算法）、谷道走哪条轴；wings＝前后关墙两头往外接几格（横轴负、正两侧），只挡路不算城墙 */
    gate?: { axis: 'a' | 'b'; inner: number; innerAnchors: CityGridSpec['wallAnchors']; wings: readonly [number, number] };
    /** 四条边是否开门：[左上, 右上, 右下, 左下] */
    gateEdges: readonly boolean[];
    /** 墙段 / 角楼 / 城门素材表（加固墙或普通石墙） */
    wallAnchors: Record<string, { pctX: number; pctY: number; widthFactor: number; path: string }>;
    /** 城内地面贴图 */
    groundTile: string;
    /** 个位表，与取建筑顺序一一对应，第 1 个是中心位 */
    slotCenters: ReadonlyArray<{ ci: number; cj: number; isCenter: boolean }>;
    /** 城寨的建筑名本身就是完整素材目录名（HUT_A、DARK_HOUSE_AGE1…），不再拼「风格_名_时代」；宽度取 native.spriteW[目录名] */
    rawDirNames?: boolean;
    /** 险要中圈石墙：同心，每边两门、共八门（buildCornerGateRectRingOnGrid） */
    outer?: { seg: number; wallAnchors: Record<string, { pctX: number; pctY: number; widthFactor: number; path: string }> };
    /** 险要外圈木栅：同心、四边中点开门，与中圈八门错开 */
    outerPalisade?: { seg: number; gateEdges?: readonly boolean[]; wallAnchors: Record<string, { pctX: number; pctY: number; widthFactor: number; path: string }> };
    /** 城内建筑取素材用的风格名（不传＝用 style）。毡帐系没有 `YURT_TOWER_AGE3`，箭塔借亚洲木塔：传 'ASIA'。 */
    buildingStyle?: string;
    /** 不铺城内整片地面（游牧毡帐直接立在草地上，无地基） */
    noGround?: boolean;
    /** 其余建筑（带 data-aux="1"，不占守军出兵槽位） */
    auxBuildings?: ReadonlyArray<{ b: string; age: string; ci: number; cj: number; decorOnly?: boolean; great?: boolean }>;
    /** 出兵口建筑也已逐格排好：按 DE 实际占地落位（siegeCityPlans） */
    plannedSlots?: boolean;
    /** 内城 / 内寨：四边或指定边开门；a、bb＝圈心相对外圈圈心的偏移（格，必须为整数） */
    innerRings?: ReadonlyArray<{ seg: number; segJ?: number; a: number; bb: number; wallAnchors?: CityGridSpec['wallAnchors'] }>;
    /** 摆设（拒马、牲口圈、大车……），写进根节点，由战术侧自己画 */
    props?: ReadonlyArray<PlanProp>;
    /** 城里的空地（格），交给战术补树、堆货 */
    spots?: SiegeCityPlan['spots'];
    /** 街道、广场、菜园的地面 */
    paths?: SiegeCityPlan['paths'];
}

function buildDeCityGridHtml(
    baseSize: number, cityId: string, style: string, centerCastle: boolean, factionId: string | undefined, region: string | undefined,
    pool: Array<[string, string]>, native: CityNativeSizes, g: CityGridSpec, buildingStyle?: string,
): string {
    const TW = DE_ISO_TILE_W, TH = DE_ISO_TILE_H;
    const hx = TW / 2, hy = TH / 2;
    // 墙圈按格逐件生成：每边 = 角楼 + 墙 seg 格 + 城门 4 格 + 墙 seg 格 + 角楼 ⇒ 角到角 2·seg + 5 步
    // （主人 2026-10-12「先计算下……每段多少个城墙」；不开门的边整边是墙）
    const ring = buildFortifiedRectRingOnGrid(g.seg, g.segJ ?? g.seg, TW, TH, g.gateEdges);
    const outerRing = g.outer
        ? buildCornerGateRectRingOnGrid(g.outer.seg, g.outer.seg, TW, TH)
        : null;
    const palisadeRing = g.outerPalisade
        ? buildFortifiedRectRingOnGrid(g.outerPalisade.seg, g.outerPalisade.seg, TW, TH, g.outerPalisade.gateEdges ?? [true, true, true, true])
        : null;
    const frame = palisadeRing ?? outerRing ?? ring;                            // 地面与容器跟最外一圈走
    // 墙圈外接框（相对容器中心 at(0,0)）：圈心恒在屏幕 (0, +TH/2)（i/j 圈心都落在 0.5），
    // 半宽 = (Li+Lj)/2·TW/2、半高 = (Li+Lj)/2·TH/2 ⇒ 方形时与旧公式（L·TW/2、L·TH/2）完全相同。
    const frameHalfW = (frame.Li + frame.Lj) / 2 * hx;
    const frameHalfH = (frame.Li + frame.Lj) / 2 * hy;
    const ringCy = hy;                                          // 圈心屏幕 y（Li/Lj 奇数 ⇒ 圈心恒在半格处）
    const W = 2 * frameHalfW + 400, H = 2 * (frameHalfH + ringCy) + 600;   // 容器：包住墙圈与角楼（战术侧的 deCity.width/height 取这里）
    const AUTO = 1.2;
    const parts: string[] = [];

    // 🔴 [2026-10-13 主人令「PASS的内城套上和中城一样的地基地图」]
    // 有外圈墙（如 PASS 双层城）时，地基底图严格对应内城墙圈（ring），与中城地基尺寸范围完全对齐；单层城则沿用 frame。
    // 🔴 [2026-10-20] 内圈四角改用通用 at(i,j) 求（方形时与旧的 innerRX/innerRY/innerCy 四个点完全相同）。
    const ringCorner = (i: number, j: number): [number, number] => [(i - j) * hx, (i + j) * hy];
    const innerCorners: Array<[number, number]> = [
        ringCorner(ring.ai, ring.aj),
        ringCorner(ring.ai + ring.Li, ring.aj),
        ringCorner(ring.ai + ring.Li, ring.aj + ring.Lj),
        ringCorner(ring.ai, ring.aj + ring.Lj),
    ];
    if (!g.noGround && outerRing) {
        const outerCorners: Array<[number, number]> = [
            ringCorner(outerRing.ai, outerRing.aj),
            ringCorner(outerRing.ai + outerRing.Li, outerRing.aj),
            ringCorner(outerRing.ai + outerRing.Li, outerRing.aj + outerRing.Lj),
            ringCorner(outerRing.ai, outerRing.aj + outerRing.Lj),
        ];
        parts.push(featheredPolygonGroundDiv(
            W, H, `/SUCAI_TERRAIN/${cityGroundTile(buildingStyle, 'sr2')}.png`, baseSize * 0.32 * AUTO * 2.3,
            outerCorners,
            TW * 0.65, 0.94, 8,
        ));
    }
    if (!g.noGround) parts.push(featheredPolygonGroundDiv(
        W, H, `/SUCAI_TERRAIN/${g.groundTile}.png`, baseSize * 0.32 * AUTO * 2.3,
        innerCorners,
        TW * 0.5, 0.93, 10,
    ));
    // 城大到四十多格时最北一排的纵坐标低于 -1000，层级整体垫高，免得压到地面底下
    const zBase = g.plannedSlots ? 1200 : 500;
    // 格坐标直接进 SVG：横 (a−b)·48、纵 (a+b)·24
    (g.paths ?? []).forEach((p, k) => parts.push(buildFeatheredGroundDiv(W, H, `/SUCAI_TERRAIN/${p.tile}.png`, TW * 4,
        `<g transform="matrix(${hx} ${hy} ${-hx} ${hy} ${W / 2} ${H / 2 + hy})"><clipPath id="c"><rect x="${-g.seg - 2.5}" y="${-(g.segJ ?? g.seg) - 2.5}" width="${g.seg * 2 + 5}" height="${(g.segJ ?? g.seg) * 2 + 5}"/></clipPath><g clip-path="url(#c)">${p.svg}</g></g>`, 9, 12 + k)));

    /** 放一栋：给素材目录名 + 占地 s + 位中心 (ci,cj) + 是否镜像 */
    const placeBuilding = (dir: string, src: string, boxW: number, s: number, ci: number, cj: number, flip: boolean, isAux = false, decorOnly = false, great = false): void => {
        if (great) boxW *= GREAT_TOWER_SCALE;
        const effS = Math.max(s, /TOWER/.test(dir) ? 2 : s);
        const footprint = great ? [2, 2] : g.plannedSlots || isAux ? DE_BUILDING_FOOTPRINT[dir] : undefined;
        const [sizeI, sizeJ] = footprint ?? [effS, effS];
        const halfI = (sizeI - 1) / 2, halfJ = (sizeJ - 1) / 2;
        const i0 = Math.round(ci - halfI), j0 = Math.round(cj - halfJ);
        const ti = i0 + halfI, tj = j0 + halfJ;
        const px = (ti - tj) * TW / 2, py = (ti + tj) * TH / 2;
        const anc = DE_SPRITE_ANCHOR[dir];
        const bh = anc ? anc[2] : boxW * 0.85;
        const pctX0 = anc ? anc[0] / (great ? boxW / GREAT_TOWER_SCALE : boxW) * 100 : 50;
        const pctY = anc ? anc[1] / bh * 100 : 65;
        const pctX = flip ? 100 - pctX0 : pctX0;
        parts.push(
            `<img src="${src}"${isAux ? ' data-aux="1"' : ''}${isAux && decorOnly ? ' data-decor-only="1"' : ''}${great ? ' data-great="1"' : ''} style="position:absolute;left:50%;top:50%;width:${boxW.toFixed(1)}px;transform:translate(calc(-${pctX.toFixed(1)}% + ${px.toFixed(1)}px),calc(-${pctY.toFixed(1)}% + ${py.toFixed(1)}px))${flip ? ' scaleX(-1)' : ''};z-index:${Math.round(zBase + py)};" />`
        );
    };
    const dirOf = (src: string): string => /\/SUCAI_BUILDING\/([^/]+)\/preview\.png/.exec(src)?.[1] ?? '';

    // 奇观由战术地形层作为城外景观摆放，城内格位只供守城建筑使用。
    const castleDirForCenter = centerCastle ? resolveCastleAsset(style, factionId, region, cityId, buildingStyle) : null;

    let otherIdx = 0;
    g.slotCenters.forEach((slot, i) => {
        if (centerCastle && slot.isCenter && castleDirForCenter) {
            const cW = native.castleW ?? (baseSize * 0.54);   // 🔴 [2026-10-12 主人令「全世界统一」] 兜底 0.48 → 0.54（战术按格摆放；通常走 native.castleW 素材原生宽）
            const cFlip = cityBuildingFlip(cityId, 'center_castle');
            placeBuilding(castleDirForCenter, `/SUCAI_BUILDING/${castleDirForCenter}/preview.png`, cW, 4, slot.ci, slot.cj, cFlip);
        } else {
            const entry = pool[otherIdx++];
            if (!entry) return;   // 个位比建筑多时空着（如无城堡时 13 位 / 12 栋）
            const [b, age] = entry as [string, 'AGE2' | 'AGE3'];
            const bStyle = g.buildingStyle ?? style;
            const src = g.rawDirNames ? `/SUCAI_BUILDING/${b}/preview.png` : cityBuildingSrc(bStyle, b, age);
            const dir = dirOf(src);
            const bW = (g.rawDirNames ? (native.spriteW?.[b] ?? DE_SPRITE_BOX_W[dir]) : (nativeW(native, b, age) ?? DE_SPRITE_BOX_W[dir])) ?? (baseSize * 0.32 * AUTO);
            const bFlip = cityBuildingFlip(cityId, `big_ring_${i}_${b}`);
            placeBuilding(dir, src, bW, deBuildingFootprint(b), slot.ci, slot.cj, bFlip);
        }
    });

    if (g.auxBuildings) {
        const bStyle = g.buildingStyle ?? style;
        g.auxBuildings.forEach((aux, ai) => {
            const src = g.rawDirNames ? `/SUCAI_BUILDING/${aux.b}/preview.png` : cityBuildingSrc(bStyle, aux.b, aux.age);
            const dir = dirOf(src);
            const bW = (g.rawDirNames ? (native.spriteW?.[aux.b] ?? DE_SPRITE_BOX_W[dir]) : (nativeW(native, aux.b, aux.age) ?? DE_SPRITE_BOX_W[dir])) ?? (baseSize * 0.32 * AUTO);
            const bFlip = cityBuildingFlip(cityId, `aux_${ai}_${aux.b}`);
            placeBuilding(dir, src, bW, deBuildingFootprint(aux.b), aux.ci, aux.cj, bFlip, true, aux.decorOnly, aux.great);
        });
    }
    // 城墙：按格逐件（见上 ring）。🔴 [2026-10-12 主人「为什么只有巴黎这里缺一块」] 不镜像（原来 50% 整圈翻转，
    //    把东北向素材镜像去顶替东南向 ⇒ 门塔接墙处错位）；每件按朝向取 DE 素材，宽度、锚点都取素材原值。
    const drawWalls = (pieces: PalisadeGridPiece[], wallAnchors: CityGridSpec['wallAnchors'], attr = ''): void => pieces.forEach((w) => {
        const base = wallAnchors[w.type === 'GATE' ? 'GATE' : w.type];
        const path = w.type === 'GATE' && w.gateDir === 'SE' ? base.path.replace('_NE/preview.png', '_SE/preview.png') : base.path;
        const dir = /\/SUCAI_BUILDING\/([^/]+)\/preview\.png/.exec(path)?.[1] ?? '';
        const anc = DE_SPRITE_ANCHOR[dir];
        const boxW = DE_SPRITE_BOX_W[dir] ?? (baseSize * base.widthFactor * AUTO);
        const pctX = anc ? anc[0] / boxW * 100 : base.pctX;
        const pctY = anc ? anc[1] / anc[2] * 100 : base.pctY;
        parts.push(
            `<img src="${path}"${attr} style="position:absolute;left:50%;top:50%;width:${boxW.toFixed(1)}px;transform:translate(calc(-${pctX.toFixed(1)}% + ${w.x.toFixed(1)}px),calc(-${pctY.toFixed(1)}% + ${w.y.toFixed(1)}px));z-index:${Math.round(zBase + w.y)};pointer-events:none;" />`
        );
    });
    // 木栏门只有一格宽：门洞四格补成两段栏、两扇门，两边不漏空
    const fenceGate = g.plannedSlots && /FENCE_GATE/.test(g.wallAnchors.GATE.path);
    const closeFence = (pieces: PalisadeGridPiece[]): PalisadeGridPiece[] => !fenceGate ? pieces : pieces.flatMap((w) => {
        if (w.type !== 'GATE') return [w];
        const s = w.gateDir === 'SE' ? 1 : -1;
        const at = (t: number, type: PalisadeGridPiece['type']): PalisadeGridPiece => ({ ...w, x: w.x + t * hx, y: w.y + t * hy * s, type });
        const wall = w.gateDir === 'SE' ? 'SE' : 'NE';
        return [at(-1.5, wall), at(-0.5, 'GATE'), at(0.5, 'GATE'), at(1.5, wall)];
    });
    if (g.gate) {
        // 瓮城内墙横贯关城，两头的角楼骑在侧墙上：侧墙那一格让出来
        const { axis, inner, innerAnchors, wings } = g.gate, alongA = axis === 'a';
        const crossing = buildFortifiedRectRingOnGrid(alongA ? inner : g.seg, alongA ? g.segJ ?? g.seg : inner, TW, TH, g.gateEdges)
            .pieces.filter((w) => w.type === 'POST' || (w.gateDir ?? w.type) === (alongA ? 'NE' : 'SE'));
        const at = new Set(crossing.map((w) => `${w.x},${w.y}`));
        drawWalls(ring.pieces.filter((w) => !at.has(`${w.x},${w.y}`)), g.wallAnchors);
        drawWalls(crossing, innerAnchors);
        // 前后关墙两头再往外接：上山，或伸进水里
        const wing: PalisadeGridPiece[] = [];
        for (const end of [0, 1]) for (const side of [0, 1]) for (let k = 1; k <= wings[side]; k++) {
            const u = (alongA ? ring.ai : ring.aj) + end * (alongA ? ring.Li : ring.Lj), v = (alongA ? ring.aj : ring.ai) + (side ? (alongA ? ring.Lj : ring.Li) + k : -k);
            const [i, j] = alongA ? [u, v] : [v, u];
            wing.push({ x: (i - j) * hx, y: (i + j) * hy, type: k === wings[side] ? 'POST' : alongA ? 'NE' : 'SE' });
        }
        drawWalls(wing, g.wallAnchors, ' data-wing="1"');
    } else drawWalls(closeFence(ring.pieces), g.wallAnchors);
    for (const { seg, segJ, a, bb, wallAnchors } of g.innerRings ?? []) {
        const dx = (a - bb) * hx, dy = (a + bb) * hy;
        drawWalls(
            closeFence(buildFortifiedRectRingOnGrid(seg, segJ ?? seg, TW, TH).pieces.map((w) => ({ ...w, x: w.x + dx, y: w.y + dy }))),
            wallAnchors ?? DE_STONE_ANCHORS_BY_STYLE[style] ?? g.wallAnchors,
        );
    }
    if (outerRing && g.outer) drawWalls(outerRing.pieces, g.outer.wallAnchors);
    if (palisadeRing && g.outerPalisade) drawWalls(palisadeRing.pieces, g.outerPalisade.wallAnchors);

    const propData: string[] = [];
    for (const p of g.props ?? []) {
        if (!p.asset.startsWith('BRIDGE:')) {
            propData.push([p.asset, p.a + 0.5, p.bb + 0.5, p.scale, p.flip ? 1 : 0, p.flat ? 1 : 0].join(','));
            continue;
        }
        // 内河、内濠桥用城门桥同一套三段精灵及锚点，留在地面层，不算守城建筑或出兵口。
        const [family, axis] = p.asset.slice(7).split('/');
        const pieces = bridgePieceSequence(family as BridgeFamily, axis as 'i' | 'j', 1);
        const step = (family === 'wood' ? 1 : 2) * p.scale;
        pieces.forEach((key, i) => {
            const { w, h, ax, ay } = GAIA_BRIDGE_SPRITE_META[key];
            const d = (i - 1) * step;
            const px = (p.a - p.bb + (axis === 'i' ? d : -d)) * hx;
            const py = (p.a + p.bb + 1 + d) * hy;
            parts.push(`<img src="/de-maps/campaign/sprites/${key}.png" class="city-ground-base" style="position:absolute;left:50%;top:50%;width:${(w * p.scale).toFixed(1)}px;transform:translate(calc(-${(ax / w * 100).toFixed(1)}% + ${px.toFixed(1)}px),calc(-${(ay / h * 100).toFixed(1)}% + ${py.toFixed(1)}px));z-index:${20 + i};pointer-events:none;" />`);
        });
    }
    const props = (propData.length ? ` data-props="${propData.join(';')}"` : '')
        + (g.spots?.length ? ` data-spots="${g.spots.map(([a, bb]) => `${(a + 0.5).toFixed(2)},${(bb + 0.5).toFixed(2)}`).join(';')}"` : '');
    return `<div style="position:relative;width:${W.toFixed(0)}px;height:${H.toFixed(0)}px;" data-ring="${frame.Li},${frame.Lj}"${props}>${parts.join('')}</div>`;
}

/**
 * DE 据点建筑栈的派生参数（区域 / 城心城堡 / DE 建筑风格 / 小城石墙）。
 *    战术模式攻城战摆城、战略地图关掉「写实据点」时同调这一份；战术攻城战的城心与布局由 siege*Plan*.ts 定，下面各条城心规矩管战略地图。
 */
export function cityStackParams(city: City): { cityRegion: RegionType; centerCastle: boolean; deStyle: string | null; useStoneWall: boolean } {
    const displayLat = city.latitude;
    const displayLng = city.longitude;
    const cityRegion = getCityRegion({ latitude: displayLat, longitude: displayLng, region: city.region });
    let useStoneWall = false;   // 小城石墙／木栅：按建筑风格（封建时代口径），在 deStyle 算出后赋值
    // 🔴 [2026-10-14 主人令「和其他一切无关」] 日本／青藏只看建筑风格，不再看 region
    const isJapan = city.buildingStyle === 'JAPAN';
    const isTibet = city.buildingStyle === 'TIBET';
    // 🔴 [2026-10-19 主人令「小城中心改为城堡」] 日本、斯拉夫、波兰、立陶宛、白山黑水的小城城心放城堡
    const SMALL_CITY_CASTLE_STYLES = ['JAPAN', 'SLAVIC', 'POLES', 'LITHUANIANS', 'NORTHEAST'];
    const hasSmallCityCastle = !!city.buildingStyle && SMALL_CITY_CASTLE_STYLES.includes(city.buildingStyle);
    // 🔴 [2026-10-03 主人令「请把所有的中城和大城的都设计为城堡居中」] 中城/大城一律城堡居中
    //    （原来只有日本/青藏文化区与代表名城名册里的城才居中放城堡，其余中城/大城九建筑全是普通建筑）。
    // 🔴 [2026-10-03 主人令「**所有小城不能有城堡**，但是如果有著名的城堡建筑，可以视为特殊建筑」]
    //    ⇒ 小城（small_city）一律不画居中城堡（原口径下 64 座小城有：名册 9 + 日本 14 + 青藏 41）；
    //      小城若确有著名城堡，走「**特殊建筑（城内奇观）**」那条路（`src/data/CityWonders.ts`）。
    // 🔴 [2026-10-13 主人令] **日本建筑风格的小城放一个城堡**（城心、城堡占城心、城内仍 9 格）：
    //    判据是日本建筑风格（`isJapan`：建筑风格或文化区含 JAPAN）—— 全库 5 座
    //    鹿儿岛城／宇都宫城／熊本／府内／浜松城。**日本以外的小城照旧无城堡**（2026-10-03 令不变）。
    // 🔴 [2026-10-19 主人令「小城中心改为城堡」] 范围扩到：日本、斯拉夫、波兰、立陶宛、白山黑水（NORTHEAST）。
    // 🔴 [2026-10-18 主人定「把漠北城内地基换成草地，中间的城堡换成蒙古包」] 漠北（MONGOL）**一律不放城心城堡**：
    //    大/中/小城/城寨/关隘的 9 栋全是蒙古包（城心也是包），城心王帐（MONG_CASTLE_AGE3）不再出现。
    // 🔴 [2026-10-18 主人定「吐蕃的城寨中心不能有城堡。所有的城寨中心都不能有城堡吧」] **城寨一律不放城心城堡**：
    const isMobei = isMobeiStyle(city.buildingStyle);
    const centerCastle = (isMobei || city.type === 'stockade')
        ? false
        : city.type === 'small_city'
            ? hasSmallCityCastle
        : (isJapan || isTibet || city.type === 'big_city' || city.type === 'medium_city');

    // [2026-08-26 第三步] 小城/关隘/中城/大城按建筑风格套用 DE 建筑组合（非支持类型返回 null → 用整图）
    const deStyle = resolveCityDeBuildingStyle(city.id, city.type, city.region, displayLat, displayLng, city.buildingStyle);
    // 传 city.id：逐城石墙例外（SMALL_CITY_STONE_BY_CITY，目前＝太宰府）
    useStoneWall = smallCityUsesStoneWall(deStyle, city.buildingStyle, cityRegion, city.id);
    return { cityRegion, centerCastle, deStyle, useStoneWall };
}

/** 据点建筑栈（城墙 / 城门 / 建筑 / 地基）HTML —— 战略地图与战术攻城战同一份；baseSize 由调用方给（战术按 DE 原尺寸放大）。
 *  传原生尺寸表＝战术：五种据点各有攻城布局；`opts.tournamentFort`＝晋级赛两座大营。 */
export function buildCityStackInnerHtml(city: City, baseSize: number, deStyle: string, centerCastle: boolean, useStoneWall: boolean, cityRegion: RegionType, native?: CityNativeSizes, opts?: { tournamentFort?: boolean }): string {
    return (city.type === 'big_city'
    ? buildDeBigCityStackHtml(baseSize, city.id, deStyle, centerCastle, city.factionId, city.region || cityRegion, city.buildingStyle, native)
    : city.type === 'medium_city'
        ? buildDeMediumCityStackHtml(baseSize, city.id, deStyle, centerCastle, city.factionId, city.region || cityRegion, city.buildingStyle, native)
        : city.type === 'pass'
            // 🔴 [2026-09-11 主人定] 青藏/日本险要取消「小城样式（木栅栏+周4建筑）」特例，
            //    统一走通用险要：**石墙墙圈(8+4段+双门) + 中心城堡 + 四角4座箭塔，不留民政建筑**。
            //    理由：① 藏式宗堡是石砌宗山+碉楼，硬木尖桩栅栏是汉地小城/游牧语汇，不合历史；
            //          ② 战术攻城战的 pass 早就一律用石墙石砌（2026-08-27 主人「险要城墙与战略一致，用石墙」），
            //             原先只有日本/青藏走小城分支，是战略自己跟战术打架。
            //    中心城堡仍按 resolveCastleAsset 对号：青藏=TIBET_CASTLE_AGE3 藏式金顶宗堡，日本=ASIA_CASTLE_AGE3 天守阁。
            ? buildDePassStackHtml(baseSize, city.id, deStyle, city.factionId, city.region || cityRegion, city.mirror, native, city.buildingStyle, opts?.tournamentFort)
            : city.type === 'stockade'
                ? buildDeStockadeStackHtml(baseSize, city.id, deStyle, city.stockadeShape, city.stockadeFence, native, city.buildingStyle, stockadeFenceCtx(city.id, city.latitude, city.longitude))
                : buildDeSmallCityStackHtml(baseSize, city.id, deStyle, useStoneWall, centerCastle, city.factionId, city.region || cityRegion, city.buildingStyle, native));
}

/**
 * 将 `buildCityStackInnerHtml` 产出的完整栈拆成「底图层（groundHtml）」与「建筑/城墙层（buildingHtml）」，
 * 供战略地图把据点底图放到 `cityGroundPane`（z-index 332，在矢量河流 335 之下），
 * 而把建筑与城墙留在 `cityPane`（z-index 610，在矢量河流之上）。
 */
function splitCityStackGroundHtml(stackHtml: string): { groundHtml: string; buildingHtml: string } {
    const wrapperMatch = /^<div style="position:relative;width:\d+px;height:\d+px;">/.exec(stackHtml);
    if (!wrapperMatch || !stackHtml.endsWith('</div>')) {
        return { groundHtml: '', buildingHtml: stackHtml };
    }
    const openTag = wrapperMatch[0];
    const groundPieces: string[] = [];
    const groundRegex = /<div class="city-ground-base"[^>]*><\/div>|<img class="city-ground-base"[^>]*\/>/g;
    const buildingHtml = stackHtml.replace(groundRegex, (m) => {
        groundPieces.push(m);
        return '';
    });
    if (groundPieces.length === 0) {
        return { groundHtml: '', buildingHtml: stackHtml };
    }
    const groundHtml = `${openTag}${groundPieces.join('')}</div>`;
    return { groundHtml, buildingHtml };
}

/** relayoutCityLabels 上次写给每个城名的避让位移（量位置时减掉它，免得先清空再量触发全量重排） */
const CITY_LABEL_SHIFT = new WeakMap<HTMLElement, [number, number]>();

export class TerritorySystem {
    private map: GameMap;
    private factionManager: FactionManager;
    private layerGroup: L.LayerGroup; // For City Icons
    private territoryLayerGroup: L.LayerGroup; // For Territory Polygons

    // UI Elements Mapped by City ID
    private cityMarkers: Map<string, L.Marker> = new Map();
    private cityLabels: Map<string, L.Marker> = new Map();

    // Caches
    private geometryCache: Map<string, { checksum: string, paths: L.LatLng[][] }> = new Map();

    // State
    private renderCounter = 0; // For cancelling stale async render jobs
    private cities: City[] = []; // Local cache for rendering
    private lastRenderedZoomFloor: number = -1; // [NEW] Track zoom for geometry rebuilds
    private showCityTextures: boolean = true; // [NEW] Default to true

    // [PERF 2026-07-26] 缩放视觉更新节流：'zoom' 动画期每帧最多一次，且缓存已生效值跳过重复写
    private lastStyledTerritoryFloorZoom: number | null = null;
    /** 上次真正刷过的**样式档**（strategic/border/hidden）。同档内换 zoom 值不必重设样式。 */
    private lastTerritoryStyleKey: string | null = null;
    private zoomVisualRafId: number | null = null;

    /** 全图 BFS 结果缓存，供占城增量更新 */
    private hexOwnershipCache: Map<number, City> = new Map();
    private ownershipCacheValid = false;

    // [PERF] Worker for territory calculation
    private worker: Worker;
    private workerMsgId: number = 0;
    private pendingWorkerCallback: ((response: TerritoryResponse) => void) | null = null;
    // [CONFIG] Set to true to enable Worker-based calculation (experimental)
    // [DEBUG] Disabled - Worker may have issues causing missing territory colors
    private static USE_WORKER = false;

    // Event Callbacks
    public onCityClick: ((city: City, e: L.LeafletMouseEvent) => void) | null = null;

    constructor(map: GameMap, factionManager: FactionManager) {
        this.map = map;
        this.factionManager = factionManager;
        startCityFlagWave();   // 据点旗帜飘动的统一时钟（替代逐旗 CSS 动画，见 CityFlagWave.ts）

        const leafletMap = map.getLeafletMap();
        startCityImgFlatten(leafletMap);   // 据点建筑图去位移变换（平移掉帧，见 CityImgFlatten.ts）

        // Create dedicated panes for city ground (z-index 332, below vectorRiverPane 335), city markers (z-index 610) and labels (z-index 660)
        if (!leafletMap.getPane('cityGroundPane')) {
            leafletMap.createPane('cityGroundPane');
            const gp = leafletMap.getPane('cityGroundPane')!;
            gp.style.zIndex = '332';
            gp.style.pointerEvents = 'none';
        }
        if (!leafletMap.getPane('cityPane')) {
            leafletMap.createPane('cityPane');
            leafletMap.getPane('cityPane')!.style.zIndex = '610';
        }
        // 据点旗单独一层：压在奇观(615)、战场(617)之上，军团(620)之下 —— 建筑挡不住旗，旗也不盖武将名
        if (!leafletMap.getPane('cityFlagPane')) {
            leafletMap.createPane('cityFlagPane');
            const fp = leafletMap.getPane('cityFlagPane')!;
            fp.style.zIndex = '618';
            fp.style.pointerEvents = 'none';
        }
        if (!leafletMap.getPane('labelsPane')) {
            leafletMap.createPane('labelsPane');
            leafletMap.getPane('labelsPane')!.style.zIndex = '660';
        }
        // Dedicated pane for territory polygons (below cities)
        if (!leafletMap.getPane('territoryPane')) {
            leafletMap.createPane('territoryPane');
            leafletMap.getPane('territoryPane')!.style.zIndex = '350';
        }

        this.layerGroup = L.layerGroup().addTo(leafletMap);
        this.territoryLayerGroup = L.layerGroup([], { pane: 'territoryPane' }); // Default hidden

        // [PERF] Initialize Territory Worker
        this.worker = new TerritoryWorker();
        this.worker.onmessage = (e: MessageEvent<TerritoryResponse>) => {
            if (this.pendingWorkerCallback) {
                this.pendingWorkerCallback(e.data);
                this.pendingWorkerCallback = null;
            }
        };

        // Setup Zoom Listener for scaling (Real-time 'zoom' instead of 'zoomend')
        // [PERF] 缩放动画期 'zoom' 每秒可触发数十次；合并到每帧一次，避免同帧重复扫全图 marker/领土层
        leafletMap.on('zoom', () => {
            if (this.zoomVisualRafId !== null) return;
            this.zoomVisualRafId = requestAnimationFrame(() => {
                this.zoomVisualRafId = null;
                const _t0 = performance.now();
                this.scheduleCityLabelLayout();
                this.updateTerritoryStyle();
                perfDoctor.note('TerritorySystem.zoomVisual(缩放时城标/领土样式)', performance.now() - _t0, 'src/systems/TerritorySystem.ts:zoom rAF');
            });
        });

        // 缩放结束补一次终值：动画最后一帧可能被 rAF 合并掉
        leafletMap.on('zoomend', () => {
            if (this.zoomVisualRafId !== null) {
                cancelAnimationFrame(this.zoomVisualRafId);
                this.zoomVisualRafId = null;
            }
            this.scheduleCityLabelLayout();
            this.updateTerritoryStyle();
        });


        // [NEW] Geometry Rebuild on Boosted Zoom Range (7-11) Entry/Exit
        leafletMap.on('zoomend', () => {
            const currentZoom = Math.floor(leafletMap.getZoom());
            // Boosted range [7, 11]: 覆盖行军 8/9 + 战斗 10/11，避免 zoom 切换触发全量领土重算
            const wasBoosted = (this.lastRenderedZoomFloor >= 7 && this.lastRenderedZoomFloor <= 11);
            const isBoosted = (currentZoom >= 7 && currentZoom <= 11);

            if (wasBoosted !== isBoosted) {
                console.log(`[TerritorySystem] Zoom boost transition detected (${this.lastRenderedZoomFloor} -> ${currentZoom}). Recomputing territories...`);
                this.update(this.cities);
            }
        });

    }

    public toggleCityTextures(visible: boolean): void {
        this.showCityTextures = visible;
        // Re-render cities to apply changes
        this.update(this.cities);
    }

    // [NEW] Dynamic Style Switching
    // [PERF] 简化领土样式更新：纯色填充 + 简单边框，无 SVG filter / CSS blur
    /** @param force 领土图层刚重建/重新挂载时须重涂，即使缩放档位未变 */
    private updateTerritoryStyle(force = false): void {
        const zoom = this.map.getLeafletMap().getZoom();
        // 只写一次，由据点、旗杆、城名、城内奇观和战场继承。领土样式同档时，素材倍率仍可能变化。
        this.map.getLeafletMap().getPane('mapPane')!.style.setProperty('--strategic-scale', String(strategicZoomScale(zoom)));
        const floorZoom = Math.floor(zoom);
        this.lastStyledTerritoryFloorZoom = floorZoom;

        const isStrategic = floorZoom <= 8;
        const isBorderOnly = floorZoom === 9;
        const isHidden = floorZoom >= 10;

        // 🔴 [2026-08-25 性能修·主人报「战略地图也卡」] 缓存按**样式档**判，不能按 floorZoom 判。
        //    样式只有三档：≤8 strategic / ==9 border / ≥10 hidden。旧写法按整数 zoom 缓存，
        //    于是 ZoomController 战斗镜头 10↔11 每次切档都判定"变了" → 遍历全部领土多边形
        //    setStyle，**而 10 和 11 都是 isHidden、样式完全相同**，纯白花。
        //    （河流层 VectorRiverLayer.updateStyle 是同一个毛病，同日一并修，实测 243ms/次。）
        const styleKey = isHidden ? 'hidden' : isBorderOnly ? 'border' : 'strategic';
        if (!force && this.lastTerritoryStyleKey === styleKey) return;
        this.lastTerritoryStyleKey = styleKey;

        this.territoryLayerGroup.eachLayer((layer: any) => {
            // 领土填充多边形
            if (layer instanceof L.Polygon && (layer as any).factionId) {
                if (isHidden) {
                    layer.setStyle({ fillOpacity: 0 });
                } else if (isBorderOnly) {
                    layer.setStyle({ fillOpacity: 0 });
                } else if (isStrategic) {
                    layer.setStyle({ fillOpacity: 0.4 });
                }
            }

            // 边框线
            if (layer instanceof L.Polyline && !(layer instanceof L.Polygon)) {
                if (isHidden) {
                    layer.setStyle({ opacity: 0, stroke: false });
                } else {
                    layer.setStyle({ opacity: 1.0, stroke: true });
                }
            }
        });
    }

    /**
     * [PERF] Dispatch territory calculation to Worker
     */
    private dispatchToWorker(): Promise<TerritoryResponse> {
        return new Promise((resolve) => {
            const currentZoom = Math.floor(this.map.getLeafletMap().getZoom());

            // Prepare city data for Worker
            const cityData = this.cities.map(c => ({
                id: c.id,
                factionId: c.factionId || 'neutral',
                lat: c.latitude,
                lng: c.longitude,
                type: c.type
            }));

            // Get road hexes from roadRegistry
            let roadHexes: string[] = [];
            if (roadRegistry.isInitialized()) {
                roadHexes = Array.from(roadRegistry.getCustomRoadHexes());
            }

            const request: TerritoryRequest = {
                id: ++this.workerMsgId,
                cities: cityData,
                roadHexes: roadHexes,
                currentZoom: currentZoom
            };

            this.pendingWorkerCallback = resolve;
            this.worker.postMessage(request);
        });
    }

    /**
     * Main Render Loop
     * Calculates territory ownership and renders cities/territories.
     * Async/Chunked to prevent UI freeze.
     */
    public canIncrementalUpdate(): boolean {
        return this.ownershipCacheValid && this.hexOwnershipCache.size > 0;
    }

    /**
     * 占城后增量更新：仅重算邻区 BFS + 局部六角格分配 + 重绘涉及势力（不全图 611 城）
     */
    public async updateIncremental(
        seedCityIds: string[],
        oldFactionIds: string[] = [],
        citiesSnapshot?: City[]
    ): Promise<void> {
        if (citiesSnapshot?.length) {
            this.cities = citiesSnapshot;
        }
        if (!this.canIncrementalUpdate() || seedCityIds.length === 0) {
            await this.update(this.cities);
            return;
        }

        CityAssetManager.setTerritoryWorkActive(true);
        const renderId = ++this.renderCounter;
        const t0 = performance.now();

        try {
            const affected = computeAffectedCityIds(this.cities, seedCityIds);
            const cityLocations = buildCityCoreIndex(this.cities);
            const hexOwnership = new Map(this.hexOwnershipCache);
            const reassignKeys = new Set<number>();
            const cityClaimsMap = new Map<string, ReturnType<typeof computeClaimsForCity>>();

            for (const cityId of affected) {
                const city = this.cities.find((c) => c.id === cityId);
                if (!city) continue;
                const claims = computeClaimsForCity(city, cityLocations);
                cityClaimsMap.set(cityId, claims);
                for (const c of claims) reassignKeys.add(c.key);
            }
            for (const [key, owner] of hexOwnership) {
                if (affected.has(owner.id)) reassignKeys.add(key);
            }
            for (const key of reassignKeys) hexOwnership.delete(key);

            await assignHexesSubset(
                reassignKeys,
                cityClaimsMap,
                this.cities,
                affected,
                hexOwnership,
                () => this.renderCounter !== renderId
            );
            if (this.renderCounter !== renderId) return;

            this.hexOwnershipCache = hexOwnership;
            this.ownershipCacheValid = true;

            const factionsToRedraw = new Set<string>(oldFactionIds.filter(Boolean));
            for (const cityId of affected) {
                const c = this.cities.find((x) => x.id === cityId);
                if (c?.factionId) factionsToRedraw.add(c.factionId);
            }
            for (const key of reassignKeys) {
                const owner = hexOwnership.get(key);
                if (owner?.factionId) factionsToRedraw.add(owner.factionId);
            }

            this.patchFactionTerritoryLayers(factionsToRedraw, hexOwnership);

            for (const seedId of seedCityIds) {
                const city = this.cities.find((c) => c.id === seedId);
                if (!city) continue;
                if (this.cityMarkers.has(city.id)) {
                    if (!this.patchCityMarkerFaction(city)) {
                        this.refreshCityMarker(city);
                        this.updateCityLabel(city);
                    }
                } else {
                    this.refreshCityMarker(city);
                }
            }
            this.updateTerritoryStyle(true);

            console.log(
                `[TerritorySystem] Incremental: seeds=${seedCityIds.length}, affected=${affected.size}, hexes=${reassignKeys.size}, factions=${factionsToRedraw.size}`
            );
            const perf = PerformanceMonitor.getInstance();
            perf.noteAsyncWork('territoryIncremental', performance.now() - t0);
            perf.reportCount('territoryBfsNodesIncremental', reassignKeys.size);
            perf.reportCount('territoryBfsAffectedCities', affected.size);
        } finally {
            CityAssetManager.setTerritoryWorkActive(false);
        }
    }

    private patchFactionTerritoryLayers(
        factionIds: Set<string>,
        hexOwnership: Map<number, City>
    ): void {
        if (factionIds.size === 0) return;

        const toRemove: L.Layer[] = [];
        this.territoryLayerGroup.eachLayer((layer) => {
            const fid = (layer as { factionId?: string }).factionId;
            if (fid && factionIds.has(fid)) toRemove.push(layer);
        });
        toRemove.forEach((l) => this.territoryLayerGroup.removeLayer(l));

        const groupKeys = collectGroupKeysForFactions(hexOwnership, factionIds);
        const factionHexes = hexOwnershipToFactionHexes(hexOwnership, groupKeys);
        const currentZoom = Math.floor(this.map.getLeafletMap().getZoom());
        const renderPolygons = currentZoom <= 8;
        const renderBorders = currentZoom <= 9;
        if (!renderPolygons && !renderBorders) return;

        const territoryPane = 'territory-faction-pane';
        this.ensureFactionPane(territoryPane);

        factionHexes.forEach((hexes, groupKey) => {
            const factionId = groupKey.startsWith('panjun_') ? 'panjun' : groupKey;
            // 🔴 [2026-10-24 主人「叛军是旗帜上没有字」] 叛军（panshu）无主状态：不上领土色/边线
            if (factionId === 'panjun' || isBlankRebelFaction(factionId)) return;

            const color = this.getDisplayFactionColor(factionId);

            if (renderPolygons) {
                const sortedKeys = hexes.map((h) => h.key).sort((a, b) => a - b);
                const checksum = sortedKeys.join('|');
                let totalPaths: L.LatLng[][] = [];
                const cached = this.geometryCache.get(groupKey);
                if (cached && cached.checksum === checksum) {
                    totalPaths = cached.paths;
                } else {
                    totalPaths = this.getMergedPaths(hexes);
                    this.geometryCache.set(groupKey, { checksum, paths: totalPaths });
                }
                const polygon = L.polygon(totalPaths, {
                    stroke: false,
                    fill: true,
                    fillColor: color,
                    fillOpacity: 1,
                    interactive: false,
                    pane: territoryPane,
                });
                (polygon as L.Polygon & { factionId?: string }).factionId = factionId;
                polygon.addTo(this.territoryLayerGroup);
            }

            if (renderBorders) {
                this.renderFactionBorders(
                    hexes,
                    factionId,
                    hexOwnership,
                    territoryPane,
                    this.territoryLayerGroup
                );
            }
        });
    }

    /** 仅绘制据点旗号/标签（启动时先出图，避免全图 BFS 期间地图空白） */
    public async renderCitiesOnly(cities: City[]): Promise<void> {
        this.cities = cities;
        const renderId = ++this.renderCounter;
        await this.renderCityLayersChunked(renderId);
    }

    /** 视口扩展：只追加尚未绘制的据点（拖图后分块补画） */
    public async appendCityMarkers(cities: City[]): Promise<void> {
        const toAdd = cities.filter((c) => !this.cityMarkers.has(c.id));
        if (toAdd.length === 0) return;

        const renderId = ++this.renderCounter;
        const chunkSize = 12;
        let cityIndex = 0;

        while (cityIndex < toAdd.length) {
            // [2026-06-12 性能] 在每批（含第一批）前让出主线程：
            //   appendCityMarkers 由跟拍 moveend 同步调起，第一批 12 城的 renderSingleCity（建 DOM+旗号）
            //   原本卡在镜头帧里（峰值~73ms，慢帧头号「镜头跟随」）。先 yield → 渲染全部异步，镜头帧只剩廉价过滤。
            await new Promise((r) => setTimeout(r, 0));
            if (this.renderCounter !== renderId) return;
            const end = Math.min(cityIndex + chunkSize, toAdd.length);
            for (let i = cityIndex; i < end; i++) {
                const city = toAdd[i];
                // 🔴 [2026-09-12 主人定] 战场已单独存表（`src/data/Battlefields.ts` +
                //    `src/map/BattlefieldLayer.ts`）→ 据点层不再有任何战场特判。
                // 🔴 [2026-09-30 主人令「据点和战场的显现请设计为渐显」] 新出现的据点一律渐显（剧本、乱斗都一样）
                this.renderSingleCity(city, this.layerGroup, this.cityMarkers, this.cityLabels, true);
            }
            cityIndex = end;
        }
        this.scheduleCityLabelLayout();
    }

    public hasCityMarker(cityId: string): boolean {
        return this.cityMarkers.has(cityId);
    }

    public getCityImageContainer(cityId: string): HTMLElement | null {
        const marker = this.cityMarkers.get(cityId);
        return marker?.getElement()?.querySelector('.city-image-container') ?? null;
    }

    /** 仅重算并绘制领土（假定据点层已存在） */
    public async updateTerritoryOnly(cities: City[]): Promise<void> {
        this.cities = cities;
        const renderId = ++this.renderCounter;
        CityAssetManager.setTerritoryWorkActive(true);
        try {
            const hexOwnership = await this.computeHexOwnership(renderId);
            if (!hexOwnership || this.renderCounter !== renderId) return;
            this.hexOwnershipCache = new Map(hexOwnership);
            this.ownershipCacheValid = true;
            await this.renderTerritoryToMap(renderId, hexOwnership);
        } finally {
            CityAssetManager.setTerritoryWorkActive(false);
        }
    }

    private async renderCityLayersChunked(renderId: number): Promise<void> {
        const tempLayerGroup = L.layerGroup();
        const tempCityLabels = new Map<string, L.Marker>();
        const tempCityMarkers = new Map<string, L.Marker>();
        const chunkSize = 12;
        let cityIndex = 0;

        const crossFadeOutMarkers = new Set<L.Marker>();

        while (cityIndex < this.cities.length) {
            if (this.renderCounter !== renderId) return;
            const end = Math.min(cityIndex + chunkSize, this.cities.length);
            for (let i = cityIndex; i < end; i++) {
                const city = this.cities[i];
                // 🔴 [2026-09-12 主人定] 战场已单独存表 → 据点层不再有战场特判。
                const spriteNow = TerritorySystem.hasCitySprite(city);
                const sigNow = TerritorySystem.citySignature(city);
                if (this.cityMarkers.has(city.id) && this.cityRenderedSig.get(city.id) === sigNow) {
                    // 已有 marker 且样貌状态/城级/风格均没变：保留，不重新建 DOM，避免打断正在播放的渐显动画或产生重绘闪烁
                    const existingMarker = this.cityMarkers.get(city.id)!;
                    const existingLabel = this.cityLabels.get(city.id);
                    tempCityMarkers.set(city.id, existingMarker);
                    if (existingLabel) {
                        tempCityLabels.set(city.id, existingLabel);
                        this.updateCityLabel(city);
                    }
                    continue;
                }
                // 🔴 [2026-09-30 主人令「据点和战场的显现请设计为渐显」]
                //    ① 新出现的据点一律渐显（剧本、乱斗都一样）；
                //    ② 剧本推进到这座城的年代、「灰字名字」变成完整据点时：城图与旗帜渐显，名字不闪；
                //    ③ 🔴 [2026-10-20 主人令「升级的时候，要渐显。不要一下变」]
                //       已在场的小城到达建城年升级为大城/中城时：新城的城池建筑渐显（1.2s），
                //       旧小城建筑同步渐隐（1.2s）后再卸载，旗帜与城名保持稳定不闪烁。
                const hadMarker = this.cityMarkers.has(city.id);
                const wasSpriteShown = hadMarker && this.citySpriteShown.get(city.id) === true;
                const isUpgradeCrossFade = wasSpriteShown && spriteNow;
                if (isUpgradeCrossFade) {
                    const oldMarker = this.cityMarkers.get(city.id);
                    if (oldMarker) {
                        crossFadeOutMarkers.add(oldMarker);
                        const oldGround = (oldMarker as any)._groundMarker as L.Marker | undefined;
                        if (oldGround) crossFadeOutMarkers.add(oldGround);
                    }
                }
                this.renderSingleCity(
                    city,
                    tempLayerGroup,
                    tempCityMarkers,
                    tempCityLabels,
                    true,
                    !hadMarker,
                    isUpgradeCrossFade
                );
            }
            cityIndex = end;
            if (cityIndex < this.cities.length) {
                await new Promise((r) => setTimeout(r, 0));
            }
        }
        if (this.renderCounter !== renderId) return;

        const markerLayers: L.Layer[] = [];
        tempLayerGroup.eachLayer((l) => markerLayers.push(l));

        const keptLayers = new Set<L.Layer>();
        for (const m of tempCityMarkers.values()) {
            keptLayers.add(m);
            const gm = (m as any)._groundMarker as L.Marker | undefined;
            if (gm) keptLayers.add(gm);
            const fm = (m as any)._flagMarker as L.Marker | undefined;
            if (fm) keptLayers.add(fm);
        }
        for (const l of tempCityLabels.values()) keptLayers.add(l);

        // 仅卸载不再显示的旧 marker/label（保留的 marker 原地不动；升级叠化中的旧城延迟渐隐卸载）
        const staleLayers: L.Layer[] = [];
        this.layerGroup.eachLayer((l) => {
            if (!keptLayers.has(l) && !crossFadeOutMarkers.has(l as L.Marker)) {
                staleLayers.push(l);
            }
        });

        for (const layer of markerLayers) {
            layer.addTo(this.layerGroup);
        }
        for (const layer of staleLayers) {
            this.layerGroup.removeLayer(layer);
        }
        for (const oldMarker of crossFadeOutMarkers) {
            const oldEl = oldMarker.getElement();
            if (oldEl) {
                oldEl.style.pointerEvents = 'none';
                oldEl.querySelector('.city-flag-pole')?.remove();
                const oldStack = oldEl.querySelector('.city-building-stack') ?? oldEl.querySelector('.city-image-container');
                oldStack?.classList.remove('map-fade-in');
                oldStack?.classList.add('map-fade-out');
            }
            window.setTimeout(() => {
                if (this.layerGroup.hasLayer(oldMarker)) {
                    const oldGround = (oldMarker as any)._groundMarker as L.Marker | undefined;
            if (oldGround) this.layerGroup.removeLayer(oldGround);
            this.layerGroup.removeLayer(oldMarker);
                }
            }, 1220);
        }

        this.cityMarkers = tempCityMarkers;
        this.cityLabels = tempCityLabels;
        // 攻城放大状态跟随全量重绘（2026-07-18）：临时层渲染时 marker 未上图，getElement() 为空，
        // renderSingleCity 里的补回不生效——必须在原子换层后统一补回，否则战斗中据点"提前恢复"
        for (const cityId of this.siegeZoomedCities) {
            for (const el of this.cityZoomRoots(cityId)) el.classList.add('city-under-siege');
        }
        this.scheduleCityLabelLayout();
    }

    private async swapTerritoryLayers(renderId: number, tempTerritoryLayerGroup: L.LayerGroup): Promise<void> {
        const territoryLayers: L.Layer[] = [];
        tempTerritoryLayerGroup.eachLayer((l) => territoryLayers.push(l));
        this.territoryLayerGroup.clearLayers();
        const SWAP_BATCH = 35;
        for (let ti = 0; ti < territoryLayers.length; ) {
            if (this.renderCounter !== renderId) return;
            const tEnd = Math.min(ti + SWAP_BATCH, territoryLayers.length);
            for (; ti < tEnd; ti++) territoryLayers[ti].addTo(this.territoryLayerGroup);
            if (ti < territoryLayers.length) {
                await new Promise((r) => setTimeout(r, 0));
            }
        }
        this.updateTerritoryStyle(true);
    }

    private async renderTerritoryToMap(
        renderId: number,
        hexOwnership: Map<number, City>
    ): Promise<void> {
        const currentZoom = Math.floor(this.map.getLeafletMap().getZoom());
        const renderPolygons = currentZoom <= 8;
        const renderBorders = currentZoom <= 9;
        if (!renderPolygons && !renderBorders) {
            this.territoryLayerGroup.clearLayers();
            return;
        }

        const factionHexes = new Map<string, { q: number; r: number; key: number }[]>();
        hexOwnership.forEach((city, key) => {
            const { q, r } = GridSystem.getCoordsFromKey(key);
            const fid = city.factionId || 'neutral';
            const groupKey = fid === 'panjun' ? `panjun_${city.id}` : fid;
            if (!factionHexes.has(groupKey)) factionHexes.set(groupKey, []);
            factionHexes.get(groupKey)!.push({ q, r, key });
        });

        const tempTerritoryLayerGroup = L.layerGroup();
        const territoryPane = 'territory-faction-pane';
        this.ensureFactionPane(territoryPane);

        const entries = Array.from(factionHexes.entries());
        const FACTIONS_PER_SLICE = 5;
        for (let fi = 0; fi < entries.length; ) {
            if (this.renderCounter !== renderId) return;
            const sliceEnd = Math.min(fi + FACTIONS_PER_SLICE, entries.length);
            for (let j = fi; j < sliceEnd; j++) {
                const [groupKey, hexes] = entries[j];
                const factionId = groupKey.startsWith('panjun_') ? 'panjun' : groupKey;
                // 🔴 [2026-10-24] 叛军（panshu）无势力色：不画领土色块、不画边界线
                if (factionId === 'panjun' || isBlankRebelFaction(factionId)) continue;

                const color = this.getDisplayFactionColor(factionId);

                if (renderPolygons) {
                    const sortedKeys = hexes.map((h) => h.key).sort((a, b) => a - b);
                    const checksum = sortedKeys.join('|');
                    let totalPaths: L.LatLng[][] = [];
                    const cached = this.geometryCache.get(groupKey);
                    if (cached && cached.checksum === checksum) {
                        totalPaths = cached.paths;
                    } else {
                        totalPaths = this.getMergedPaths(hexes);
                        this.geometryCache.set(groupKey, { checksum, paths: totalPaths });
                    }
                    const polygon = L.polygon(totalPaths, {
                        stroke: false,
                        fill: true,
                        fillColor: color,
                        fillOpacity: 1,
                        interactive: false,
                        pane: territoryPane,
                    });
                    (polygon as L.Polygon & { factionId?: string }).factionId = factionId;
                    polygon.addTo(tempTerritoryLayerGroup);
                }

                if (renderBorders) {
                    this.renderFactionBorders(
                        hexes,
                        factionId,
                        hexOwnership,
                        territoryPane,
                        tempTerritoryLayerGroup
                    );
                }
            }
            fi = sliceEnd;
            if (fi < entries.length) {
                await new Promise((r) => setTimeout(r, 0));
            }
        }

        await this.swapTerritoryLayers(renderId, tempTerritoryLayerGroup);
    }

    private async computeHexOwnership(renderId: number): Promise<Map<number, City> | null> {
        const hexOwnership = new Map<number, City>();
        const cityHexCounts = new Map<string, number>();

        // Initialize counts
        this.cities.forEach(c => cityHexCounts.set(c.id, 0));

        // ==================================================================================
        // [PERF] Worker Mode - Dispatch to background thread
        // ==================================================================================
        if (TerritorySystem.USE_WORKER && this.cities.length > 0) {
            console.log('[TerritorySystem] Using Worker for territory calculation...');
            const workerResult = await this.dispatchToWorker();

            // Check if still valid
            if (this.renderCounter !== renderId) return null;

            // Convert Worker result back to hexOwnership format
            const cityMap = new Map<string, City>();
            this.cities.forEach(c => cityMap.set(c.id, c));

            for (const [cityId, keys] of Object.entries(workerResult.ownership)) {
                const city = cityMap.get(cityId);
                if (city) {
                    for (const key of keys) {
                        hexOwnership.set(key, city);
                    }
                    cityHexCounts.set(cityId, keys.length);
                }
            }

            // Debug: Log what we got from Worker
            console.log(`[TerritorySystem Worker] Received ${Object.keys(workerResult.ownership).length} cities, ${hexOwnership.size} hexes`);
            PerformanceMonitor.getInstance().reportCount('territoryBfsNodesFull', hexOwnership.size);

            if (this.renderCounter !== renderId) return null;
            return hexOwnership;
        } else {
            // ==================================================================================
            // 1. Territory Calculation Logic (BFS Expansion) - Main Thread Fallback
            // ==================================================================================

            // Build City CORE Index for Blocking Logic (Center + Ring 1)
            const cityLocations = new Map<number, string>(); // spatialKey -> factionId
            const hexDirs = [
                { q: 0, r: 0 }, // Center
                { q: 1, r: 0 }, { q: 1, r: -1 }, { q: 0, r: -1 },
                { q: -1, r: 0 }, { q: -1, r: 1 }, { q: 0, r: 1 } // 6 Neighbors
            ];
            this.cities.forEach(c => {
                const axial = GridSystem.latLngToAxial(c.latitude, c.longitude);
                hexDirs.forEach(dir => {
                    const key = GridSystem.getSpatialKey(axial.q + dir.q, axial.r + dir.r);
                    // Only set if not already owned by another city (first claim wins for blocking)
                    if (!cityLocations.has(key)) {
                        cityLocations.set(key, c.factionId);
                    }
                });
            });

            // Generate all potential claims
            interface Claim {
                key: number; // [OPTIMIZATION] int key
                hexCenter: { lat: number, lng: number };
                city: City;
                rawDist: number;
            }
            let allClaims: Claim[] = [];

            let bfsCityIndex = 0;
            const BFS_CITIES_PER_SLICE = 6;
            const expandCityTerritoryBFS = async (): Promise<void> => {
                if (this.renderCounter !== renderId) return;
                const sliceEnd = Math.min(bfsCityIndex + BFS_CITIES_PER_SLICE, this.cities.length);
                for (let i = bfsCityIndex; i < sliceEnd; i++) {
                const city = this.cities[i];
                const centerAxial = GridSystem.latLngToAxial(city.latitude, city.longitude);

                const openSet = [{ q: centerAxial.q, r: centerAxial.r, cost: 0 }];
                const centerKey = GridSystem.getSpatialKey(centerAxial.q, centerAxial.r);
                const centerDist = 0;
                allClaims.push({
                    key: centerKey,
                    hexCenter: GridSystem.axialToLatLng(centerAxial.q, centerAxial.r),
                    city: city,
                    rawDist: centerDist
                });

                // [OPTIMIZATION] Integer Key for visited set
                const visited = new Map<number, number>();
                visited.set(centerKey, 0);

                // [NEW] 3-Level / 5-Type Classification
                // Level 1 (3 Radius): Big City
                // Level 2 (2 Radius): Medium City, Pass
                // Level 3 (1 Radius): Small City, Ferry

                let maxRadius = 1;

                // Use strict matching first, fall back to keywords for legacy safety
                const cityType = city.type.toLowerCase();

                if (cityType === 'big_city' || cityType.includes('big') || cityType.includes('capital')) {
                    maxRadius = 3;
                } else if (cityType === 'medium_city' || cityType === 'pass' || cityType.includes('medium')) {
                    // Medium City & Pass -> 2
                    maxRadius = 2;
                } else {
                    // Small City, Ferry, and others -> 1
                    maxRadius = 1;
                }

                // [NEW] Zoom Boost: REMOVED as per user request (Strict 1/2/3 rings)
                // const currentZoom = Math.floor(this.map.getLeafletMap().getZoom());
                // if (currentZoom >= 7 && currentZoom <= 9) {
                //    maxRadius += 1;
                // }

                // [DEBUG] Track last rendered zoom
                const currentZoom = Math.floor(this.map.getLeafletMap().getZoom());
                if (this.lastRenderedZoomFloor === -1 || i === 0) { // Update once per loop
                    this.lastRenderedZoomFloor = currentZoom;
                }

                // Rebels can optionally be restricted to 1
                if (city.factionId === 'panjun') {
                    // maxRadius = 1; // Un-comment if rebels must be small
                }

                const MAX_TERRITORY_COST = maxRadius;

                // Access Global Road Registry (assuming it's available or imported)
                // If import is needed, we should add it. For now, try/catch or window.
                const roadRegistry = (window as any).roadRegistry;

                // ------------------------------------------------------------------
                // STRICT RADIUS MODE: No wireless connection or road extensions.
                // Territory is limited to a circle of maxRadius from city center.
                // ------------------------------------------------------------------

                let head = 0;
                while (head < openSet.length) {
                    const curr = openSet[head++];
                    const dirs = [
                        { q: 1, r: 0 }, { q: 1, r: -1 }, { q: 0, r: -1 },
                        { q: -1, r: 0 }, { q: -1, r: 1 }, { q: 0, r: 1 }
                    ];

                    // ---------------------------------------------------------
                    // STRICT BFS: Simple radius-limited expansion.
                    // All hexes beyond maxRadius are rejected.
                    // ---------------------------------------------------------
                    for (const dir of dirs) {
                        const nq = curr.q + dir.q;
                        const nr = curr.r + dir.r;
                        const nKey = GridSystem.getSpatialKey(nq, nr);

                        // 1. Identify "Terrain" vs "Road"
                        const nextRoadKey = `${nq},${nr}`;
                        const currRoadKey = `${curr.q},${curr.r}`;
                        let isNextRoad = false;
                        let isCurrRoad = false;

                        if (roadRegistry) {
                            const customRoads = roadRegistry.getCustomRoadHexes();
                            // Check strict road membership ONLY (No Driveway)
                            isNextRoad = customRoads.has(nextRoadKey);
                            isCurrRoad = customRoads.has(currRoadKey);
                        }

                        // 2. Determine Step Cost & Permissions
                        let stepCost = 1.0;

                        if (isCurrRoad && isNextRoad) {
                            // Road -> Road (Conductive)
                            stepCost = 0.05;
                        } else if (!isCurrRoad && isNextRoad) {
                            // Terrain -> Road (Entry)
                            stepCost = 0.05;
                        } else if (isCurrRoad && !isNextRoad) {
                            // Road -> Terrain (Insulated Exit)
                            // CRITICAL FIX: Check if CURRENT road position is outside core.
                            // If we're on a road OUTSIDE the core, NEVER expand to terrain.
                            const distCurr = GridSystem.getDistance(centerAxial, { q: curr.q, r: curr.r });
                            if (distCurr > maxRadius) {
                                // We're on a road outside the core - block ALL terrain expansion
                                stepCost = 999;
                            } else {
                                // We're on a road inside the core - allow filling core terrain
                                const distNext = GridSystem.getDistance(centerAxial, { q: nq, r: nr });
                                if (distNext <= maxRadius) {
                                    stepCost = 1.0; // Allow filling core
                                } else {
                                    stepCost = 10.0; // Block spreading outside core
                                }
                            }
                        } else {
                            // Terrain -> Terrain (Normal Spread)
                            stepCost = 1.0;
                        }

                        // 3. Determine Limit
                        // STRICT MODE: Limit is always maxRadius. No infinite roads.
                        let limit = maxRadius;

                        // Blocking Rule: Cannot pass through Enemy City Core
                        const occupantFaction = cityLocations.get(nKey);
                        if (occupantFaction && occupantFaction !== city.factionId) {
                            stepCost = 999;
                        }

                        const newCost = curr.cost + stepCost;

                        // HARD PHYSICAL DISTANCE CHECK (Universal)
                        // Enforce strict physical distance limit for ALL hexes (including roads)
                        // This prevents any extension beyond the defined circle (1/2/3).
                        const physicalDist = GridSystem.getDistance(centerAxial, { q: nq, r: nr });
                        if (physicalDist > maxRadius) {
                            continue; // Skip - beyond physical core radius
                        }

                        if (newCost <= limit) {
                            if (!visited.has(nKey) || newCost < visited.get(nKey)!) {
                                visited.set(nKey, newCost);
                                openSet.push({ q: nq, r: nr, cost: newCost });

                                allClaims.push({
                                    key: nKey,
                                    hexCenter: GridSystem.axialToLatLng(nq, nr),
                                    city: city,
                                    rawDist: newCost
                                });
                            }
                        }
                    }
                }
                }
                bfsCityIndex = sliceEnd;
                if (bfsCityIndex < this.cities.length) {
                    await new Promise(r => setTimeout(r, 0));
                    return expandCityTerritoryBFS();
                }
            };
            await expandCityTerritoryBFS();
            if (this.renderCounter !== renderId) return null;

            // 2. Iterative Assignment (Optimized Round-Robin)
            const assignedHexes = new Set<number>();
            const totalUniqueHexes = new Set(allClaims.map(c => c.key)).size;
            PerformanceMonitor.getInstance().reportCount('territoryBfsNodesFull', totalUniqueHexes);

            // Group claims by city
            const cityClaimsMap = new Map<string, Claim[]>();
            this.cities.forEach(c => cityClaimsMap.set(c.id, []));
            for (const claim of allClaims) {
                cityClaimsMap.get(claim.city.id)?.push(claim);
            }
            // Sort each city's claims (Best/Closest first)
            for (const list of cityClaimsMap.values()) {
                list.sort((a, b) => {
                    if (Math.abs(a.rawDist - b.rawDist) > 0.001) return a.rawDist - b.rawDist;
                    return a.key - b.key; // Integer comparison
                });
            }

            const cityClaimIndices = new Map<string, number>();
            this.cities.forEach(c => cityClaimIndices.set(c.id, 0));

            // [PERF-FIX] Pre-build O(1) city lookup to replace O(n) find() inside the hot loop
            const cityById = new Map<string, City>();
            this.cities.forEach(c => cityById.set(c.id, c));

            // Candidate Pool: Best active claim for each city
            let candidatePool = new Map<string, Claim>();
            for (const city of this.cities) {
                const list = cityClaimsMap.get(city.id)!;
                if (list.length > 0) candidatePool.set(city.id, list[0]);
            }

            let opsSinceYield = 0;

            while (assignedHexes.size < totalUniqueHexes && candidatePool.size > 0) {
                let bestCityId: string | null = null;
                let minScore = Infinity;

                for (const [cityId, claim] of candidatePool.entries()) {
                    // Skip taken hexes
                    let activeClaim = claim;
                    while (assignedHexes.has(activeClaim.key)) {
                        const list = cityClaimsMap.get(cityId)!;
                        const idx = cityClaimIndices.get(cityId)! + 1;
                        cityClaimIndices.set(cityId, idx);
                        if (idx < list.length) {
                            activeClaim = list[idx];
                            candidatePool.set(cityId, activeClaim);
                        } else {
                            candidatePool.delete(cityId);
                            activeClaim = null as any;
                            break;
                        }
                    }
                    if (!activeClaim) continue;

                    // Score Validation
                    // Priority Rule: Physical Rings (1, 2, 3) always beat distant claims (Roads).
                    // "If both are large cities, prioritize 1 circle, 2 circle, 3 circle."

                    // Calculate Physical Distance (Manhattan/Axial)
                    // [PERF-FIX] Use O(1) map lookup instead of O(n) find()
                    const { q: hq, r: hr } = GridSystem.getCoordsFromKey(activeClaim.key);
                    const cityRef = cityById.get(cityId)!;
                    const physicalDist = GridSystem.getDistance(
                        GridSystem.latLngToAxial(cityRef.latitude, cityRef.longitude),
                        { q: hq, r: hr }
                    );

                    let score = activeClaim.rawDist;

                    // Apply Tier Priority Bonuses based on Physical Distance
                    // This ensures a city always owns its Rings 1/2/3 against an intruder from a road.
                    if (physicalDist <= 1) score -= 2000;
                    else if (physicalDist <= 2) score -= 1000;
                    else if (physicalDist <= 3) score -= 500;

                    // Minor tie-breaker using actual cost
                    if (score < minScore) {
                        minScore = score;
                        bestCityId = cityId;
                    } else if (score === minScore && bestCityId) {
                        // Tie-break: Prefer smaller ID or lower rawDist
                        if (activeClaim.rawDist < candidatePool.get(bestCityId)!.rawDist) {
                            bestCityId = cityId;
                        }
                    }
                }

                if (!bestCityId) break;

                const winnerClaim = candidatePool.get(bestCityId)!;
                hexOwnership.set(winnerClaim.key, winnerClaim.city);
                assignedHexes.add(winnerClaim.key);
                cityHexCounts.set(bestCityId, (cityHexCounts.get(bestCityId) || 0) + 1);

                const list = cityClaimsMap.get(bestCityId)!;
                const idx = cityClaimIndices.get(bestCityId)! + 1;
                cityClaimIndices.set(bestCityId, idx);
                if (idx < list.length) {
                    candidatePool.set(bestCityId, list[idx]);
                } else {
                    candidatePool.delete(bestCityId);
                }

                // Time Slicing
                opsSinceYield++;
                if (opsSinceYield > 80) {
                    if (this.renderCounter !== renderId) return null;
                    opsSinceYield = 0;
                    await new Promise(r => setTimeout(r, 0));
                }
            }
        } // End of else (main-thread BFS fallback)

        if (this.renderCounter !== renderId) return null;
        return hexOwnership;
    }

    public async update(cities: City[]): Promise<void> {
        this.cities = cities;
        const renderId = ++this.renderCounter;
        CityAssetManager.setTerritoryWorkActive(true);
        try {
            await this.renderCityLayersChunked(renderId);
            if (this.renderCounter !== renderId) return;

            const hexOwnership = await this.computeHexOwnership(renderId);
            if (!hexOwnership) return;

            this.hexOwnershipCache = new Map(hexOwnership);
            this.ownershipCacheValid = true;
            await this.renderTerritoryToMap(renderId, hexOwnership);
        } finally {
            CityAssetManager.setTerritoryWorkActive(false);
        }
    }

    /**
     * 🔴 [2026-09-19 主人定] **战场攻城战的标注套用据点样式**。
     *
     * 主人原话：「这种战场攻城战，标注上，套用大中小城寨哪个据点的样式就行。」
     *   → 战场标牌平时画「战场形态」（拒马/尸体/骨骸/火把…）；
     *     但**攻城战**是打一座 **砦/城**，它该长成据点那样（大城/中城/小城/城寨/险要），
     *     而不是一堆残骸。
     *
     * 开着「写实据点」时跟据点一样用自己画的图，文化取离战场最近那座据点的。关掉时走下面这套：
     * 本方法把**据点自己那套组装**原样借出去给 `BattlefieldLayer` 用 ——
     * 样式判据（`resolveCityDeBuildingStyle`）、城墙石/木（`shouldUseStoneWall`）、
     * 中心城堡（日本/青藏/62 文明）与四种组装（大城/中城/险要/小城/城寨）
     * **一个字都没复制**，全走 `renderSingleCity` 正在用的同一批函数，
     * 因此战场上的砦与真正的据点在图上长得一模一样、且以后改据点样式两边一起变。
     *
     * @param bfId     战场 id（同时当随机种子：同一个战场每局长得一样，各战场互不相同）
     * @param cityType 「大中小城寨」档：big_city / medium_city / small_city / stockade / pass
     * @param factionId 归属方（决定中心城堡的文明素材；不传则不套中心城堡）
     */
    public buildSiegeCastleStackHtml(bfId: string, cityType: CityType, factionId?: string | null): string {
        const bf = BATTLEFIELDS.find((b) => b.id === bfId);
        if (!bf) return '';
        const look = paintedCityLook({ id: bf.id, type: cityType, lat: bf.lat, lng: bf.lng, buildingStyle: nearestCityCulture(bf.lat, bf.lng) });
        if (look) return look.groundHtml + look.buildingHtml;
        const region = getCityRegion({ latitude: bf.lat, longitude: bf.lng });
        // 合成一个「只为画据点样式」的 City：战场没有势力/建筑风格字段，
        // 风格由 region 推导（与据点「未显式配 buildingStyle 时」完全同一条路）。
        const virtual = {
            id: bf.id,
            name: bf.name,
            factionId: factionId ?? '',
            latitude: bf.lat,
            longitude: bf.lng,
            type: cityType,
            troops: 0,
            region,
        } as unknown as City;
        const baseSize = getCitySiegeBaseSize(cityType);
        let useStoneWall = false;   // 小城石墙／木栅：按建筑风格（封建时代口径），在 deStyle 算出后赋值
        const isJapan = !!region?.includes('JAPAN');
        const isTibet = !!region?.includes('TIBET');
        // 🔴 [2026-10-03 主人令「请把所有的中城和大城的都设计为城堡居中」] 中城/大城一律城堡居中
        //    （原来只有日本/青藏文化区与代表名城名册里的城才居中放城堡，其余中城/大城九建筑全是普通建筑）。
        // 🔴 [2026-10-03 主人令「**所有小城不能有城堡**，但是如果有著名的城堡建筑，可以视为特殊建筑」]
        //    ⇒ 小城（small_city）一律不画居中城堡 —— 日本/青藏文化区与代表名城名册里的**小城**也不再例外
        //      （原口径下 64 座小城中间有城堡：名册 9 + 日本 14 + 青藏 41）。
        //      小城若确有著名城堡（斯巴达堡垒、维尔纽斯城堡、波斯波利斯宫堡、因瓦王城、苏萨王城…），
        //      走「**特殊建筑（城内奇观）**」那条路 —— 见 `src/data/CityWonders.ts`。
        // 🔴 [2026-10-13 主人令] 日本建筑风格的小城例外：**城心放一个城堡**（与 `cityStackParams` 同一口径）。
        const centerCastle = cityType === 'small_city'
            ? isJapan
            : (isJapan || isTibet || cityType === 'big_city' || cityType === 'medium_city');
        const deStyle = resolveCityDeBuildingStyle(bf.id, cityType, region, bf.lat, bf.lng, undefined);
        // 传 bf.id：逐城石墙例外（同上）
        useStoneWall = smallCityUsesStoneWall(deStyle, undefined, region, bf.id);
        const faction = factionId ?? '';
        if (deStyle) {
            if (cityType === 'big_city') {
                return buildDeBigCityStackHtml(baseSize, bf.id, deStyle, centerCastle, faction, region, undefined);
            }
            if (cityType === 'medium_city') {
                return buildDeMediumCityStackHtml(baseSize, bf.id, deStyle, centerCastle, faction, region, undefined);
            }
            if (cityType === 'pass') {
                return buildDePassStackHtml(baseSize, bf.id, deStyle, faction, region, false);
            }
            if (cityType === 'stockade') {
                return buildDeStockadeStackHtml(baseSize, bf.id, deStyle, undefined, undefined, undefined, undefined, stockadeFenceCtx(bf.id, bf.lat, bf.lng));
            }
            return buildDeSmallCityStackHtml(baseSize, bf.id, deStyle, useStoneWall, centerCastle, faction, region, undefined);
        }
        // 无 DE 组合（不支持的类型）→ 与据点一样退回整图；战场没有 image，返回空串由调用方兜底
        void virtual;
        return '';
    }

    private renderSingleCity(
        city: City,
        targetLayerGroup: L.LayerGroup,
        markersMap: Map<string, L.Marker>,
        labelsMap: Map<string, L.Marker>,
        fadeIn: boolean = false,
        labelFadeIn: boolean = fadeIn,
        buildingOnlyFadeIn: boolean = false
    ): void {
        const spriteNow = TerritorySystem.hasCitySprite(city);
        this.citySpriteShown.set(city.id, spriteNow);
        this.cityRenderedSig.set(city.id, TerritorySystem.citySignature(city));
        const color = this.factionManager.getFactionColor(city.factionId);
        // [USER REQUEST] Use original coordinates instead of snapping to hex center
        const displayLat = city.latitude;
        const displayLng = city.longitude;

        // Size Logic: 大城 140 / 中城与险要 120 / 小城 100 / 城寨 80（严格由 city.type 决定）
        let baseSize = 100;
        switch (city.type) {
            case 'big_city':
                baseSize = 120;      // 2026-10-01 主人定：大城 140→120（ZOOM9）
                break;
            case 'medium_city':
                baseSize = 110;      // 2026-10-01 主人定：中城 120→110（ZOOM9）
                break;
            case 'pass':             // 险要维持原 120
                baseSize = 120;
                break;
            case 'small_city':
                baseSize = 100;
                break;
            case 'stockade':     // 🔴 [2026-10-08 主人「城寨应该小一点」] 100→80
                baseSize = 80;
                break;
            default:
                baseSize = 100;
        }

        // [2026-09-03 主人] 中原/北方/江南小城用中城同款石墙（默认木栅）；[2026-09-11 主人] 希腊文明古国小城也用石墙
        // 🔴 [2026-10-11] 派生参数抽到 cityStackParams（战术模式攻城战摆城同调，一份不漂移）
        const { cityRegion, centerCastle, deStyle, useStoneWall } = cityStackParams(city);

        // Assets (Using CSS Classes for better performance instead of inline Base64)
        const flagClass = resolveCityFlagClass(city);

        // 🔴 [2026-10-26 主人报「这么多这种问题，请修复」] 据点旗兜底染色：
        //    画到哪座城，该城势力的旗号还没染色就立即排队（幂等）——避免大面积停在
        //    「已抠绿未染色」的中性占位（旗布透明、只剩旗杆和字，看上去没有颜色）。
        CityAssetManager.requestFactionFlagTint(city.factionId);

        // 🔴 [2026-10-24 主人令「函谷关是吴越，错误」「潼关是太行，错误」]
        //   历史模式的旗号时代名按**本据点建筑文化**取（同一势力的中原/江南据点各用各的时代名），
        //   所以旗号文字要带上据点的 buildingStyle；这个值同时写进旗面元素的 data 属性，
        //   跨时代重刷（patchFactionFlagTexts）时不用回头查 CityManager 也能算对。
        const cityBuildingStyle = (city as City & { buildingStyle?: string }).buildingStyle ?? city.region;
        const flagText = CityAssetManager.getProcessedFlagText(city.factionId, cityBuildingStyle);
        const look = this.showCityTextures && spriteNow ? paintedCityLook(TerritorySystem.paintedSource(city)) : null;
        const flagPole = CityAssetManager.getProcessedPole() || '';

        // 🔴 [2026-09-12 主人定] 战场已单独存表（`src/data/Battlefields.ts`）→ 据点一律有势力、一律插旗。
        //    （原「战场没有势力不用插旗」的 `showFlag` 特判已撤销。）
        // 🔴 [2026-09-27 主人「怎么每次都把旗帜和旗杆分开」] 旗杆与旗面**同一个判断**：没到年代的据点两样都不画。
        const showFlag = TerritorySystem.hasCitySprite(city);

        const flagFrameWidth = 32;
        const flagFrameHeight = 40;
        const flagScale = 1.4; // Keep at 1.4 for correct sprite sheet math
        const visualScale = 1.2; // [USER REQUEST] Enlarge flag for better visibility
        // 自己画的据点是俯视的，城墙挡不住旗杆，整根都露在外面，所以杆只比旗面长一点点（2026-12-25 主人「旗杆是不是有点高」）
        const poleHeight = look ? 52 : flagFrameHeight * flagScale * 1.2 * visualScale;
        const flagDrop = poleHeight * 0.077;   // 旗面从铜矛头底下挂起

        const flagTextOverlay = (flagText) ? `
                 <div class="city-flag-body city-flag-text-overlay" style="
                     position: absolute; top: 0; left: 0; width: 100%; height: 100%;
                     background-image: url('${flagText}');
                     background-size: ${128 * flagScale}px ${240 * flagScale}px;
                     background-position-x: 0;
                     background-position-y: ${-160 * flagScale}px;
                     background-repeat: no-repeat;
                     image-rendering: auto !important;
                     z-index: 11;
                 "></div>` : '';

        // 旗面图走样式类（FlagStyleInjector），不内联，一张四帧一行

        const flagBodyHtml = `
                     <div class="city-flag-body ${flagClass}" data-building-style="${cityBuildingStyle ?? ''}" style="
                         position: absolute;
                         top: ${15 + flagDrop}px;
                         left: 50%;
                         transform: translateX(0.6px) scale(${visualScale});
                         transform-origin: top left;
                         width: ${flagFrameWidth * flagScale}px;
                         height: ${flagFrameHeight * flagScale}px;
                         background-size: ${128 * flagScale}px ${flagFrameHeight * flagScale}px;
                         background-position: 0 0;
                         background-repeat: no-repeat;
                         z-index: 10;
                     ">
                         ${flagTextOverlay}
                     </div>`;

        // [RESTORED] Calculate transform for city image
        const baseTransform = OrientationSystem.getCityImageTransform(city.longitude);
        let transform = (baseTransform === 'none') ? '' : baseTransform;
        if (city.mirror) {
            transform = `scaleX(-1) ${transform}`;
        }
        if (!transform.trim()) transform = 'none';

        // 🔴 [2026-10-03 主人令「大中小城寨，战场都要随机镜像。PASS不要随机镜像」]
        //    大/中/小/城寨**整座左右翻一次**（`city.mirror` 每局随机掷一次，见 GameAppCityLoader）；
        //    险要（pass）**不吃这层** —— 它照旧只认数据里的 mirror，已在 `buildDePassStackHtml` 里翻过。
        //    翻转挂在建筑摞里面一层：`.city-building-stack` 自己的 transform 是攻城/停驻放大用的，不能动。
        //    自己画的据点光影方向是画死的，不翻，靠不同变体区分。
        const settlementMirror = !look && city.type !== 'pass' && !!city.mirror;

        const terrainClass = getCityImageContainerClass(city.id);
        const sizeClass = getCityMarkerSizeClass(city.type);
        const wholeAnimClass = (fadeIn && !buildingOnlyFadeIn) ? 'map-fade-in' : '';
        const stackAnimClass = (fadeIn && buildingOnlyFadeIn) ? ' map-fade-in' : '';
        const containerClass = [terrainClass, sizeClass, wholeAnimClass].filter(Boolean).join(' ');

        /**
         * 🔴 [2026-10-09 主人令「旗帜不要被建筑遮挡」——**旗面与旗杆一起修**]
         *
         * 病根在**奇观层**：旗原先挂在据点 marker（`cityPane` z-index 610）里，
         * 而奇观 marker 在 `monumentPane` **615** —— 顺化皇城那类「奇观压在据点上」的城，
         * 整面旗（连旗杆）被奇观塔盖住。实测（富春·顺化皇城，zoom 11）：旗面矩形 25 个采样点里
         * **20 个点命中的是奇观图**，只有 5 个点命中旗面。同 marker 内部抬 z-index 治不了跨 pane 遮挡。
         *
         * 处置：旗单独一个 marker，放在 `cityFlagPane`（618）—— 奇观、战场之上，军团之下，
         * 所以建筑挡不住旗，攻城时旗也不会盖住武将名。marker 是 0×0、锚点就是据点坐标。
         *   · 自己画的据点：旗杆和旗面一起放这里，杆底落在北墙里侧（`flagBaseUp`）；
         *     据点放大时旗跟着北墙往上挪（city-marker.css 的 --flag-up）。
         *   · DE 建筑栈（关掉「写实据点」时）：旗杆仍在据点 marker 里、立在建筑后面，这里只放旗面。
         */
        const flagHostTop = look ? -15 - poleHeight : -(baseSize + 80) / 2;
        const paintedPoleHtml = look && flagPole ? `<img class="city-flag-pole" src="${flagPole}" style="
                         position: absolute; top: 15px; left: 50%;
                         transform: translateX(-50%);
                         height: ${poleHeight}px; width: auto; max-width: none; z-index: 1;
                     ">` : '';
        const flagHostHtml = showFlag ? `<div class="city-flag-host ${sizeClass}${wholeAnimClass ? ' ' + wholeAnimClass : ''}" style="
                     position: absolute; left: ${-baseSize / 2}px; top: calc(${flagHostTop}px - var(--flag-up));
                     width: ${baseSize}px; height: ${baseSize + 80}px;
                     --flag-up: calc(${look?.flagBaseUp ?? 0}px * var(--strategic-scale, 1));
                     pointer-events: none;
                 ">${paintedPoleHtml}${flagBodyHtml}</div>` : '';

        const canRenderCityStack = this.showCityTextures && TerritorySystem.hasCitySprite(city);
        const fullStackHtml = (canRenderCityStack && deStyle && !look)
            ? buildCityStackInnerHtml(city, baseSize, deStyle, centerCastle, useStoneWall, cityRegion)
            : '';
        const { groundHtml: groundStackInnerHtml, buildingHtml: buildingStackInnerHtml } = look ?? (fullStackHtml
            ? splitCityStackGroundHtml(fullStackHtml)
            : { groundHtml: '', buildingHtml: '' });
        const paintedClass = look ? ' painted-stack' : '';
        // 图本身不接收点击。让随图缩放的建筑层覆盖城墙，地面和建筑共用城心。
        const stackStyle = look ? `width:${look.span}px;height:${look.southEdge * 2}px;` : '';

        const icon = L.divIcon({
            className: 'city-icon',
            html: `<div class="city-image-container ${containerClass}" style="
                     display: flex; flex-direction: column; justify-content: center; align-items: center;
                     width: ${baseSize}px; height: ${baseSize + 80}px;
                     transform-origin: center ${(baseSize + 80) / 2 + 4}px; position: relative;
                 ">
                     ${(flagPole && showFlag && !look) ? `<img class="city-flag-pole" src="${flagPole}" style="
                         position: absolute; top: 15px; left: 50%;
                         transform: translateX(-50%);
                         height: ${poleHeight}px; width: auto; z-index: -1;
                     ">` : ''}
                     ${(this.showCityTextures && TerritorySystem.hasCitySprite(city)) ? `<div class="city-building-stack${paintedClass}${stackAnimClass}" style="display: inline-block;${stackStyle}">${settlementMirror ? '<div style="display:inline-block;transform:scaleX(-1);">' : ''}
                          ${(look || deStyle
                              ? buildingStackInnerHtml
                              : (city.image
                                  ? `<img class="${CITY_MARKER_BUILDING_CLASS}" src="${city.image}" style="
                                      width: ${baseSize}px; height: auto;
                                      transform: ${transform};
                                  ">`
                                  : `<div class="city-building-placeholder" style="width: ${baseSize}px; height: ${baseSize}px;"></div>`))}
                      ${settlementMirror ? '</div>' : ''}</div>` : ''}
                 </div>`,
            iconSize: [baseSize, baseSize + 80],
            iconAnchor: [baseSize / 2, (baseSize + 80) / 2]
        });

        const isEditorMode = (window as any).game?.cityManager?.getIsEditorMode() || false;

        const marker = L.marker([displayLat, displayLng], {
            icon: icon,
            interactive: TerritorySystem.hasCitySprite(city),   // 没到年代的据点只当注记，不可点
            draggable: isEditorMode,
            pane: 'cityPane'
        }).addTo(targetLayerGroup);

        if (isEditorMode) {
            marker.on('drag', (e: any) => {
                const newPos = e.target.getLatLng();
                ((marker as any)._groundMarker as L.Marker | undefined)?.setLatLng(newPos);
                ((marker as any)._flagMarker as L.Marker | undefined)?.setLatLng(newPos);
            });
            marker.on('dragend', (e: any) => {
                const newPos = e.target.getLatLng();
                ((marker as any)._groundMarker as L.Marker | undefined)?.setLatLng(newPos);
                ((marker as any)._flagMarker as L.Marker | undefined)?.setLatLng(newPos);
            window.dispatchEvent(new CustomEvent('city-dragend', {
                    detail: { city: city, lat: newPos.lat, lng: newPos.lng }
                }));
            });
        }

        // Bind click event - using raw DOM event for precise mouse position
        marker.on('click', (e) => {
            L.DomEvent.stopPropagation(e);
            if (this.onCityClick) {
                const map = this.map.getLeafletMap();
                const mouseLatLng = map.mouseEventToLatLng(e.originalEvent);
                const fixedEvent = { ...e, latlng: mouseLatLng } as L.LeafletMouseEvent;
                this.onCityClick(city, fixedEvent);
            }
        });

        if (canRenderCityStack && groundStackInnerHtml) {
            const groundIcon = L.divIcon({
                className: 'city-icon city-ground-icon',
                html: `<div class="city-image-container ${containerClass}" style="
                         display: flex; flex-direction: column; justify-content: center; align-items: center;
                         width: ${baseSize}px; height: ${baseSize + 80}px;
                         transform-origin: center ${(baseSize + 80) / 2 + 4}px; position: relative;
                         pointer-events: none;
                     ">
                         <div class="city-building-stack${paintedClass}${stackAnimClass}" style="display: inline-block;${stackStyle}">${settlementMirror ? '<div style="display:inline-block;transform:scaleX(-1);">' : ''}${groundStackInnerHtml}${settlementMirror ? '</div>' : ''}</div>
                     </div>`,
                iconSize: [baseSize, baseSize + 80],
                iconAnchor: [baseSize / 2, (baseSize + 80) / 2]
            });
            const groundMarker = L.marker([displayLat, displayLng], {
                icon: groundIcon,
                interactive: false,
                pane: 'cityGroundPane'
            }).addTo(targetLayerGroup);
            (marker as any)._groundMarker = groundMarker;
        }

        if (flagHostHtml) {
            (marker as any)._flagMarker = L.marker([displayLat, displayLng], {
                icon: L.divIcon({ className: 'city-flag-icon', html: flagHostHtml, iconSize: [0, 0], iconAnchor: [0, 0] }),
                interactive: false,
                pane: 'cityFlagPane'
            }).addTo(targetLayerGroup);
        }

        markersMap.set(city.id, marker);

        // 攻城放大状态跟随 DOM 重建（2026-07-18）：别处占城增量重绘重建本城 marker 时补回 class，
        // 否则"战斗中据点提前恢复"。marker 刚 addTo，DOM 已同步可用
        if (this.siegeZoomedCities.has(city.id)) {
            for (const el of this.cityZoomRoots(city.id, marker)) el.classList.add('city-under-siege');
        }

        scheduleCityMarkerTerrainSample(city.id, displayLat, displayLng, (id) => this.getCityImageContainer(id));

        this.renderCityLabel(city, displayLat, displayLng, targetLayerGroup, labelsMap, labelFadeIn);
    }

    /** 兵力标签文案：纯数字显示（与军团一致） */
    private static formatTroopsLabel(troops: number): string {
        return Math.floor(troops).toString();
    }

    /** 据点标签 HTML（城名 + 城防）。renderCityLabel / updateCityLabel 共用，勿再复制粘贴 */
    /**
     * 🔴 [2026-09-27 主人定] **样貌过滤器**：返回 false 的据点**只画灰字名字**（不画城样貌、不插旗、不可点）。
     *    剧本期由 GameApp 设成「年代闸门」——那年存在的才画城，那年没有的只留名字（注记）。
     */
    private static spriteFilter: ((city: City) => boolean) | null = null;
    /** 每座已建 marker 上一次画的是「完整据点」还是「灰字名字」，年代闸门翻转时据此重建并渐显 */
    private citySpriteShown = new Map<string, boolean>();
    /** 每座已建 marker 上一次渲染时的完整样貌签名（显隐|城级|建筑风格），城级随建城年升降时据此重建 */
    private cityRenderedSig = new Map<string, string>();
    public static setSpriteFilter(f: ((city: City) => boolean) | null): void { TerritorySystem.spriteFilter = f; }
    public static hasCitySprite(city: City): boolean { return !TerritorySystem.spriteFilter || TerritorySystem.spriteFilter(city); }

    private static paintedSource(city: City): PaintedCitySource {
        return { id: city.id, type: city.type, lat: city.latitude, lng: city.longitude, buildingStyle: city.buildingStyle };
    }
    /** 样貌签名：显隐｜城级｜建筑风格｜自己画的据点用哪张图（跨到新时代、开关「写实据点」都会变） */
    private static citySignature(city: City): string {
        const shown = TerritorySystem.hasCitySprite(city);
        return `${shown}|${city.type}|${city.buildingStyle ?? ''}|${shown ? paintedCityKey(TerritorySystem.paintedSource(city)) : ''}`;
    }

    private static buildCityLabelHtml(city: City, fadeIn = false, dim = false): string {
        // 城名写在南墙外沿下面；+6 是标签图标 12×12、锚点在中心的补偿
        const labelTop = (dim ? null : paintedCityLook(TerritorySystem.paintedSource(city)))?.southEdge;
        const troopsSpan = `
            <span style="
                color: #f0c75e; font-weight: bold;
                text-shadow: -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000;
                font-size: 11px;
            ">${TerritorySystem.formatTroopsLabel(city.troops)}</span>`;
        const animClass = fadeIn ? ' map-fade-in' : '';
        return `<div class="city-label-content${animClass}" style="
            display: flex; justify-content: center; align-items: center; gap: 6px;
            width: 150px; margin-left: -75px; margin-top: calc(${labelTop ?? 47}px * var(--strategic-scale, 1) + 8px);
            cursor: inherit; white-space: nowrap;
        ">
            <span style="
                color: ${dim ? '#9a9a9a' : '#ffffff'}; font-weight: ${dim ? 'normal' : 'bold'};
                text-shadow: -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000;
                font-size: ${dim ? '11px' : '13px'};
            ">${city.name}</span>${troopsSpan}
        </div>`;
    }

    private renderCityLabel(
        city: City,
        lat: number,
        lng: number,
        targetLayerGroup: L.LayerGroup,
        labelsMap: Map<string, L.Marker>,
        fadeIn: boolean = false
    ) {
        const spriteOk = TerritorySystem.hasCitySprite(city);
        const html = TerritorySystem.buildCityLabelHtml(city, fadeIn, !spriteOk);

        const labelIcon = L.divIcon({ className: 'city-troop-label', html });

        const label = L.marker([lat, lng], {
            icon: labelIcon,
            zIndexOffset: 1000,
            interactive: spriteOk,   // 🔴 不过年代闸门的：只当注记，不可点
            pane: 'labelsPane'
        }).addTo(targetLayerGroup);

        label.on('click', (e) => {
            L.DomEvent.stopPropagation(e);
            if (this.onCityClick) {
                const map = this.map.getLeafletMap();
                const mouseLatLng = map.mouseEventToLatLng(e.originalEvent);
                const fixedEvent = { ...e, latlng: mouseLatLng } as L.LeafletMouseEvent;
                this.onCityClick(city, fixedEvent);
            }
        });

        labelsMap.set(city.id, label);
        this.scheduleCityLabelLayout();
    }

    private cityLabelLayoutScheduled = false;

    /** 据点标注去重叠（同一帧多次调用合并成一次 rAF） */
    private scheduleCityLabelLayout(): void {
        if (this.cityLabelLayoutScheduled) return;
        this.cityLabelLayoutScheduled = true;
        requestAnimationFrame(() => {
            this.cityLabelLayoutScheduled = false;
            this.relayoutCityLabels();
        });
    }

    /**
     * 🔴 [2026-11-08 主人令「据点标注不要重叠」]
     * 据点标签（.city-label-content）互不重叠：逐个测量屏幕包围盒，若与已放置的据点标注相交则自动偏移避让。
     */
    private relayoutCityLabels(): void {
        const labelsPane = this.map.getLeafletMap().getPane('labelsPane');
        if (!labelsPane || labelsPane.style.display === 'none') return;
        interface LabelBox { el: HTMLElement; w: number; h: number; x: number; y: number; prev: [number, number] }
        const boxes: LabelBox[] = [];
        // 🔴 [2026-11-09 查尖峰，无头实测单次 130ms] 原来先把所有名字 transform 清空再量：写一遍 → 读时强制把全部名字重排一遍。
        //    translate 不改布局盒，只平移外框 ⇒「清空后的位置」= 当前外框 − 本函数上次写入的位移（记在 CITY_LABEL_SHIFT）。
        //    不写就量，量完只给位移真的变了的名字写回。落位结果与原来逐个相同。
        for (const label of this.cityLabels.values()) {
            const el = label.getElement()?.querySelector<HTMLElement>('.city-label-content');
            if (!el) continue;
            boxes.push({ el, w: 0, h: 0, x: 0, y: 0, prev: CITY_LABEL_SHIFT.get(el) ?? [0, 0] });
        }
        for (const b of boxes) {
            const r = b.el.getBoundingClientRect();
            b.w = r.width; b.h = r.height; b.x = r.left - b.prev[0]; b.y = r.top - b.prev[1];
        }
        const GAP = 2;
        const placed: LabelBox[] = [];
        const blocked = (x: number, y: number, w: number, h: number): boolean =>
            placed.some((p) => x < p.x + p.w + GAP && x + w + GAP > p.x && y < p.y + p.h + GAP && y + h + GAP > p.y);
        for (const b of boxes) {
            if (b.w < 1 || b.h < 1) continue;
            const row = b.h + GAP * 2;
            const col = Math.min(b.w, 80) + GAP * 2;
            const cands: Array<[number, number]> = [[0, 0]];
            for (let ring = 1; ring <= 4; ring++) {
                cands.push(
                    [0, ring * row], [0, -ring * row],
                    [ring * col, 0], [-ring * col, 0],
                    [ring * col, ring * row], [-ring * col, ring * row],
                    [ring * col, -ring * row], [-ring * col, -ring * row],
                );
            }
            let dx = 0, dy = 0, found = false;
            for (const [cx, cy] of cands) {
                if (!blocked(b.x + cx, b.y + cy, b.w, b.h)) { dx = cx; dy = cy; found = true; break; }
            }
            placed.push({ el: b.el, w: b.w, h: b.h, x: b.x + dx, y: b.y + dy, prev: [0, 0] });
            // 原规则：找到非零落位才写位移，否则（含全被占的兜底）就是原位
            const sx = found ? +dx.toFixed(1) : 0;
            const sy = found ? +dy.toFixed(1) : 0;
            if (sx !== b.prev[0] || sy !== b.prev[1]) {
                b.el.style.transform = (sx !== 0 || sy !== 0) ? `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)` : '';
                CITY_LABEL_SHIFT.set(b.el, [sx, sy]);
            }
        }
    }

    /** 取消进行中的异步全图重绘，避免过期的分块结果覆盖最新占城旗号 */
    public cancelPendingRender(): void {
        this.renderCounter++;
        this.ownershipCacheValid = false;
    }

    private resolveFlagClass(city: City): string {
        return resolveCityFlagClass(city);
    }

    private getEffectiveFlagTextUrl(city: City): string | null {
        const style = (city as City & { buildingStyle?: string }).buildingStyle ?? city.region;
        return CityAssetManager.getProcessedFlagText(city.factionId, style);
    }

    private patchFlagTextOverlay(flagBody: HTMLElement, factionId: string, buildingStyle?: string): void {
        const flagScale = 1.4;
        const textUrl = CityAssetManager.getProcessedFlagText(factionId, buildingStyle);
        let overlay = flagBody.querySelector<HTMLElement>('.city-flag-text-overlay');

        if (!textUrl) {
            // [2026-09-05] 「排队中」不等于「没有文字」：分帧生成时会短暂返回 null，
            // 这时抹掉已有文字会让旗号一闪一闪。等空闲补齐后 patchFactionFlagText 会再来一次。
            if (CityAssetManager.isFlagTextPending(factionId, buildingStyle)) return;
            overlay?.remove();
            return;
        }

        const bgSize = `${128 * flagScale}px ${240 * flagScale}px`;
        const bgPosY = `${-160 * flagScale}px`;
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.className = 'city-flag-body city-flag-text-overlay';
            flagBody.appendChild(overlay);
        }
        overlay.style.cssText = `
            position: absolute; top: 0; left: 0; width: 100%; height: 100%;
            background-image: url('${textUrl}');
            background-size: ${bgSize};
            background-position-x: 0;
            background-position-y: ${bgPosY};
            background-repeat: no-repeat;
            image-rendering: auto !important;
            z-index: 11;
        `;
    }

    /**
     * 占城轻量刷新：只改旗号 class 与标签，避免整颗 Leaflet marker 重建。
     * @returns true 已 patch；false 需回退 refreshCityMarker
     */
    public patchCityMarkerFaction(city: City): boolean {
        const idx = this.cities.findIndex((c) => c.id === city.id);
        if (idx >= 0) {
            this.cities[idx] = city;
        }

        const marker = this.cityMarkers.get(city.id);
        if (!marker) return false;

        // 旗面挂在单独的旗 marker（cityFlagPane）里，见 renderSingleCity 的 flagHostHtml
        const root = ((marker as any)._flagMarker as L.Marker | undefined)?.getElement();
        if (!root) return false;

        const flagBodies = root.querySelectorAll<HTMLElement>('.city-flag-body');
        let flagBody: HTMLElement | null = null;
        for (const el of flagBodies) {
            const cls = el.className;
            if (cls.includes('flag-faction-')) {
                flagBody = el;
                break;
            }
        }
        if (!flagBody) return false;

        applyFlagClass(flagBody, this.resolveFlagClass(city));

        this.patchFlagTextOverlay(flagBody, city.factionId, (city as City & { buildingStyle?: string }).buildingStyle ?? city.region);
        this.updateCityLabel(city);
        return true;
    }

    /** 旗号染色/文字生成完成后，刷新该势力**所有已建 marker** 的字色 overlay（黑字白边 / 白字黑边） */
    public patchFactionFlagText(factionId: string): void {
        // 🔴 [2026-12-02 主人报「战术结束切回战略有时会卡」] 跳年批量 updateCity 时每座城换主都来一次，
        //    每次都扫全图旗（实测合计 35ms）。同一轮同步调用先攒起来，微任务里一次扫完（仍在本帧绘制前）。
        const first = this.pendingFlagTextFactions.size === 0;
        this.pendingFlagTextFactions.add(factionId);
        if (!first) return;
        queueMicrotask(() => {
            const ids = this.pendingFlagTextFactions;
            this.pendingFlagTextFactions = new Set();
            this.patchFactionFlagTexts(ids);
        });
    }
    private pendingFlagTextFactions = new Set<string>();

    /**
     * 🔴 [2026-10-20 主人定] 历史模式一次会换掉很多势力的旗号（跨年十几个、跨时代上千个），
     * 必须**只扫一遍 marker**，不许每个势力各扫一遍全图。
     */
    public patchFactionFlagTexts(factionIds: ReadonlySet<string>): void {
        if (factionIds.size === 0) return;
        // 🔴 [2026-09-11 主人报「玩家抵达新区域后旗上的字刷新很慢、过去了也不显示」]
        //   真根因不在"慢"，而在**永远不 patch 到那些旗**：
        //   · 跟拍走进新区域时，新据点是 appendCityMarkers() 追加的，
        //     而它**从不更新 this.cities**（只有 renderCitiesOnly / updateTerritoryOnly 会赋值）；
        //   · 这里原先按 this.cities 遍历 → 新区域的 marker 根本不在遍历范围内
        //     → 字早就在缓存里了，却永远贴不到旗上（实测跳过去 24 秒也不出）。
        //   改为直接遍历 cityMarkers（marker 注册表，追加过的都在里面），
        //   用旗面 class 判势力，不再依赖 this.cities 这个"启动时的快照"。
        for (const marker of this.cityMarkers.values()) {
            const root = ((marker as any)._flagMarker as L.Marker | undefined)?.getElement();
            if (!root) continue;
            for (const el of root.querySelectorAll<HTMLElement>('.city-flag-body')) {
                const m = /flag-faction-([A-Za-z_0-9]+)/.exec(el.className);
                if (!m || !factionIds.has(m[1])) continue;
                // 🔴 [2026-10-24] 据点旗号的时代名按本据点建筑文化取（见 renderSingleCity 写下的 data 属性）
                applyFlagClass(el, CityAssetManager.cityFlagClass(m[1], el.dataset.buildingStyle || undefined));
                this.patchFlagTextOverlay(el, m[1], el.dataset.buildingStyle || undefined);
                break;
            }
        }
    }

    /** 占城后立即刷新单个据点的旗号/图标（同步，不走分块重绘） */
    public refreshCityMarker(city: City): void {
        const idx = this.cities.findIndex(c => c.id === city.id);
        if (idx >= 0) {
            this.cities[idx] = city;
        }

        const oldMarker = this.cityMarkers.get(city.id);
        const oldLabel = this.cityLabels.get(city.id);
        if (oldMarker) {
            const oldGround = (oldMarker as any)._groundMarker as L.Marker | undefined;
            if (oldGround) this.layerGroup.removeLayer(oldGround);
            const oldFlag = (oldMarker as any)._flagMarker as L.Marker | undefined;
            if (oldFlag) this.layerGroup.removeLayer(oldFlag);
            this.layerGroup.removeLayer(oldMarker);
            this.cityMarkers.delete(city.id);
        }
        if (oldLabel) {
            this.layerGroup.removeLayer(oldLabel);
            this.cityLabels.delete(city.id);
        }

        this.renderSingleCity(city, this.layerGroup, this.cityMarkers, this.cityLabels, false);
    }

    public updateCityLabel(city: City) {
        const labelOriginal = this.cityLabels.get(city.id);
        if (labelOriginal) {
            // 城名 / 城防数字变了 → 直接改两个 span 的文本，省掉 setIcon 重建 icon 的 DOM 开销
            // 🔴 [2026-09-25 据点显示名会变（开局套唯一显示名 `cityDisplayNames.ts`、玩家改名）]
            //    原来这里只改第二个 span（兵力）、把城名当成不变的 → 改名后标签上仍挂着旧名（实测「切回剧本」时露馅）。
            //    切模式（1 个 span ⇄ 2 个 span）时只替换 `.city-label-content`
            const el = labelOriginal.getElement();
            if (el) {
                const contentEl = el.querySelector('.city-label-content');
                const spans = contentEl?.querySelectorAll('span');
                if (spans && spans.length >= 2) {
                    const nextTroopText = TerritorySystem.formatTroopsLabel(city.troops ?? 0);
                    if (spans[0].textContent !== city.name) spans[0].textContent = city.name;
                    if (spans[1].textContent !== nextTroopText) spans[1].textContent = nextTroopText;
                    return;
                }
                if (contentEl) {
                    const nextContentHtml = TerritorySystem.buildCityLabelHtml(city, false, !TerritorySystem.hasCitySprite(city));
                    contentEl.outerHTML = nextContentHtml;
                    return;
                }
            }
            const nextContentHtml = TerritorySystem.buildCityLabelHtml(city, false, !TerritorySystem.hasCitySprite(city));
            const newIcon = L.divIcon({
                className: 'city-troop-label',
                html: nextContentHtml,
            });
            labelOriginal.setIcon(newIcon);
        }
    }

    /** 攻城放大中的据点集合：marker 因别处占城增量重绘而重建时，renderSingleCity 据此补回 class（2026-07-18 修复"战斗中据点提前恢复"） */
    private readonly siegeZoomedCities = new Set<string>();

    /** 攻城时据点建筑贴图放大/还原（2026-07-18） */
    public setCitySiegeZoom(cityId: string, enabled: boolean): void {
        if (enabled) {
            this.siegeZoomedCities.add(cityId);
        } else {
            this.siegeZoomedCities.delete(cityId);
        }
        const marker = this.cityMarkers.get(cityId);
        if (!marker) return;
        for (const el of this.cityZoomRoots(cityId)) el.classList.toggle('city-under-siege', enabled);
    }

    /** 据点放大（攻城、停驻）时一起变的几块：建筑、地面、旗、城里的奇观 */
    private cityZoomRoots(cityId: string, marker = this.cityMarkers.get(cityId)): Element[] {
        const part = (key: '_groundMarker' | '_flagMarker'): HTMLElement | undefined => ((marker as any)?.[key] as L.Marker | undefined)?.getElement();
        return [
            marker?.getElement()?.querySelector('.city-image-container'),
            part('_groundMarker')?.querySelector('.city-image-container'),
            part('_flagMarker')?.querySelector('.city-flag-host'),
            this.map.getLeafletMap().getPane('monumentPane')?.querySelector(`.monument-in-city[data-city="${cityId}"]`),
        ].filter((el): el is Element => !!el);
    }

    /** 跟拍军团停驻时据点建筑放大（class city-garrisoned，与攻城放大互不相干）；marker 不存在时不做事 */
    public setCityGarrisonZoom(cityId: string, enabled: boolean): void {
        if (!this.cityMarkers.has(cityId)) return;
        for (const el of this.cityZoomRoots(cityId)) el.classList.toggle('city-garrisoned', enabled);
    }

    /** 该据点是否处于攻城建筑放大态（仅跟拍军团参战那场会开） */
    public isCitySiegeZoomed(cityId: string): boolean {
        return this.siegeZoomedCities.has(cityId);
    }

    // Helper: Merge hexes into polygon paths
    private getMergedPaths(hexList: { q: number, r: number, key: number }[]): L.LatLng[][] {
        if (hexList.length === 0) return [];
        const segments = new Set<string>();
        const coordMap = new Map<string, { lat: number, lng: number }>();
        const pKey = (lat: number, lng: number) => `${lat.toFixed(5)},${lng.toFixed(5)}`;

        hexList.forEach(h => {
            const center = GridSystem.axialToLatLng(h.q, h.r);
            const corners = GridSystem.getHexagonCorners(center);
            for (let i = 0; i < 6; i++) {
                const c1 = corners[i];
                const c2 = corners[(i + 1) % 6];
                const k1 = pKey(c1.lat, c1.lng);
                const k2 = pKey(c2.lat, c2.lng);
                const forward = `${k1}|${k2}`;
                const backward = `${k2}|${k1}`;
                if (segments.has(backward)) segments.delete(backward);
                else { segments.add(forward); coordMap.set(k1, c1); coordMap.set(k2, c2); }
            }
        });

        const paths: L.LatLng[][] = [];
        const nextMap = new Map<string, string>();
        segments.forEach(seg => { const [k1, k2] = seg.split('|'); nextMap.set(k1, k2); });
        while (nextMap.size > 0) {
            const loop: L.LatLng[] = [];
            const startKey = nextMap.keys().next().value!;
            let curr = startKey;
            let safety = 0;
            while (nextMap.has(curr) && safety++ < 1000) {
                loop.push(L.latLng(coordMap.get(curr)!));
                const next = nextMap.get(curr)!;
                nextMap.delete(curr);
                curr = next;
                if (curr === startKey) break;
            }
            if (loop.length > 0) paths.push(loop);
        }
        return paths;
    }

    // [PERF] 优化：用纯色边界线替代 CSS blur 发光条，减少 GPU 复合层
    private renderFactionBorders(
        hexes: { q: number, r: number, key: number }[],
        factionId: string,
        hexOwnership: Map<number, City>,
        paneName: string,
        targetTerritoryGroup: L.LayerGroup
    ) {
        const factionBorderSegments: L.LatLng[][] = [];
        const neighborDirs = [
            { q: 1, r: 0 }, { q: 1, r: -1 }, { q: 0, r: -1 },
            { q: -1, r: 0 }, { q: -1, r: 1 }, { q: 0, r: 1 }
        ];
        const dirToEdge: { [key: number]: [number, number] } = {
            0: [0, 1], 1: [5, 0], 2: [4, 5], 3: [3, 4], 4: [2, 3], 5: [1, 2]
        };

        hexes.forEach(h => {
            const center = GridSystem.axialToLatLng(h.q, h.r);
            const corners = GridSystem.getHexagonCorners(center);

            for (let i = 0; i < 6; i++) {
                const nq = h.q + neighborDirs[i].q;
                const nr = h.r + neighborDirs[i].r;
                const neighborKey = GridSystem.getSpatialKey(nq, nr);

                const neighborCity = hexOwnership.get(neighborKey);
                if (neighborCity && neighborCity.factionId !== factionId) {
                    const [c1Idx, c2Idx] = dirToEdge[i];
                    const c1 = corners[c1Idx];
                    const c2 = corners[c2Idx];
                    factionBorderSegments.push([L.latLng(c1), L.latLng(c2)]);
                }
            }
        });

        if (factionBorderSegments.length > 0) {
            const factionColor = this.getDisplayFactionColor(factionId);
            // 势力色彩细线（替换原有的 CSS blur 发光多边形）
            const borderLine = L.polyline(factionBorderSegments, {
                color: factionColor, weight: 3, opacity: 0.5,
                lineCap: 'round', lineJoin: 'round', interactive: false, pane: paneName
            });
            (borderLine as L.Polyline & { factionId?: string }).factionId = factionId;
            borderLine.addTo(targetTerritoryGroup);
            // 黑色边框线（保持清晰边界）
            L.polyline(factionBorderSegments, {
                color: '#000', weight: 1.5, opacity: 1.0,
                lineCap: 'round', lineJoin: 'round', interactive: false, pane: paneName
            }).addTo(targetTerritoryGroup);
        }
    }

    private getDisplayFactionColor(factionId: string): string {
        return isFactionIdle(factionId) ? '#999999' : this.factionManager.getFactionColor(factionId);
    }

    /** 历史模式在场武将状态变化时，同步刷新相关势力的领土多边形填充与彩色边界线颜色 */
    public refreshFactionTerritoryColors(factionIds: ReadonlySet<string>): void {
        if (factionIds.size === 0) return;
        this.territoryLayerGroup.eachLayer((layer: any) => {
            const fid = (layer as { factionId?: string }).factionId;
            if (!fid || !factionIds.has(fid)) return;
            const color = this.getDisplayFactionColor(fid);
            if (layer instanceof L.Polygon) {
                layer.setStyle({ fillColor: color });
            } else if (layer instanceof L.Polyline) {
                layer.setStyle({ color });
            }
        });
    }

    private ensureFactionPane(paneName: string): void {
        const leafletMap = this.map.getLeafletMap();
        if (!leafletMap.getPane(paneName)) {
            leafletMap.createPane(paneName);
            const pane = leafletMap.getPane(paneName)!;
            pane.style.zIndex = '350';
            pane.style.opacity = '1.0';
            pane.style.pointerEvents = 'none';
        }
    }


    /** 按缩放档位切换图层：6 界线无势力色；7 界线+城名；8 据点+势力色；≥9 常规 */
    public applyZoomLayerVisibility(zoom: number): void {
        const leafletMap = this.map.getLeafletMap();
        const floorZoom = Math.floor(zoom);
        const hideInfra = isMacroMapZoom(zoom);

        // 据点（cityGroundPane / cityPane）与据点旗（cityFlagPane）：zoom ≤ 7 宏观视图隐藏，zoom ≥ 8 显示
        const cityGroundPane = leafletMap.getPane('cityGroundPane');
        if (cityGroundPane) cityGroundPane.style.display = (floorZoom >= 8) ? '' : 'none';
        const cityPane = leafletMap.getPane('cityPane');
        if (cityPane) cityPane.style.display = (floorZoom >= 8) ? '' : 'none';
        const cityFlagPane = leafletMap.getPane('cityFlagPane');
        if (cityFlagPane) cityFlagPane.style.display = (floorZoom >= 8) ? '' : 'none';

        // 城名（labelsPane）：zoom ≤ 7 宏观视图交由 MacroInfluenceLayer 绘制重点据点与国号，zoom ≥ 8 显示城名
        const labelsPane = leafletMap.getPane('labelsPane');
        if (labelsPane) {
            labelsPane.style.display = (floorZoom >= 8) ? '' : 'none';
        }

        MACRO_HIDDEN_INFRA_PANES.forEach((paneName) => {
            const pane = leafletMap.getPane(paneName);
            if (pane) pane.style.display = hideInfra ? 'none' : '';
        });
    }

    /** @deprecated 使用 applyZoomLayerVisibility */
    public setStrategicViewMode(_isStrategic: boolean): void {
        this.applyZoomLayerVisibility(this.map.getLeafletMap().getZoom());
    }

    public isMacroMapZoom(): boolean {
        return isMacroMapZoom(this.map.getLeafletMap().getZoom());
    }

    public setCityMarkersVisible(visible: boolean) {
        if (visible) {
            this.layerGroup.addTo(this.map.getLeafletMap());
        } else {
            this.layerGroup.removeFrom(this.map.getLeafletMap());
        }
    }

    // [NEW] Control City Pane Opacity & Interaction (for Road Editor)
    public setCityOpacity(opacity: number, interactable: boolean) {
        const leafMap = this.map.getLeafletMap();
        const cityGroundPane = leafMap.getPane('cityGroundPane');
        const cityPane = leafMap.getPane('cityPane');
        const labelsPane = leafMap.getPane('labelsPane');

        const opacityStr = opacity.toString();
        if (cityGroundPane) {
            cityGroundPane.style.opacity = opacityStr;
        }
        const cityFlagPane = leafMap.getPane('cityFlagPane');
        if (cityFlagPane) cityFlagPane.style.opacity = opacityStr;
        // [FIX] Use !important when disabling interaction to override Leaflet's internal marker styles
        const pointerEvents = interactable ? 'auto' : 'none';
        const priority = interactable ? '' : 'important';
        // [FIX] Also force cursor to crosshair when non-interactable
        const cursorValue = interactable ? 'auto' : 'crosshair';

        if (cityPane) {
            cityPane.style.opacity = opacityStr;
            cityPane.style.setProperty('pointer-events', pointerEvents, priority);
            cityPane.style.setProperty('cursor', cursorValue, priority);
            // [FIX] Also set pointer-events on ALL child elements (markers have their own divs)
            cityPane.querySelectorAll('*').forEach((el) => {
                (el as HTMLElement).style.setProperty('pointer-events', pointerEvents, priority);
            });
        }
        if (labelsPane) {
            labelsPane.style.opacity = opacityStr;
            labelsPane.style.setProperty('pointer-events', pointerEvents, priority);
            labelsPane.style.setProperty('cursor', cursorValue, priority);
            // [FIX] Also set pointer-events on ALL child elements
            labelsPane.querySelectorAll('*').forEach((el) => {
                (el as HTMLElement).style.setProperty('pointer-events', pointerEvents, priority);
            });
        }
    }

    public toggleTerritoryLayer(visible: boolean) {
        if (visible) {
            this.territoryLayerGroup.addTo(this.map.getLeafletMap());
            // [FIX] Re-apply filters because Leaflet resets DOM on re-add
            this.territoryLayerGroup.eachLayer((layer: any) => {
                const fid = layer.factionId;
                if (fid) {
                    const el = (layer as L.Polygon).getElement();
                    // [MODIFIED] Use dynamic updater instead of direct set
                    // if (el) el.setAttribute('filter', `url(#glow-${fid})`);
                }
            });
            this.updateTerritoryStyle(true); // Apply correct style（重新挂载后 DOM 被 Leaflet 重置）

        } else {
            this.territoryLayerGroup.removeFrom(this.map.getLeafletMap());
        }
    }

    // ── [PERF] 性能监控计数接口 ──

    /** 返回领土多边形数量（势力边界 + 边框） */
    public getPolygonCount(): number {
        return this.territoryLayerGroup.getLayers().length;
    }

    /** 返回城市图标标记数量 */
    public getMarkerCount(): number {
        return this.cityMarkers.size;
    }

    /** 返回城市标签数量 */
    public getLabelCount(): number {
        return this.cityLabels.size;
    }
}
