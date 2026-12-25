import { STRATEGIC_MAX_ZOOM } from '../config/StrategicView';
import L from 'leaflet';
import { perfDoctor } from '../debug/PerfDoctor';
import { isQuickBattleMode } from '../app/UnattendedStream';
import { drawableOf, releaseDrawable } from './DecodedSprite';
import type { GameMap } from './GameMap';
import { CITIES_V2, type CityDataV2, type BuildingStyle } from '../data/cities_v2';
import { LandSeaSystem, LandTerrainSystem } from '../world/land-sea';
import { TREE_METAS } from './VegetationLayer';
import { resolveCityDeBuildingStyle } from '../systems/cityDeStyle';
import { hasWorldBaseData, loadWorldBaseData, queryWinterSnow } from '../ui/scene13/WorldBaseMap';
import { cropSystemAt, type CropSystemId } from '../world/environment/farmland';
import { bakeNearPlot, type NearPlotSpec, type YardKind } from './NearFields';
import { riverCrossesDiamond } from './StrategicRiverProximity';
import { STRATEGIC_ACTOR_SCALE, STRATEGIC_SPRITE_SCALE, STRATEGIC_TREE_SCALE } from './strategicSpriteScale';
import { registerHumanPresence } from './strategicPresence';
import { plantAllowedAt, plantTreeAt } from '../world/environment/plantCatalog';
import { seasonalDeTree } from '../ui/scene13/Scene13DeTrees';
import { envZoneAt } from '../world/environment/envZones';
import { forestPotentialAt } from '../world/environment/forestModel';
import { AmbientFrameGate } from './AmbientFrameGate';
import { isPaintedCitiesEnabled } from './paintedCities';
import { PaintedPortMarkers } from './paintedPorts';
import { isOpenOcean, canSpawnDeepSeaWhaleOrNessie } from './MarineLifeLayer';
import {
    buildLivelihoodGeo, livelihoodCandidates, pickLivelihood, NOMADIC_HERDER_CULTURES,
    type LivelihoodCategory, type LivelihoodGeo,
} from '../world/environment/livelihoodCatalog';

/** 村民惊走野生动物的半径（度，zoom 11 ≈ 36px） */
const VILLAGER_SCARE_RADIUS_DEG = 0.025;

/**
 * CityLifeAmbientLayer — 战略地图「67 文化据点民生生态 & 战火破坏/尸骸渐变」环境层（2026-10-26 主人定稿）。
 *
 * 🔴 2026-12-25 主人令「改为ZOOM11再显示生产方式」：田块、草场、人畜、林场、渔船、生产建筑和它们的战后残骸 zoom 11 起才出现，
 *    选址与摆放也按 zoom 11 的像素来（PRODUCTION_ZOOM）；zoom 9、10 只画港口码头、城内炉火、围城火烟和搁浅鲸。
 * 🔴 2026-12-25 主人「港口没有设计」：码头换成自己画的（paintedPorts.ts，跟「写实据点」同一个开关），DE 船坞只在关掉开关时用。
 *
 * 功能特性：
 *   1. 覆盖全部 67 个文化（农耕稻作、农耕旱作、草原游牧、丝路绿洲驼牧、高原畜牧、山林渔猎、海洋水网渔业、矿冶采集）。
 *      🔴 2026-11-05 起每个据点的 1~4 组各按「文化权重 × 地理门槛」单独抽生产方式（src/world/environment/livelihoodCatalog.ts），
 *      同一据点可以同时有种田、放牧、打鱼等多种。
 *   2. 渔猎民族据点周围强制覆盖四季树林与灌丛浆果植被（猎人、樵夫、采集者与林间鹿/野猪在树林灌丛间劳作；
 *      战时树林渐变为倒伏断木 FELLED_GENERIC、树桩 STUMP_GENERIC 与焦枯死树 DEAD_TREE）。
 *   3. 渔业严格在海中（绝不在陆地放渔夫）：在沿海海域生成 DE 渔船（SHP_FISHING_SHIP 撒网/往返航行）与海鱼群
 *      （DORADO_FISH / SALMON_FISH / TUNA_FISH / SHORE_FISH 跃水游弋）；战时渐变为沉没破损渔船（SHP_FISHING_SHIP:sink + SHIP_SINK_SMALL）。
 *   4. 对应四季（每季 15 秒；季末最后 5 秒交叉渐变农田、树林与劳作动作，季首完成衔接）。
 *   5. 战火破坏与尸骸渐变：只有据点被围攻时（siegeCityId；城边野战不算），通过 damageBlend (0 → 1) 平滑渐变为
 *      被破坏的农车/栅栏/断木废墟、倒地平民尸体、平民白骨、战死牲畜与沉没渔船；战斗结束后残骸保留 15 秒，
 *      随后渐隐残骸，生产组合在原位置原样渐显（不重新抽取位置与种类）。
 */

type Pt = { lat: number; lng: number };

interface SpriteSheetAsset {
    key: string;
    basePath: string;
    action: string;
    frames: number;
    dirs: Record<string, { fw: number; fh: number; hx: number; hy: number }>;
    sheets: (HTMLImageElement | null)[];
    ready: boolean;
    readyAtMs: number;
    lastUsed: number;
}

interface StripStaticAsset {
    key: string;
    frames: number;
    boxW: number;
    boxH: number;
    anchorX: number;
    anchorY: number;
    sheet: HTMLImageElement | null;
    ready: boolean;
    readyAtMs: number;
    lastUsed: number;
}

interface LivelihoodSpec {
    category: LivelihoodCategory;
    villagers: string[];       // SUCAI 下的目录名（仅陆地工种，渔业统一走海上渔船）
    animals: string[];         // SUCAI_ANIMAL 下的目录名
    winterRestAboveLat: number; // 高于此纬度的据点在冬季部分/全部休耕渐隐（90 表示冬季不休）
}

type WarDamagePreset =
    | 'corpse_and_fence'       // 倒地平民尸体 + 被毁木栅栏残骸
    | 'broken_cart_and_bones'  // 倾覆破损农车/辎重车 + 荷锄平民骸骨
    | 'rubble_and_corpse'      // 焦木石块废墟 + 倒地平民尸体
    | 'animal_loss'            // 牲畜白骨 + 破损牧场围栏
    | 'sea_shipwreck';         // 海上渔船被毁沉没 + 残骸水花

/** 渔猎民族据点周围伴生树林与灌丛植被节点 */
interface CityForestProp {
    id: string;
    cityId: string;
    pos: Pt;
    springTree: string;
    summerTree: string;
    autumnTree: string;
    winterTree: string;
    bushName: string;          // 伴生林下灌木/浆果丛（FORAGE_BUSH / UNDERBRUSH / BUSH_TREE_A）
    bushLib: 'SUCAI_NATURE' | 'SUCAI_RESOURCE';
    isBamboo: boolean;
    variant: number;
    scaleJitter: number;
}

interface CityLifeActor {
    id: string;
    cityId: string;
    cityPos: Pt;
    anchorPos: Pt;             // 组合主人的落点：同组人畜船都按它在 PRODUCTION_ZOOM 级的像素差摆（见 groupContainerPt）
    isAnimal: boolean;
    isSeaFishing: boolean;     // 是否为海上渔船 + 鱼群（严格在海中）
    livelihood?: LivelihoodCategory; // 本组抽到的生产方式（同城各组可以不同）
    fishResource: string;      // 海中伴生鱼群（DORADO_FISH / SALMON_FISH / TUNA_FISH / SHORE_FISH）
    groundResource?: string;   // 组合内采集物：果子／木材／矿石
    groundResourceLib?: 'SUCAI_RESOURCE' | 'SUCAI_NATURE';
    hasFarm?: boolean;         // 农夫组合带四季农田（旱田或水田）
    seasonalPlot?: SeasonalPlotKind; // 四季地皮套系：旱作农田 / 水稻田 / 游牧草场
    cropSystem?: CropSystemId;       // 这组田是哪种耕作制度（第一次画时按坐标查出来记住）
    plotCells?: number[];            // 地皮实际铺了哪几块（PLOT_CELL_OFFSETS 下标，1~4 块）；只记在组合主人身上
    pigCell?: number;                // 农田四块里改养猪的那一块（PLOT_CELL_OFFSETS 下标）；该块不派农夫、只放一头猪，地皮仍是农田
    buildingResource?: string; // 组合内随机建筑：磨坊／牧栏／毡帐／小屋等
    /** 🔴 [2026-11-04 主人令「生产方式的建筑朝向……改为随机镜像，可以多样化」] 建筑是否左右镜像（按据点＋年份＋槽位的固定哈希，不随帧、不随刷新变） */
    buildingMirror?: boolean;
    /** 战略地图海岸搁浅海鲸（BEACHED_WHALE）：置于海陆交界岸线，支持 8 方向帧与随机镜像，旁配 1~2 村民或 1~2 渔船 */
    beachedWhale?: {
        pos: Pt;
        variant: number;
        mirror: boolean;
    };
    /** 海岸搁浅鲸鱼旁蹲跪剖割/采集的村民：固定面朝鲸鱼作业，不走林间射鹿循环 */
    isWhaleHarvester?: boolean;
    lib: 'SUCAI' | 'SUCAI_ANIMAL';
    dir: string;
    homePos: Pt;               // 田间/牧场/林间/海上渔场劳作点
    gatePos: Pt;               // 靠近据点城门或近岸港湾的交接点（秋收搬运/渔船返港往返用）
    lastDrawPos: Pt;           // 最近一次绘制的实时坐标（供战火原地渐变倒下/沉没使用）
    facing: number;            // 0..7
    phase: number;
    slotIdx: number;           // 0..N-1
    winterActive: boolean;     // 冬季是否仍出勤
    viewAlpha: number;         // 视口可见度透明度 0..1
    fieldHand?: boolean;       // 田里补出来的帮工农夫：战损只画自己的尸体，不再带农车 / 栅栏废墟（一套组合只有一份建筑类残骸）
    retiring?: boolean;        // 年度轮回已换新布局：本角色渐隐退场（不再随视口、战火更新）
    peaceAlpha: number;        // 和平期季节出勤透明度 0..1
    actionAlpha: number;       // 换季动作切换淡入淡出系数 0..1
    damageBlend: number;       // 战火破坏渐变系数：0=和平劳作，1=战火被毁废墟/尸体/沉船
    combatStartSec: number;    // 本轮进入战火状态的起始秒数（peaceAlpha、damageBlend、combatStartSec 每帧照抄本城的 cityDamage）
    damagePreset: WarDamagePreset;
    damageVariant: number;     // 破损贴图帧索引
    displayedAction: string;   // 当前正在淡入的动作名
    previousAction?: string;   // 换季时正在淡出的上一季动作
    desiredAction: string;     // 当前季节对应的目标动作名
}

const MIN_ZOOM = 9;            // 整层起始级：港口码头、城内炉火、围城火烟、搁浅鲸
/** 生产方式从这一级起显示；田块、人畜、渔船的摆位也按这一级的像素算 */
const PRODUCTION_ZOOM = 11;
const PLOT_PANE_ZINDEX = 330;  // 生产方式地皮（农田、水田、牧场等）位于矢量河流(335)与水域河流(340)下层，不遮挡河流
const PANE_ZINDEX = 568;       // 高于陆地动物(560)/植被(565)，低于商队(570)/攻城底层军团(580)/据点(610)/主军团(620)
const FLIPBOOK_PANE_ZINDEX = 612; // 位于静态据点建筑层(610)之上、行军军团(620)与据点名牌旗帜(660)之下，专绘据点动态 Flipbook

type StripFolder = 'SUCAI_BATTLEFIELD' | 'SUCAI_NATURE' | 'SUCAI_RESOURCE' | 'SUCAI_BUILDING' | 'SUCAI_FX';

interface CityPortDock {
    pos: Pt;
    asset: string;
    mirror: boolean;
    variant: number;
}
/**
 * 🔴 2026-10-31 ~ 2026-11-01 主人令「把生产方式，陆海空动物的显示比例统一，大小对齐 DE」「让素材的显示大小都和 DE 一致，所有素材显示大小比例一致」：
 *   1. 村民、家畜/猎物、渔船、鱼群、地面采集物/矿石、尸体与沉船残骸一律用同一个 DE 基准（STRATEGIC_SPRITE_SCALE＝0.7）；
 *   2. 城外生产建筑与伴生树木一律直接乘 DE 原生像素（STRATEGIC_BUILDING_SCALE＝0.22 / STRATEGIC_TREE_SCALE＝0.20，与战略据点内建筑同比例系，且房屋与磨坊同文化同代）。
 */
const VILLAGER_SCALE_BASE = STRATEGIC_ACTOR_SCALE;
const ANIMAL_SCALE_BASE = STRATEGIC_ACTOR_SCALE;
const SHIP_SCALE_BASE = STRATEGIC_SPRITE_SCALE;
const FISH_SCALE_BASE = STRATEGIC_SPRITE_SCALE;
const WRECK_SCALE_BASE = STRATEGIC_SPRITE_SCALE;
const RESOURCE_SCALE_BASE = STRATEGIC_SPRITE_SCALE;
const BUILDING_SCALE_BASE = 0.30; // 2026-11-02 主人定：生产方式建筑比例改为 0.30（介于 0.20 与 0.40 之间）
const TREE_SCALE_BASE = STRATEGIC_TREE_SCALE;
const PLOT_SCALE_BASE = STRATEGIC_SPRITE_SCALE;
/** 被围攻据点的战损进度：开战约 1 秒变废墟，停战后残骸留 15 秒再退，随后生产复原 */
interface CityDamage {
    blend: number;         // 0＝和平，1＝战毁
    peace: number;         // 和平期画面的透明度
    peaceAtStart: number;  // 开战那一刻的 peace，再次开战时平滑接续
    startSec: number;
    rising: boolean;       // 正在变废墟；短暂战斗也先走完，不直接跳没
    recoverAtSec: number;
}
type SeasonalPlotKind = 'dry_farm' | 'rice_farm' | 'pasture';
/** 农田 / 水田 / 草场最多 2×2 斜角四块（PRODUCTION_ZOOM 级像素，相对四块中心）：0 北、1 西、2 东、3 南；平地够几块铺几块。
 *  草场一块一只牲畜、牧羊人站南块；农田一块一个农夫，南块那个是组合主人（建筑跟他走）；
 *  🔴 2026-10-28 主人令：农田四块里随机一块改养猪（主人身上记 pigCell），该块不派农夫、只放一头猪；
 *     那一块仍是农田，不铺牧场。田、草场、营地土场都由 NearFields 按作物和季节画。 */
const PLOT_DX = Math.round(120 * STRATEGIC_SPRITE_SCALE);
const PLOT_DY = Math.round(80 * STRATEGIC_SPRITE_SCALE);
const PLOT_CELL_OFFSETS: readonly (readonly [number, number])[] = [[0, -PLOT_DY], [-PLOT_DX, 0], [PLOT_DX, 0], [0, PLOT_DY]];
/** 四块地皮共边相邻关系（0 北、1 西、2 东、3 南）：北↔西、北↔东、南↔西、南↔东 共一条边；
 *  南北、东西只对顶点（对角），不算相邻。
 *  🔴 2026-11-10 主人令「如果是两块田地，要挨着，不要对角」：只铺两块时必须是共边相邻的一对，
 *     宁可少铺一块，也不铺成两块对角。 */
const PLOT_CELL_ADJACENT: readonly (readonly number[])[] = [[1, 2], [0, 3], [0, 3], [1, 2]];
/** 同一渔场主船之外的帮手船相对主船的 PRODUCTION_ZOOM 级像素落点：北、西、东（船比农夫大，间距放宽） */
const FISHING_BOAT_OFFSETS: readonly (readonly [number, number])[] = [[0, -46], [-60, -18], [60, -18]];
const PLOT_LEADER_CELL = 3;
/** 牲畜在自己那块草场内来回的半程（PRODUCTION_ZOOM 级像素），不出本块 */
const PASTURE_WANDER_PX = Math.round(36 * STRATEGIC_SPRITE_SCALE);
/** 农田 / 水田 / 草场一块地皮（东西约 3 公里）内允许的最大高差（米）；超过就是山地，不铺 */
const PLOT_MAX_RELIEF_M = 110;
/** 地皮选址由近到远的几圈半径（经度度数；纬度方向再 ×0.85），最远约 40 km */
const PLOT_SEARCH_RINGS_DEG: readonly number[] = [0.19, 0.25, 0.33, 0.42];
/** 渔场离据点多远（度）：先找稍远的外海，找不到退回近海，再不行往更远处找 */
const FISHING_RADII_DEG: readonly number[] = [0.08, 0.10, 0.125, 0.15, 0.18, 0.05, 0.065, 0.22, 0.28, 0.36];
/** 搁浅鲸往多远的海面找岸线（度）：zoom 9 起就看得见，离据点要远些，不压城 */
const WHALE_SEA_RADII_DEG: readonly number[] = [0.30, 0.38, 0.47, 0.57, 0.67, 0.14, 0.20, 0.25];
/** 近景田块缓存张数（一张约 0.12 MB） */
const NEAR_PLOT_CACHE = 160;
/** 同一种田有几种切法 */
const NEAR_PLOT_VARIANTS = 6;
/** 积雪标志（queryWinterSnow：0 无 1 雪 2 深雪 3 雪林 4 残雪）→ 雪盖多厚，与地面瓦片同一份数据 */
const NEAR_PLOT_SNOW: readonly number[] = [0, .7, .92, .7, .16];
/** 第一次选址起等河流数据多久；一直没有就不再等，田照样铺 */
const RIVER_DATA_WAIT_MS = 30000;
interface NearPlotCanvas { canvas: HTMLCanvasElement; ax: number; ay: number; readyAtMs: number }
/** 两组地皮落点的最小间距椭圆半径（PRODUCTION_ZOOM 级像素）：2×2 四块宽约 144、高约 102，外加边侧建筑 */
const PLOT_KEEPOUT_X = 170;
const PLOT_KEEPOUT_Y = 120;
const CULL_MARGIN_DEG = 0.6;
/** 潜在森林度达到此值才算「附近有林」，才允许狩猎 / 伐木 */
const FOREST_POTENTIAL_MIN = 0.5;
/** 森林掩膜没到时按环境区估「有林」 */
const FOREST_ZONES_FALLBACK: ReadonlySet<string> = new Set(['WEU', 'CEU', 'NEB', 'SIB', 'NAM', 'SWM', 'NEO', 'SEA']);
const FADE_TO_DAMAGE_SEC = 1.1;
/** 生产方式（农田、牧场、猎场、渔场等）出现时的渐显时长（秒） */
const PRODUCTION_FADE_IN_SEC = 1.5;
/** 生产方式离屏/退场时的渐隐时长（秒） */
const PRODUCTION_FADE_OUT_SEC = 1.2;
/** 素材首次/重载就绪后的兜底渐显时长（秒） */
const ASSET_READY_FADE_IN_SEC = 1.0;
/** 猎捕循环猎物腐尸渐隐与下只活猎物渐显时长（秒） */
const HUNT_PREY_FADE_SEC = 1.5;
/** 缩放越界或显隐开关触发的整层渐隐/渐显时长（秒）；生产方式在缩小到 zoom 10 时也按它退场 */
const LAYER_FADE_SEC = 0.6;
/** 战后废墟、余火与浓烟保留时长（秒）：2026-11-09 主人令「一律持续 15 秒就行，无论过不过年」 */
const WAR_DAMAGE_LINGER_SEC = 15;
const FADE_RECOVER_PEACE_SEC = 2.4;
const SEASON_TRANSITION_SEC = 5;
const HUNT_CYCLE_SEC = 30;
const HUNT_DEATH_START_SEC = 10;
const HUNT_DECAY_START_SEC = 13;
const HUNT_CARRY_START_SEC = 23;
const HUNT_RETURN_START_SEC = 27;
const HUNT_NEXT_PREY_SEC = HUNT_RETURN_START_SEC;

function smoothstep01(t: number): number {
    const x = Math.max(0, Math.min(1, t));
    return x * x * (3 - 2 * x);
}

/**
 * 🔴 真实海岸搁浅鲸鱼动态生态与生命周期（2026-11-10 主人令）：
 * 1. 初期（0~45s 新搁浅）：抹香鲸/巨鲸完整搁浅于潮间浅滩，周围赶来 1~2 名村民/小船蹲跪采割（BEACHED_WHALE 100%）；
 * 2. 中期（45~70s 采割肉尽）：鲸肉取空肉身渐隐，巨兽白骨残骸（ANIMAL_SKELETON）逐渐显现，采割者离去；
 * 3. 终期（70~85s 潮汐流沙冲刷）：白骨受海水潮汐冲刷与流沙掩埋逐渐淡出消逝，海滩回归平静；
 * 4. 彻底平息后，下一次在另一处外海海岸随机重新发生（不固定于单一据点、不写死同一经纬度）。
 */
const WHALE_STAGE_FRESH_SEC = 45;
const WHALE_STAGE_DECAY_SEC = 25;
const WHALE_STAGE_SKELETON_SEC = 18;
const WHALE_STAGE_WASH_SEC = 12;
const WHALE_TOTAL_LIFECYCLE_SEC = WHALE_STAGE_FRESH_SEC + WHALE_STAGE_DECAY_SEC + WHALE_STAGE_SKELETON_SEC + WHALE_STAGE_WASH_SEC; // 100 秒
const MAX_CONCURRENT_BEACHED_WHALES = 2;

interface DynamicCoastalWhale {
    id: string;
    cityId: string;
    spawnTimeSec: number;
    whalePos: Pt;
    variant: number;
    mirror: boolean;
    villagers: Array<{
        pos: Pt;
        dir: 'VIL_MALE_HUNTER' | 'VIL_MALE_FORAGER';
        action: 'gather' | 'work';
        facing: number;
        phase: number;
    }>;
    ships: Array<{
        pos: Pt;
        facing: number;
        fishResource: string;
        phase: number;
    }>;
}

/** 67 文化 → 生计配置表（注意：陆地列表不含渔夫，所有渔业一律在海中生成渔船与海鱼群） */
const LIVELIHOOD_SPECS: Record<LivelihoodCategory, LivelihoodSpec> = {
    farming_rice: {
        category: 'farming_rice',
        villagers: ['VIL_MALE_FARMER', 'VIL_FEMALE_FARMER'],
        animals: ['BUFFALO', 'GOOSE', 'CHICKEN'],
        winterRestAboveLat: 29,
    },
    farming_dry: {
        category: 'farming_dry',
        villagers: ['VIL_MALE_FARMER', 'VIL_FEMALE_FARMER'],
        animals: ['COW_BROWN', 'SHEEP', 'PIG'],
        winterRestAboveLat: 27,
    },
    nomadic_steppe: {
        category: 'nomadic_steppe',
        villagers: ['VIL_MALE_SHEPHERD'],
        animals: ['HORSE', 'SHEEP', 'GOAT'],
        winterRestAboveLat: 36,
    },
    nomadic_oasis: {
        category: 'nomadic_oasis',
        villagers: ['VIL_MALE_SHEPHERD'],
        animals: ['CAMEL', 'DROMEDARY', 'GOAT', 'HORSE'],
        winterRestAboveLat: 35,
    },
    highland_pastoral: {
        category: 'highland_pastoral',
        villagers: ['VIL_MALE_SHEPHERD'],
        animals: ['COW_BLACK', 'LLAMA', 'ALPACA', 'SHEEP'],
        winterRestAboveLat: 32,
    },
    forest_hunting: {
        category: 'forest_hunting',
        villagers: ['VIL_MALE_HUNTER'],
        animals: ['DEER', 'BOAR', 'TURKEY', 'GUANACO'],
        winterRestAboveLat: 90, // 渔猎民族支持冬猎踏雪
    },
    forest_logging: {
        category: 'forest_logging',
        villagers: ['VIL_MALE_LUMBERJACK'],
        animals: ['DEER', 'BOAR'],
        winterRestAboveLat: 90,
    },
    maritime_fishing: {
        category: 'maritime_fishing',
        villagers: ['VIL_MALE_FORAGER'], // 仅找不到海域时的陆上组合，绝不再改种田
        animals: ['CHICKEN', 'GOAT'],
        winterRestAboveLat: 48,
    },
    mining_foraging: {
        category: 'mining_foraging',
        villagers: ['VIL_MALE_MINER'],
        animals: ['GOAT', 'COW_BROWN'],
        winterRestAboveLat: 42,
    },
};

/**
 * 🔴 2026-11-05 主人令「有的文化这9种可能都有……该如何符合历史安排」：原来的「一文化一种生产方式」表已删，
 *   改为 src/world/environment/livelihoodCatalog.ts 的「文化权重 × 地理门槛」，每组单独抽。
 */

/**
 * 牧群按文化配种；每种组合仍固定三只，四畜种池按固定哈希起点连续取三只。
 * 🔴 2026-10-31 看素材样子修正：CAMEL 文件夹是**单峰驼**、DROMEDARY 文件夹是**双峰驼**（名字与样子相反）。
 *    契丹 / 中亚 / 西域用双峰驼 → DROMEDARY；阿拉伯 / 柏柏尔 / 拉贾斯坦用单峰驼 → CAMEL。
 */
const PASTORAL_ANIMAL_POOLS: Readonly<Record<string, readonly string[]>> = {
    MONGOL: ['HORSE', 'SHEEP', 'GOAT'],
    MOBEI_MONGOL: ['HORSE', 'SHEEP', 'GOAT'],
    YURT: ['HORSE', 'SHEEP', 'GOAT'],
    XIANBEI: ['HORSE', 'SHEEP', 'GOAT'],
    HUNS: ['HORSE', 'SHEEP', 'GOAT'],
    CUMAN: ['HORSE', 'SHEEP', 'GOAT'],
    TURKS: ['HORSE', 'SHEEP', 'GOAT'],
    HEXI: ['HORSE', 'SHEEP', 'GOAT', 'DROMEDARY'],
    CENTRAL_ASIA: ['DROMEDARY', 'HORSE', 'SHEEP', 'GOAT'],
    WESTERN: ['DROMEDARY', 'HORSE', 'SHEEP', 'GOAT'],
    PERSIAN: ['SHEEP', 'SHEEP', 'GOAT'],
    SASANIAN: ['SHEEP', 'SHEEP', 'GOAT'],
    ORIE: ['CAMEL', 'GOAT', 'SHEEP', 'HORSE'],
    BERBER: ['CAMEL', 'GOAT', 'SHEEP', 'HORSE'],
    GURJARAS: ['CAMEL', 'GOAT', 'SHEEP'],
    // DE 无独立牦牛素材，COW_BLACK 仅作高原牦牛视觉代理；不再把野生盘羊当家畜放牧。
    TIBET: ['COW_BLACK', 'SHEEP', 'GOAT', 'HORSE'],
    // 安第斯—南美南部：1492 年前只有羊驼／美洲驼可放
    INCA: ['LLAMA', 'ALPACA'],
    MUISCA: ['LLAMA', 'ALPACA'],
    MAPUCHE: ['LLAMA', 'ALPACA'],
    // 潘诺尼亚平原：马牛羊混牧
    MAGYAR: ['HORSE', 'COW_BW', 'SHEEP'],
};

/** 定居文化的牧场畜种：本文化耕牛 + 绵羊 + 山羊（欧洲花斑牛、南欧黑牛、其余黄牛，与农田役畜同一口径） */
function pastoralPoolFor(style: string, cat: LivelihoodCategory, lng: number): readonly string[] {
    const special = PASTORAL_ANIMAL_POOLS[style];
    if (cat === 'nomadic_oasis') {
        // 驼牧组的畜种池里要有骆驼：素材 DROMEDARY 文件夹是双峰驼（中亚以东），CAMEL 是单峰驼（西亚北非）
        const base = special ?? ['SHEEP', 'GOAT'];
        if (base.includes('CAMEL') || base.includes('DROMEDARY')) return base;
        return [lng >= 55 ? 'DROMEDARY' : 'CAMEL', ...base];
    }
    if (special) return special;
    if (cat === 'highland_pastoral') return ['COW_BLACK', 'SHEEP', 'GOAT'];   // 旧大陆高原；羊驼只给上面的美洲文化
    return [farmOxSpecies(style, 'farming_dry'), 'SHEEP', 'GOAT'];
}

/**
 * 🔴 2026-10-28 主人令「现在种田的四块田都是一个在耕作，太单一了，可以把其中一个随机养猪」：
 *   农田四块里随机一块改养猪（四块地皮不动，仍是农田）。按史，新大陆（美洲原住民彼时无家猪）与
 *   伊斯兰／印度文化圈不养猪，这些文化的农田保持四块全种农夫，不拿别的牲畜硬凑（要一律放猪，主人一句话即改）。
 */
const PIG_KEEPING_EXCLUDED_CULTURES: ReadonlySet<string> = new Set([
    // 美洲原住民：1492 年前无家猪（DEC 素材里的 PIG 是欧洲家猪）
    'MUISCA', 'MAYANS', 'TUPI', 'MAPUCHE', 'INCA', 'AMERICA',
    // 伊斯兰／印度文化圈：不养猪（与上方牧群配种表口径一致）
    'MUGHAL', 'BENGALIS', 'PURU', 'INDIA',
]);

/**
 * 🔴 2026-10-31 主人令「农田只有猪，没有牛，我设计了牛，请修复」＋「把所有元素都解析，都要显示，套用，多样化」：
 *   农田四块里的牲畜块按文化取役畜，并把素材库里的三种牛都用上（黄牛 / 花斑牛 / 黑牛）：
 *   · 稻作区＝水牛（BUFFALO，江南/东南亚水田役畜）；
 *   · 旱作区＝黄牛（COW_BROWN，欧亚非旱地耕牛）；西欧—中欧—北欧的赤白花斑牛＝COW_BW；
 *     南欧—伊比利亚—地中海黑牛＝COW_BLACK；
 *   · 美洲原住民 1492 年前既无牛也无猪：安第斯与南美南部用羊驼（LLAMA），中美洲与亚马孙用火鸡（TURKEY）。
 *   不在这张表里的文化按作物类型取牛，绝不空手（有田就有役畜）。
 */
const FARM_OX_BY_CULTURE: Readonly<Record<string, string>> = {
    INCA: 'LLAMA', MUISCA: 'LLAMA', MAPUCHE: 'LLAMA',
    MAYANS: 'TURKEY', TUPI: 'TURKEY', AMERICA: 'TURKEY',
};

/** 花斑牛（COW_BW）：西欧—中欧—北欧—东欧的赤白花牛带（荷尔斯泰因—西门塔尔—丹麦红白） */
const COW_BW_CULTURES: ReadonlySet<string> = new Set([
    'FRANKS', 'BURGUNDIANS', 'GERMANIC', 'SAXONS', 'BRITONS', 'POLES', 'SLAVIC', 'LATIN', 'ROMA',
    'EAST', 'MAGYAR', 'BULGARIANS', 'BOHEMIANS', 'VARANGIANS', 'DANES', 'VIKINGS', 'LITHUANIANS',
]);
/** 黑牛（COW_BLACK）：伊比利亚—南欧—地中海黑牛带 */
const COW_BLACK_CULTURES: ReadonlySet<string> = new Set([
    'SPANISH', 'PORTUGUESE', 'SICILIANS', 'MACEDONIAN', 'BYZANTINE', 'ARMENIANS', 'GEORGIANS',
]);

function farmOxSpecies(style: string, cat: LivelihoodCategory): string {
    const special = FARM_OX_BY_CULTURE[style];
    if (special) return special;
    if (cat === 'farming_rice') {
        // 温带稻作（朝鲜半岛、日本）按史用黄牛／朝鲜牛耕作；水牛只在水热充足的亚热带—热带稻作区（江南、东南亚、南亚）
        if (style === 'KOREA' || style === 'JAPAN') return 'COW_BROWN';
        return 'BUFFALO';
    }
    if (COW_BW_CULTURES.has(style)) return 'COW_BW';
    if (COW_BLACK_CULTURES.has(style)) return 'COW_BLACK';
    return 'COW_BROWN';
}

/**
 * 🔴 2026-10-31「都要显示，套用，多样化」：农田第二块（原来写死一头猪）改按生计/文化出家畜，
 *   让素材库里的猪、鸡、鹅、绵羊、山羊、驴都能在战略地图出现；伊斯兰/印度/美洲原住民不养猪，池里去掉 PIG。
 */
const FARM_PEN_BY_CATEGORY: Readonly<Record<LivelihoodCategory, readonly string[]>> = {
    farming_rice: ['PIG', 'CHICKEN', 'GOOSE', 'PIG', 'CHICKEN'],
    farming_dry: ['PIG', 'CHICKEN', 'SHEEP', 'GOAT', 'DONKEY', 'PIG'],
    nomadic_steppe: ['SHEEP', 'GOAT', 'HORSE'],
    nomadic_oasis: ['GOAT', 'SHEEP', 'DONKEY'],
    highland_pastoral: ['SHEEP', 'GOAT', 'LLAMA'],
    forest_hunting: ['CHICKEN', 'GOAT'],
    forest_logging: ['CHICKEN', 'GOAT', 'DONKEY'],
    maritime_fishing: ['CHICKEN', 'GOOSE', 'GOAT'],
    mining_foraging: ['GOAT', 'DONKEY', 'CHICKEN', 'SHEEP'],
};

/** 农舍旁的零散家畜（采集 / 伐木 / 矿冶组合没有地皮，也要有家畜：鸡、山羊、驴、绵羊） */
const SETTLEMENT_PEN_BY_CATEGORY: Readonly<Record<LivelihoodCategory, readonly string[]>> = {
    farming_rice: ['CHICKEN', 'GOOSE'],
    farming_dry: ['CHICKEN', 'GOAT', 'DONKEY'],
    nomadic_steppe: ['SHEEP', 'GOAT'],
    nomadic_oasis: ['GOAT', 'DONKEY'],
    highland_pastoral: ['SHEEP', 'GOAT'],
    forest_hunting: ['CHICKEN'],
    forest_logging: ['CHICKEN', 'DONKEY'],
    maritime_fishing: ['CHICKEN', 'GOOSE'],
    mining_foraging: ['GOAT', 'DONKEY', 'CHICKEN'],
};

/** 按文化覆盖的畜圈：安第斯—南美南部养羊驼／美洲驼（素材里的 ALPACA 只在这里出场） */
const FARM_PEN_BY_CULTURE: Readonly<Record<string, readonly string[]>> = {
    INCA: ['LLAMA', 'ALPACA'],
    MUISCA: ['LLAMA', 'ALPACA'],
    MAPUCHE: ['LLAMA', 'ALPACA'],
    // 中美洲／亚马孙：1492 年前只有火鸡可养，没有马牛羊猪驴鸡
    MAYANS: ['TURKEY'],
    TUPI: ['TURKEY'],
    AMERICA: ['TURKEY'],
};

/** 该文化的农田畜种池：耕牛排第一，后面按生计／文化追加猪、鸡、鹅、羊、山羊、驴…（去重、禁猪文化剔除 PIG） */
function farmLivestockPool(style: string, cat: LivelihoodCategory): string[] {
    const ox = farmOxSpecies(style, cat);
    const pen = FARM_PEN_BY_CULTURE[style] ?? FARM_PEN_BY_CATEGORY[cat] ?? [];
    const out: string[] = [];
    for (const sp of [ox, ...pen]) {
        if (sp === 'PIG' && PIG_KEEPING_EXCLUDED_CULTURES.has(style)) continue;
        if (!out.includes(sp)) out.push(sp);
    }
    return out;
}

function pickPenSpecies(
    ownerId: string,
    style: string,
    cat: LivelihoodCategory,
    pool: Readonly<Record<LivelihoodCategory, readonly string[]>>,
    salt: number,
): string | undefined {
    const source = FARM_PEN_BY_CULTURE[style] ?? pool[cat] ?? [];
    const candidates = source.filter(
        (sp) => sp !== 'PIG' || !PIG_KEEPING_EXCLUDED_CULTURES.has(style),
    );
    if (!candidates.length) return undefined;
    return candidates[Math.floor(strHash01(ownerId, salt) * candidates.length) % candidates.length];
}

function strHash01(s: string, salt: number): number {
    let h = (salt * 2654435761) | 0;
    for (let i = 0; i < s.length; i++) {
        h = Math.imul(h ^ s.charCodeAt(i), 1597334677);
    }
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
}

/**
 * 地图位移 → DE 八向精灵编号。DE 素材的 8 个方向（对着马 / 渔船 / 村民帧图逐个核过）：
 * 0 东北 · 1 东 · 2 东南 · 3 南（正对镜头）· 4 西南 · 5 西 · 6 西北 · 7 北（背对镜头）。
 * 与战术战场 Scene13WarLayer.dir8 同一套。纬度向北为屏幕上方、经度向东为屏幕右方。
 * 🔴 旧版把 0 当成南，整体偏 135°：往东走脸朝西北，猎人搬肉时看起来倒着走。
 */
function dirFromDelta(dLat: number, dLng: number): number {
    const deg = ((Math.atan2(dLat, dLng) * 180) / Math.PI + 360) % 360;   // 0 东、90 北
    return (((1 - Math.round(deg / 45)) % 8) + 8) % 8;
}

/**
 * 根据渔猎 / 伐木文化与真实冬雪分布返回四季对应的树种组合 [春, 夏, 秋, 冬] 与伴生灌木。
 * 会长树丛的只有东北（渔猎）与瓦良格、美洲、立陶宛（山地伐木）四个文化；原来滇黔 / 图皮 / 玛雅 / 马普切几套走不到，已删。
 * 🔴 2026-10-31：取完再过植物总表——树种不合所在环境区就换成本区主树种（与战略植被、战术战场同一条规则）。
 */
function pickHuntingForestPalette(style: string, lat: number, lng: number, idx: number): {
    springTree: string;
    summerTree: string;
    autumnTree: string;
    winterTree: string;
    bushName: string;
    bushLib: 'SUCAI_NATURE' | 'SUCAI_RESOURCE';
    isBamboo: boolean;
} {
    const wf = queryWinterSnow(lat, lng);
    const hasWinterSnow = hasWorldBaseData()
        ? (wf === 1 || wf === 2 || wf === 3)
        : Math.abs(lat) > 38;
    if (style === 'NORTHEAST' || style === 'VARANGIANS') {
        const pine = idx % 2 === 0;
        const mainPine = style === 'NORTHEAST' ? 'ASIAN_PINE' : 'PINE';
        const base = pine ? mainPine : 'BIRCH_GREEN';
        return {
            springTree: seasonalDeTree(base, 0, false),
            summerTree: seasonalDeTree(base, 1, false),
            autumnTree: seasonalDeTree(base, 2, false),
            winterTree: seasonalDeTree(base, 3, hasWinterSnow),
            bushName: idx % 2 === 0 ? 'FORAGE_BUSH' : 'UNDERBRUSH',
            bushLib: idx % 2 === 0 ? 'SUCAI_RESOURCE' : 'SUCAI_NATURE',
            isBamboo: false,
        };
    }
    // AMERICA / GEORGIANS 等温带山林渔猎
    const isPine = idx % 3 === 0;
    const base = isPine ? 'PINE' : 'OAK';
    return {
        springTree: seasonalDeTree(base, 0, false),
        summerTree: seasonalDeTree(base, 1, false),
        autumnTree: seasonalDeTree(base, 2, false),
        winterTree: seasonalDeTree(base, 3, hasWinterSnow),
        bushName: idx % 2 === 0 ? 'FORAGE_BUSH' : 'BUSH_TREE_A',
        bushLib: idx % 2 === 0 ? 'SUCAI_RESOURCE' : 'SUCAI_NATURE',
        isBamboo: false,
    };
}

/** 树丛树种合区域：主树种（夏态）属于本区就原样保留；否则整组换成本区主树种，四季形态按战术同一套 seasonalDeTree */
function regionalizeGrovePalette(
    pal: ReturnType<typeof pickHuntingForestPalette>, lat: number, lng: number, roll01: number,
): ReturnType<typeof pickHuntingForestPalette> {
    if (plantAllowedAt(lat, lng, pal.summerTree)) return pal;
    const wf = queryWinterSnow(lat, lng);
    const hasWinterSnow = hasWorldBaseData() ? (wf === 1 || wf === 2 || wf === 3) : Math.abs(lat) > 38;
    const base = plantTreeAt(lat, lng, roll01);
    return {
        ...pal,
        springTree: seasonalDeTree(base, 0, false),
        summerTree: seasonalDeTree(base, 1, false),
        autumnTree: seasonalDeTree(base, 2, false),
        winterTree: seasonalDeTree(base, 3, hasWinterSnow),
        isBamboo: base === 'BAMBOO' || base === 'LUSH_BAMBOO',
    };
}

export class CityLifeAmbientLayer {
    private map: L.Map;
    private plotCanvas: HTMLCanvasElement;
    private plotCtx: CanvasRenderingContext2D;
    /** 画好的近景田块，最久没用的先丢 */
    private nearPlots = new Map<string, NearPlotCanvas>();
    private nearPlotBakedThisFrame = false;
    private nearPlotMix: HTMLCanvasElement | null = null;
    private riverWaitUntilMs = 0;
    private canvas: HTMLCanvasElement;
    private ctx: CanvasRenderingContext2D;
    private fxCanvas: HTMLCanvasElement;
    private fxCtx: CanvasRenderingContext2D;
    private running = false;
    private lastTime = 0;
    /** 限帧闸：静止时 30 帧，缩放/大幅平移立刻重画（见 AmbientFrameGate） */
    private readonly frameGate = new AmbientFrameGate();
    private nowMs = 0;
    private assets = new Map<string, SpriteSheetAsset>();
    private stripAssets = new Map<string, StripStaticAsset>();
    private actorsByCity = new Map<string, CityLifeActor[]>();
    /** 本次生成某据点时，有地皮因高程瓦片未到而被拒（见 isPlotCellFlatLand） */
    private plotElevPending = false;
    /** 已定案的所有地皮（农田 / 水田 / 草场）的 PRODUCTION_ZOOM 级像素落点，新地皮不许与之重叠 */
    private placedPlots: { cityId: string; x: number; y: number }[] = [];
    /** 陆海瓦片重排期间保留的上一版布局：新布局暂时算不出来（数据没到）时继续用它，不让地块凭空消失 */
    private prevActorsByCity = new Map<string, CityLifeActor[]>();
    private retireSeq = 0;
    private forestByCity = new Map<string, CityForestProp[]>();
    private forestKindByCity = new Map<string, 'forest_hunting' | 'forest_logging'>();
    private geoByCity = new Map<string, LivelihoodGeo>();
    /** 树林几何按「据点｜狩猎或伐木」缓存（同一据点同一种林场固定同一位置）；forestByCity 只放当前布局实际要画的 */
    private groveCache = new Map<string, CityForestProp[]>();
    private activeActors = new Map<string, CityLifeActor>();
    private endangeredCities = new Set<string>();
    /** 每城的战损进度，港口、炉火、树丛、生产组合共用这一份；城恢复原样后删掉 */
    private cityDamage = new Map<string, CityDamage>();
    /** 生产方式随缩放级别进退场的系数 0..1（搁浅鲸旁的人和船用） */
    private productionAlpha = 0;
    private cityPresenceAlpha = new Map<string, number>();
    private lastCombatScanMs = 0;
    private clearedWhileHidden = false;
    private layerVisible = true;
    private layerAlpha = 0;
    private appliedLayerOpacity = -1;
    /** 自己画的码头 */
    private readonly paintedPorts: PaintedPortMarkers;
    /** DE 船坞的落点缓存（关掉「写实据点」时用） */
    private cityPortDockCache = new Map<string, CityPortDock | null>();
    private visibleCitiesKey = '';
    private visibleCitiesCache: CityDataV2[] = [];
    /** 真实海岸搁浅鲸鱼生态（自然随机偶发 + 完整生命周期） */
    private activeCoastalWhales: DynamicCoastalWhale[] = [];
    private lastWhaleSpawnCheckSec = 0;
    private recentWhaleCityIds = new Set<string>();
    private static readonly ASSET_BUDGET_BYTES = 64 * 1024 * 1024;

    constructor(map: L.Map) {
        this.map = map;
        // 🔴 2026-10-31 主人令「动物碰到人要逃跑」：据点外劳作的村民登记给野生动物层
        registerHumanPresence(() => {
            const out: { lat: number; lng: number; r: number }[] = [];
            for (const a of this.activeActors.values()) {
                if (a.isAnimal || a.isSeaFishing || a.retiring) continue;
                out.push({ lat: a.lastDrawPos.lat, lng: a.lastDrawPos.lng, r: VILLAGER_SCARE_RADIUS_DEG });
            }
            return out;
        });
        let plotPane = map.getPane('cityLifePlotPane');
        if (!plotPane) {
            plotPane = map.createPane('cityLifePlotPane');
            plotPane.style.zIndex = String(PLOT_PANE_ZINDEX);
            plotPane.style.pointerEvents = 'none';
        }
        this.plotCanvas = document.createElement('canvas');
        this.plotCanvas.className = 'leaflet-zoom-animated';
        this.plotCanvas.style.pointerEvents = 'none';
        plotPane.appendChild(this.plotCanvas);
        const plotCtx = this.plotCanvas.getContext('2d');
        if (!plotCtx) throw new Error('CityLifeAmbientLayer: plot 2d context unavailable');
        this.plotCtx = plotCtx;

        let pane = map.getPane('cityLifePane');
        if (!pane) {
            pane = map.createPane('cityLifePane');
            pane.style.zIndex = String(PANE_ZINDEX);
            pane.style.pointerEvents = 'none';
        }
        this.canvas = document.createElement('canvas');
        this.canvas.className = 'leaflet-zoom-animated';
        this.canvas.style.pointerEvents = 'none';
        pane.appendChild(this.canvas);
        const ctx = this.canvas.getContext('2d');
        if (!ctx) throw new Error('CityLifeAmbientLayer: 2d context unavailable');
        this.ctx = ctx;

        let fxPane = map.getPane('cityFlipbookPane');
        if (!fxPane) {
            fxPane = map.createPane('cityFlipbookPane');
            fxPane.style.zIndex = String(FLIPBOOK_PANE_ZINDEX);
            fxPane.style.pointerEvents = 'none';
        }
        this.fxCanvas = document.createElement('canvas');
        this.fxCanvas.className = 'leaflet-zoom-animated';
        this.fxCanvas.style.pointerEvents = 'none';
        fxPane.appendChild(this.fxCanvas);
        const fxCtx = this.fxCanvas.getContext('2d');
        if (!fxCtx) throw new Error('CityLifeAmbientLayer: fx 2d context unavailable');
        this.fxCtx = fxCtx;

        this.paintedPorts = new PaintedPortMarkers(map);
        this.resize();
        map.on('resize', () => this.resize());
        if (!hasWorldBaseData()) {
            void loadWorldBaseData('/world/world-base.png').then((ok) => {
                // 冬雪数据到了：树丛四季树种要按雪线重取；只刷新树丛缓存，不改动已生成的农田与村民落点
                if (ok) {
                    this.groveCache.clear();
                    for (const [cityId, kind] of this.forestKindByCity.entries()) {
                        const city = CITIES_V2.find((c) => c.id === cityId);
                        if (city) {
                            this.forestByCity.set(cityId, this.getOrCreateCityForest(city, kind));
                        }
                    }
                }
            });
        }
        // 🔴 [2026-10-28 修复镜头跟随晃动] 不在任何地图事件（含 move / moveend / zoom / viewreset）中单独调用 reposition()，
        //    唯一只在 draw() 绘制那一刻同步对齐画布与投影，不重定位期间画布随 mapPane 硬件变换与底图严丝合缝移动。
    }

    private resize(): void {
        const s = this.map.getSize();
        this.plotCanvas.width = s.x;
        this.plotCanvas.height = s.y;
        this.canvas.width = s.x;
        this.canvas.height = s.y;
        this.fxCanvas.width = s.x;
        this.fxCanvas.height = s.y;
        this.reposition();
    }

    private reposition(): void {
        // 将画布锚定在整数 Layer 像素坐标 (-Math.round(panePos.x), -Math.round(panePos.y))，
        // 亚像素小数位移交给外层 mapPane GPU translate3d 连续承载，彻底消除画布内静态树木/竹林/农田每帧亚像素重采样闪烁
        const panePos = (this.map as unknown as { _getMapPanePos(): L.Point })._getMapPanePos();
        const topLeft = L.point(-Math.round(panePos.x), -Math.round(panePos.y));
        L.DomUtil.setPosition(this.plotCanvas, topLeft);
        L.DomUtil.setPosition(this.canvas, topLeft);
        L.DomUtil.setPosition(this.fxCanvas, topLeft);
    }

    /** 精确容器画布坐标：与整数锚点 topLeft 配合，既保持慢速走动牲畜的连续平滑，又让静态树木/竹林在画布上锁定整数像素不闪烁 */
    private toContainerPt(lat: number, lng: number): { x: number; y: number } {
        const p = this.map.project([lat, lng], this.map.getZoom());
        const origin = this.map.getPixelOrigin();
        const panePos = (this.map as unknown as { _getMapPanePos(): L.Point })._getMapPanePos();
        return {
            x: p.x - origin.x + Math.round(panePos.x),
            y: p.y - origin.y + Math.round(panePos.y),
        };
    }

    /**
     * 同组的人、畜、船在画布上的位置：组合主人按经纬度落位，其余按 PRODUCTION_ZOOM 级的像素差摆在主人四周。
     * 素材的屏幕大小不随缩放变，全按经纬度摆的话，放到 12、13 级农夫就走出自己的田了。
     */
    private groupContainerPt(anchor: Pt, pos: Pt): { x: number; y: number } {
        const c = this.toContainerPt(anchor.lat, anchor.lng);
        const a = this.plotPx(anchor), p = this.plotPx(pos);
        return { x: c.x + p.x - a.x, y: c.y + p.y - a.y };
    }

    public start(): void {
        if (this.running) return;
        this.running = true;
        this.lastTime = performance.now();
        requestAnimationFrame(this.tick.bind(this));
    }

    public stop(): void {
        this.running = false;
    }

    public setVisible(v: boolean): void {
        this.layerVisible = v;
        if (v) {
            this.plotCanvas.style.display = 'block';
            this.canvas.style.display = 'block';
            this.fxCanvas.style.display = 'block';
        } else if (!this.running) {
            this.plotCanvas.style.display = 'none';
            this.canvas.style.display = 'none';
            this.fxCanvas.style.display = 'none';
        }
    }

    private applyCanvasOpacity(alpha: number): void {
        const clamped = Math.max(0, Math.min(1, alpha));
        if (Math.abs(clamped - this.appliedLayerOpacity) < 0.002) return;
        this.appliedLayerOpacity = clamped;
        const val = clamped >= 0.999 ? '' : clamped.toFixed(3);
        this.plotCanvas.style.opacity = val;
        this.canvas.style.opacity = val;
        this.fxCanvas.style.opacity = val;
        this.paintedPorts.setOpacity(val);
        if (clamped <= 0) this.paintedPorts.clear();
    }

    public debugAssetCount(): number {
        return this.assets.size + this.stripAssets.size;
    }

    public debugAssetBytes(): number {
        let b = 0;
        for (const a of this.assets.values()) {
            for (const im of a.sheets) {
                if (im) b += (im.naturalWidth || 0) * (im.naturalHeight || 0) * 4;
            }
        }
        for (const st of this.stripAssets.values()) {
            if (st.sheet) b += (st.sheet.naturalWidth || 0) * (st.sheet.naturalHeight || 0) * 4;
        }
        return b;
    }

    private getSeason(): number {
        const s = (window as any).game?.timeSystem?.getDisplaySeason?.();
        return typeof s === 'number' && s >= 0 && s <= 3 ? s : 0;
    }

    /** 画面渐变的目标季（跳季渐变中＝新季，否则＝下一季） */
    private getNextSeason(season: number): number {
        const s = (window as any).game?.timeSystem?.getDisplayNextSeason?.();
        return typeof s === 'number' && s >= 0 && s <= 3 ? s : (season + 1) % 4;
    }

    /** 每季 15 秒，季末最后 5 秒平滑进入下一季；smoothstep 让起手与收尾更柔。 */
    private getSeasonBlend(): number {
        const remaining = (window as any).game?.timeSystem?.getDisplayTimeToNextSeason?.();
        if (typeof remaining !== 'number' || !Number.isFinite(remaining)) return 0;
        const t = Math.min(1, Math.max(0, (SEASON_TRANSITION_SEC - Math.max(0, remaining)) / SEASON_TRANSITION_SEC));
        return t * t * (3 - 2 * t);
    }

    private isHardHiddenNow(): boolean {
        // 独立战术画面（13 战斗模式）遮盖战略地图期间（此时 Leaflet 仍停在 zoom 8~9），暂停三层全屏画布重绘。
        // 即时战斗里战略地图始终被底幕盖着，一律当作被盖住
        const tacticalCovered =
            isQuickBattleMode()
            || this.map.getContainer().style.visibility === 'hidden'
            || (window as any).game?.scene13War?.isActive?.() === true
            || (window as any).game?.battleScene?.isLingering?.() === true;
        if (tacticalCovered) return true;
        // 开局地图尚未 setView 时 getZoom() 为 NaN，getBounds() 会抛错，此时先当作隐藏。
        if (!(this.map as any)._loaded) return true;
        const s = this.map.getSize();
        return s.x === 0 || s.y === 0;
    }

    private shouldShowLayer(): boolean {
        if (!this.layerVisible) return false;
        const z = Math.round(this.map.getZoom());
        if (!Number.isFinite(z)) return false;
        return z >= MIN_ZOOM && z <= STRATEGIC_MAX_ZOOM;
    }

    private productionInZoom(): boolean {
        return Math.round(this.map.getZoom()) >= PRODUCTION_ZOOM;
    }

    private isSea(pos: Pt): boolean {
        try {
            return LandSeaSystem.isSeaAt(pos);
        } catch {
            return false;
        }
    }

    /** 所有据点都要等中心与近岸海陆采样完成，不能把“瓦片未到”误当成陆地并永久锁定农业或把地皮落进海里。 */
    private hasPendingLandSeaAround(cLat: number, cLng: number): boolean {
        for (const radius of [0, 0.10, 0.20, 0.36]) {
            const steps = radius === 0 ? 1 : 8;
            for (let i = 0; i < steps; i++) {
                const angle = (i / steps) * Math.PI * 2;
                try {
                    const kind = LandSeaSystem.probeLandSea(
                        cLat + Math.sin(angle) * radius,
                        cLng + Math.cos(angle) * radius
                    );
                    if (kind === 'pending') {
                        this.isSea({ lat: cLat + Math.sin(angle) * radius, lng: cLng + Math.cos(angle) * radius });   // 顺手催拉瓦片
                        return true;
                    }
                } catch {
                    return true;
                }
            }
        }
        return false;
    }

    /** 中心与近郊任一已加载采样点为山地即成立；全部未加载时返回 null，避免把未知当平原。 */
    private isMountainArea(cLat: number, cLng: number): boolean | null {
        let hasKnownLand = false;
        for (let i = 0; i < 9; i++) {
            const angle = (i / 8) * Math.PI * 2;
            const radius = i === 0 ? 0 : 0.18;
            try {
                const kind = LandTerrainSystem.classifyAt({
                    lat: cLat + Math.sin(angle) * radius,
                    lng: cLng + Math.cos(angle) * radius,
                });
                if (kind === 'mountain') return true;
                if (kind === 'plain' || kind === 'sea') hasKnownLand = true;
            } catch {
                // 地形瓦片未准备好时等待后续帧，不据此改变据点生产。
            }
        }
        if (!hasKnownLand) LandSeaSystem.getSampler().scheduleFetch(cLat, cLng);
        return hasKnownLand ? false : null;
    }

    /**
     * 据点周边自然条件（只取一次、永久缓存）：环境区、有无山地、有无天然林。
     * 山地瓦片没到返回 null（本帧不生成，下一帧再判）；森林掩膜没到时按环境区估，且不缓存，等掩膜到了再定。
     */
    private resolveCityGeo(city: CityDataV2): LivelihoodGeo | null {
        const cached = this.geoByCity.get(city.id);
        if (cached) return cached;
        const mountain = this.isMountainArea(city.lat, city.lng);
        if (mountain === null) return null;
        // 据点一带（约 40 km）有没有林：中心加两圈取最大潜在森林度
        let potential: number | null = forestPotentialAt(city.lat, city.lng);
        if (potential !== null) {
            for (const r of [0.2, 0.4]) {
                for (let k = 0; k < 8; k++) {
                    const ang = (k / 8) * Math.PI * 2;
                    const p = forestPotentialAt(city.lat + Math.sin(ang) * r * 0.85, city.lng + Math.cos(ang) * r) ?? 0;
                    if (p > potential) potential = p;
                }
            }
        }
        const forest = potential !== null
            ? potential >= FOREST_POTENTIAL_MIN
            : FOREST_ZONES_FALLBACK.has(envZoneAt(city.lat, city.lng));
        const geo: LivelihoodGeo = buildLivelihoodGeo(city.lat, city.lng, mountain, forest);
        if (potential !== null) this.geoByCity.set(city.id, geo);
        return geo;
    }

    /**
     * 地皮选址：返回 pos 处能铺的地皮块号。农田 / 水田 / 草场都最多 2×2 四块，
     * 主人所在的南块必须能铺，其余三块各自判、能铺几块铺几块（平原多半四块，山谷常常只剩一两块）。
     * 🔴 2026-11-10 主人令「如果是两块田地，要挨着，不要对角」：只保留与主人（南块）共边连成一片的地块，
     *    南北、东西这种只对顶点的组合不算，地里不够就少铺一块，绝不铺成两块对角。
     */
    private plotCellsAt(pos: Pt): number[] {
        const p = this.plotPx(pos);
        const s = PLOT_CELL_OFFSETS[PLOT_LEADER_CELL];
        if (!this.isPlotCellFlatLand(p.x, p.y)) return [];
        const flat = new Set<number>([PLOT_LEADER_CELL]);
        PLOT_CELL_OFFSETS.forEach(([ox, oy], k) => {
            if (k === PLOT_LEADER_CELL) return;
            if (this.isPlotCellFlatLand(p.x + ox - s[0], p.y + oy - s[1])) flat.add(k);
        });
        const keep = new Set<number>();
        const queue: number[] = [PLOT_LEADER_CELL];
        while (queue.length > 0) {
            const k = queue.shift() as number;
            if (keep.has(k)) continue;
            keep.add(k);
            for (const n of PLOT_CELL_ADJACENT[k]) {
                if (flat.has(n) && !keep.has(n)) queue.push(n);
            }
        }
        return PLOT_CELL_OFFSETS.map((_, k) => k).filter((k) => keep.has(k));
    }

    /** 摆位用的像素坐标：固定按 PRODUCTION_ZOOM 级，不随当前缩放变 */
    private plotPx(pos: Pt): L.Point {
        return this.map.project([pos.lat, pos.lng], PRODUCTION_ZOOM);
    }

    private plotLatLng(x: number, y: number): L.LatLng {
        return this.map.unproject([x, y], PRODUCTION_ZOOM);
    }

    /**
     * 整组地皮（2×2 四块 + 外侧建筑）占约 ±150×±100 个 PRODUCTION_ZOOM 级像素；两组落点落在对方这个椭圆内就算重叠。
     * 同时对照全局已定案的地皮和本据点刚放的地皮。
     */
    private plotOverlaps(pos: Pt, extra: { x: number; y: number }[]): boolean {
        const q = this.plotPx(pos);
        for (const list of [this.placedPlots, extra]) {
            for (const o of list) {
                const dx = (q.x - o.x) / PLOT_KEEPOUT_X;
                const dy = (q.y - o.y) / PLOT_KEEPOUT_Y;
                if (dx * dx + dy * dy < 1) return true;
            }
        }
        return false;
    }

    /** 营地主人（没有地皮的伐木、采矿、采集、狩猎）脚下的踩踏土场 */
    private yardKindOf(actor: CityLifeActor): YardKind | null {
        if (actor.isSeaFishing || actor.isAnimal || actor.seasonalPlot || actor.isWhaleHarvester) return null;
        if (actor.dir === 'VIL_MALE_LUMBERJACK') return 'chips';
        if (actor.dir === 'VIL_MALE_MINER') return 'rubble';
        return actor.buildingResource ? 'soil' : null;
    }

    /**
     * 近景田块（NearFields）：按作物制度、季节、块组合画一次就缓存。每帧最多画一张新的，进屏一批组合时不掉帧。
     * 没轮到的返回 null，下一帧再来。
     */
    private nearPlotImage(spec: NearPlotSpec): NearPlotCanvas | null {
        const key = `${spec.kind}|${spec.cells.join('')}|${spec.system}|${spec.season}|${spec.snow}|${spec.variant}|${spec.yard ?? ''}`;
        const hit = this.nearPlots.get(key);
        if (hit) { this.nearPlots.delete(key); this.nearPlots.set(key, hit); return hit; }
        if (this.nearPlotBakedThisFrame) return null;
        this.nearPlotBakedThisFrame = true;
        const im = bakeNearPlot(spec), canvas = document.createElement('canvas');
        canvas.width = im.w; canvas.height = im.h;
        canvas.getContext('2d')?.putImageData(new ImageData(im.data, im.w, im.h), 0, 0);
        const made: NearPlotCanvas = { canvas, ax: im.ax, ay: im.ay, readyAtMs: this.nowMs };
        this.nearPlots.set(key, made);
        if (this.nearPlots.size > NEAR_PLOT_CACHE) this.nearPlots.delete(this.nearPlots.keys().next().value as string);
        return made;
    }

    /** 画一组近景田块。换季时先在小画布上把两季按比例混好再贴：直接叠两张半透明，中途会忽深忽浅 */
    private drawNearPlot(actor: CityLifeActor, spec: Omit<NearPlotSpec, 'season' | 'snow'>, x: number, y: number, season: number, nextSeason: number, blend: number, alpha: number): void {
        const flag = queryWinterSnow(actor.homePos.lat, actor.homePos.lng) ?? 0;
        // 营地的土场四季一个样，只有积雪不同
        const image = (s: number) => this.nearPlotImage({ ...spec, season: spec.kind === 'yard' && s !== 3 ? 1 : s, snow: s === 3 ? NEAR_PLOT_SNOW[flag] ?? 0 : 0 });
        const cur = image(season);
        if (!cur) return;
        const next = blend > 0.01 ? image(nextSeason) : null;
        let src = cur.canvas;
        if (next && next !== cur) {
            const mix = this.nearPlotMix ??= document.createElement('canvas'), m = mix.getContext('2d');
            if (m) {
                if (mix.width !== cur.canvas.width || mix.height !== cur.canvas.height) { mix.width = cur.canvas.width; mix.height = cur.canvas.height; }
                m.globalCompositeOperation = 'copy';   // 顶掉上一组留下的画面
                m.globalAlpha = 1 - blend; m.drawImage(cur.canvas, 0, 0);
                m.globalCompositeOperation = 'lighter';
                m.globalAlpha = blend; m.drawImage(next.canvas, 0, 0);
                src = mix;
            }
        }
        this.plotCtx.globalAlpha = Math.max(0, Math.min(1, alpha * this.assetFadeAlpha(cur.readyAtMs)));
        this.plotCtx.drawImage(src, Math.round(x) - cur.ax, Math.round(y) - cur.ay);
        this.plotCtx.globalAlpha = 1;
    }

    /**
     * 一块地皮（PRODUCTION_ZOOM 级像素中心 x,y）按画出来的菱形撒点：不碰海、不碰湖河、块内高差不超过阈值。
     * 高差超了就是压在山脊上，会把山形盖成一片平绿。
     */
    private isPlotCellFlatLand(x: number, y: number): boolean {
        // 128×96 贴图 0.58 缩放后的半宽 / 半高，绘制时整体下移 4 像素
        const hw = 128 * PLOT_SCALE_BASE / 2;
        const hh = 96 * PLOT_SCALE_BASE / 2;
        // 河从田里穿过去、农夫站在水里：不行。河流数据还没到就先不定案
        const mid = this.plotLatLng(x, y + 4), corner = this.plotLatLng(x + hw, y + 4 + hh);
        const river = riverCrossesDiamond(mid.lat, mid.lng, corner.lng - mid.lng, mid.lat - corner.lat);
        if (river === true) return false;
        if (river === null) {
            this.riverWaitUntilMs ||= performance.now() + RIVER_DATA_WAIT_MS;
            if (performance.now() < this.riverWaitUntilMs) { this.plotElevPending = true; return false; }
        }
        let minElev = Infinity;
        let maxElev = -Infinity;
        for (let gx = -2; gx <= 2; gx++) {
            for (let gy = -2; gy <= 2; gy++) {
                if (Math.abs(gx) + Math.abs(gy) > 2) continue;
                const ll = this.plotLatLng(x + gx / 2 * hw, y + 4 + gy / 2 * hh);
                const water = LandSeaSystem.getWaterSampler().isWaterSync(ll.lat, ll.lng);
                if (water === null) {
                    LandSeaSystem.getWaterSampler().scheduleFetch(ll.lat, ll.lng);
                    this.plotElevPending = true;
                    return false;
                }
                if (water === true || this.isSea({ lat: ll.lat, lng: ll.lng })) return false;
                const elev = LandSeaSystem.getElevationSync(ll.lat, ll.lng);
                if (elev === null) {
                    // 高程没到：本据点这次先不定案（不入缓存），拉到瓦片再判，免得「不知道」被当成平地
                    LandSeaSystem.getSampler().scheduleFetch(ll.lat, ll.lng);
                    this.plotElevPending = true;
                    return false;
                }
                if (elev < minElev) minElev = elev;
                if (elev > maxElev) maxElev = elev;
            }
        }
        return maxElev - minElev <= PLOT_MAX_RELIEF_M;
    }

    private isFarmFullyOnLand(pos: Pt): boolean {
        if (this.isSea(pos)) return false;
        // 128×96 贴图在 0.58 缩放下的半宽／半高（zoom 11），额外留一点柔边余量。
        const radiusLng = 0.027;
        const radiusLat = 0.0205;
        for (const [ring, steps] of [[0.5, 8], [1, 16]] as const) {
            for (let i = 0; i < steps; i++) {
                const angle = (i / steps) * Math.PI * 2;
                if (this.isSea({
                    lat: pos.lat + Math.sin(angle) * radiusLat * ring,
                    lng: pos.lng + Math.cos(angle) * radiusLng * ring,
                })) return false;
            }
        }
        return true;
    }

    /** 严格判定某点处于真实海域（必须连通外海 isOpenOcean，且中心点及周围至少 3 个邻点均为海，绝不把内陆江河湖泊当海） */
    private isDeepEnoughSea(pos: Pt): boolean {
        if (!isOpenOcean(pos.lat, pos.lng)) return false;
        if (!this.isSea(pos)) return false;
        const d = 0.024;
        let seaCount = 0;
        if (this.isSea({ lat: pos.lat + d, lng: pos.lng })) seaCount++;
        if (this.isSea({ lat: pos.lat - d, lng: pos.lng })) seaCount++;
        if (this.isSea({ lat: pos.lat, lng: pos.lng + d })) seaCount++;
        if (this.isSea({ lat: pos.lat, lng: pos.lng - d })) seaCount++;
        return seaCount >= 3;
    }

    /**
     * 从外海锚点 seaPos 朝据点 (cLat, cLng) 反向步进，精确找到海陆交界的海边岸线点（海边船坞落点）：
     * 从海往陆走，遇到第一个陆地点即停，绝不会跨过陆地落到内陆河流上。
     */
    private findSeasideCoastPos(cLat: number, cLng: number, seaPos: Pt): Pt | null {
        const steps = 28;
        let lastSea: Pt = seaPos;
        let hitLand: Pt | null = null;
        for (let s = 1; s < steps; s++) {
            const t = 1 - s / steps;
            const pt: Pt = {
                lat: cLat + (seaPos.lat - cLat) * t,
                lng: cLng + (seaPos.lng - cLng) * t,
            };
            if (this.isSea(pt)) {
                lastSea = pt;
            } else {
                hitLand = pt;
                break;
            }
        }
        if (!hitLand) return null;
        return {
            lat: hitLand.lat * 0.35 + lastSea.lat * 0.65,
            lng: hitLand.lng * 0.35 + lastSea.lng * 0.65,
        };
    }

    /** 在据点周边搜寻真实海域渔场点，并同时返回海边岸线港湾点（全在海边/海中，绝不在内河）。
     *  🔴 2026-10-30 主人令「渔船可以离据点远些显示」：radii 由调用方给，先远后近，沿海小湾照样有渔场；distBias 在每圈上再加一点错落。
     *  🔴 2026-11-10 主人令「不要在河上放港口，一律放海边」：gatePos 从外海反向退到海陆交界岸线，严禁落在内陆河流上。 */
    private findSeaFishingSpot(cLat: number, cLng: number, baseAngle: number, distBias: number, radii: readonly number[]): { homePos: Pt; gatePos: Pt } | null {
        const angleSteps = 20;
        for (const r of radii) {
            const actualR = r * (1 + distBias * 0.12);
            for (let step = 0; step < angleSteps; step++) {
                const offset = (step % 2 === 0 ? 1 : -1) * Math.ceil(step / 2) * ((Math.PI * 2) / angleSteps);
                const ang = baseAngle + offset;
                const cand: Pt = {
                    lat: cLat + Math.sin(ang) * actualR * 0.85,
                    lng: cLng + Math.cos(ang) * actualR,
                };
                if (this.isDeepEnoughSea(cand)) {
                    const coastPos = this.findSeasideCoastPos(cLat, cLng, cand);
                    const gatePos = coastPos ?? {
                        lat: cLat + (cand.lat - cLat) * 0.72,
                        lng: cLng + (cand.lng - cLng) * 0.72,
                    };
                    return { homePos: cand, gatePos };
                }
            }
        }
        return null;
    }

    /**
     * 在沿海据点与外海渔场连线上搜寻真实的「海岸滩涂海陆交界点」，供海岸搁浅鲸鱼（BEACHED_WHALE）组合摆放：
     * - 严格限定在与外洋相通的真实海岸（isOpenOcean，排除里海/死海等内陆湖泊与内陆河流）；
     * - 返回搁浅鲸鱼落点（海陆交界浅滩）以及旁侧 1~2 名村民（滩涂陆侧）或 1~2 艘渔船（近岸海侧）的配对坐标。
     */
    private findCoastalWhaleSpot(
        cLat: number,
        cLng: number,
        seaPos: Pt
    ): { whalePos: Pt; villagerPositions: Pt[]; shipPositions: Pt[] } | null {
        if (!isOpenOcean(cLat, cLng) || !isOpenOcean(seaPos.lat, seaPos.lng)) return null;
        const steps = 28;
        let landEdge: Pt | null = null;
        let seaEdge: Pt | null = null;
        for (let s = 2; s <= steps; s++) {
            const t = s / steps;
            const pt: Pt = {
                lat: cLat + (seaPos.lat - cLat) * t,
                lng: cLng + (seaPos.lng - cLng) * t,
            };
            if (!this.isSea(pt)) {
                const w = LandSeaSystem.getWaterSampler().isWaterSync(pt.lat, pt.lng);
                if (w === false) landEdge = pt;
            } else if (landEdge) {
                seaEdge = pt;
                break;
            }
        }
        if (!landEdge || !seaEdge) return null;

        // 鲸鱼搁浅在海岸浅滩交界处（略偏浅水滩涂，贴合 DE 海岸搁浅表现）
        const whalePos: Pt = {
            lat: landEdge.lat * 0.42 + seaEdge.lat * 0.58,
            lng: landEdge.lng * 0.42 + seaEdge.lng * 0.58,
        };
        const pLand = this.plotPx(landEdge);
        const pSea = this.plotPx(seaEdge);
        const pWhale = this.plotPx(whalePos);
        const vx = pLand.x - pSea.x;
        const vy = pLand.y - pSea.y;
        const len = Math.hypot(vx, vy) || 1;
        // 朝向陆地滩涂的单位向量 (ux, uy) 与沿海岸线切向向量 (tx, ty)
        const ux = vx / len;
        const uy = vy / len;
        const tx = -uy;
        const ty = ux;

        // 旁侧 1~2 个村民：站在鲸鱼紧邻的岸滩陆地侧（绝不入海）
        const villagerPositions: Pt[] = [];
        for (const [alongPx, landDistPx] of [[-10, 18], [12, 20]] as const) {
            for (const extraLand of [0, 8, 16]) {
                const dLand = landDistPx + extraLand;
                const ll = this.plotLatLng(
                    pWhale.x + ux * dLand + tx * alongPx,
                    pWhale.y + uy * dLand + ty * alongPx,
                );
                const cand = { lat: ll.lat, lng: ll.lng };
                if (!this.isSea(cand) && LandSeaSystem.getWaterSampler().isWaterSync(cand.lat, cand.lng) !== true) {
                    villagerPositions.push(cand);
                    break;
                }
            }
        }

        // 旁侧 1~2 艘渔船：停泊在鲸鱼紧邻的近岸海面侧（绝不上岸）
        const shipPositions: Pt[] = [];
        for (const [alongPx, seaDistPx] of [[-16, 32], [20, 36]] as const) {
            for (const extraSea of [0, 12, 24]) {
                const dSea = seaDistPx + extraSea;
                const ll = this.plotLatLng(
                    pWhale.x - ux * dSea + tx * alongPx,
                    pWhale.y - uy * dSea + ty * alongPx,
                );
                const cand = { lat: ll.lat, lng: ll.lng };
                if (this.isSea(cand)) {
                    shipPositions.push(cand);
                    break;
                }
            }
        }

        if (villagerPositions.length === 0 && shipPositions.length === 0) return null;
        return { whalePos, villagerPositions, shipPositions };
    }

    /**
     * 动态海岸搁浅鲸鱼生态（真实偶发 + 完整生命周期）：
     * 仅在外海大洋（isOpenOcean 且近海为 canSpawnDeepSeaWhaleOrNessie 深海区）海岸线上随机低频偶发；
     * 经历 0~45s 新鲜采割 → 45~70s 采空化为白骨残骸 → 70~85s 潮汐冲刷消散 的完整自然历程。
     */
    private updateDynamicCoastalWhales(tSec: number): void {
        if (this.activeCoastalWhales.length > 0) {
            this.activeCoastalWhales = this.activeCoastalWhales.filter(
                (w) => tSec - w.spawnTimeSec < WHALE_TOTAL_LIFECYCLE_SEC
            );
        }
        if (this.activeCoastalWhales.length >= MAX_CONCURRENT_BEACHED_WHALES) return;
        if (tSec - this.lastWhaleSpawnCheckSec < 12) return;
        this.lastWhaleSpawnCheckSec = tSec;

        const spawnChance = this.activeCoastalWhales.length === 0 ? 0.50 : 0.20;
        if (Math.random() >= spawnChance) return;

        let candCities = this.visibleCitiesCache.filter(
            (c) => isOpenOcean(c.lat, c.lng) && !this.recentWhaleCityIds.has(c.id)
        );
        if (candCities.length === 0) {
            this.recentWhaleCityIds.clear();
            candCities = this.visibleCitiesCache.filter((c) => isOpenOcean(c.lat, c.lng));
        }
        if (candCities.length === 0) return;

        const city = candCities[Math.floor(Math.random() * candCities.length)];
        const baseAngle = Math.random() * Math.PI * 2;
        let whaleSpot: { whalePos: Pt; villagerPositions: Pt[]; shipPositions: Pt[] } | null = null;
        let foundSeaPos: Pt | null = null;

        for (let attempt = 0; attempt < 8; attempt++) {
            const ang = baseAngle + attempt * (Math.PI / 4) + (Math.random() - 0.5) * 0.3;
            const seaSpot = this.findSeaFishingSpot(city.lat, city.lng, ang, (Math.random() - 0.5) * 2, WHALE_SEA_RADII_DEG);
            if (!seaSpot) continue;
            if (!canSpawnDeepSeaWhaleOrNessie(seaSpot.homePos.lat, seaSpot.homePos.lng)) continue;
            const spot = this.findCoastalWhaleSpot(city.lat, city.lng, seaSpot.homePos);
            if (spot) {
                whaleSpot = spot;
                foundSeaPos = seaSpot.homePos;
                break;
            }
        }

        if (!whaleSpot || !foundSeaPos) return;

        const companionCount = 1 + (Math.random() < 0.5 ? 0 : 1);
        const useVillagers = whaleSpot.villagerPositions.length > 0
            && (whaleSpot.shipPositions.length === 0 || Math.random() < 0.55);

        const villagers: DynamicCoastalWhale['villagers'] = [];
        const ships: DynamicCoastalWhale['ships'] = [];

        if (useVillagers) {
            const vList = whaleSpot.villagerPositions.slice(0, companionCount);
            vList.forEach((vPos, idx) => {
                const vDir = idx === 0 ? 'VIL_MALE_HUNTER' : 'VIL_MALE_FORAGER';
                const vAct = vDir === 'VIL_MALE_HUNTER' ? 'gather' : 'work';
                const vFacing = dirFromDelta(
                    whaleSpot!.whalePos.lat - vPos.lat,
                    whaleSpot!.whalePos.lng - vPos.lng
                );
                villagers.push({
                    pos: vPos,
                    dir: vDir,
                    action: vAct,
                    facing: vFacing,
                    phase: Math.floor(Math.random() * 1000),
                });
            });
        } else {
            const sList = whaleSpot.shipPositions.slice(0, companionCount);
            const fishPool = Math.abs(city.lat) > 42
                ? ['SALMON_FISH', 'SHORE_FISH', 'TUNA_FISH']
                : ['DORADO_FISH', 'TUNA_FISH', 'SHORE_FISH', 'SALMON_FISH'];
            sList.forEach((sPos, idx) => {
                const sFacing = dirFromDelta(
                    whaleSpot!.whalePos.lat - sPos.lat,
                    whaleSpot!.whalePos.lng - sPos.lng
                );
                ships.push({
                    pos: sPos,
                    facing: sFacing,
                    fishResource: fishPool[Math.floor(Math.random() * fishPool.length)],
                    phase: Math.floor(Math.random() * 1000),
                });
            });
        }

        this.recentWhaleCityIds.add(city.id);
        if (this.recentWhaleCityIds.size > 12) {
            const first = this.recentWhaleCityIds.values().next().value;
            if (first) this.recentWhaleCityIds.delete(first);
        }

        this.activeCoastalWhales.push({
            id: `whale_${city.id}_${Math.floor(tSec)}`,
            cityId: city.id,
            spawnTimeSec: tSec,
            whalePos: whaleSpot.whalePos,
            variant: Math.floor(Math.random() * 8),
            mirror: Math.random() < 0.5,
            villagers,
            ships,
        });
    }

    /** 林场树丛：只有本年布局里抽到狩猎 / 伐木的据点才有；几何按「据点｜林场种类」固定缓存。 */
    private getOrCreateCityForest(city: CityDataV2, cat: 'forest_hunting' | 'forest_logging'): CityForestProp[] {
        const cacheKey = `${city.id}|${cat}`;
        let list = this.groveCache.get(cacheKey);
        if (list) return list;
        list = [];

        const style: BuildingStyle = city.buildingStyle ?? 'CENTRAL';

        const cLat = city.lat;
        const cLng = city.lng;
        const groveCount = 9; // 环绕据点生成 9 簇高低错落的四季树木与灌丛

        for (let i = 0; i < groveCount; i++) {
            const h1 = strHash01(city.id, i * 31 + 101);
            const h2 = strHash01(city.id, i * 31 + 102);
            const h3 = strHash01(city.id, i * 31 + 103);

            const baseAngle = (i / groveCount) * Math.PI * 2 + (h1 - 0.5) * 0.45;
            // 打猎与伐木分开：猎场移到远处外围，伐木林场仍环绕山地据点。
            const distDeg = cat === 'forest_hunting' ? 0.095 + h2 * 0.025 : 0.024 + h2 * 0.041;
            let pos: Pt | null = null;
            for (let attempt = 0; attempt < 8; attempt++) {
                const ang = baseAngle + attempt * (Math.PI / 4);
                const cand = {
                    lat: cLat + Math.sin(ang) * distDeg * 0.85,
                    lng: cLng + Math.cos(ang) * distDeg,
                };
                const validLand = cat === 'forest_hunting' ? this.isFarmFullyOnLand(cand) : !this.isSea(cand);
                if (validLand) {
                    pos = cand;
                    break;
                }
            }
            if (!pos) continue;

            const pal = regionalizeGrovePalette(pickHuntingForestPalette(style, pos.lat, pos.lng, i), pos.lat, pos.lng, h3);
            list.push({
                id: `${city.id}_${cat}_${i}`,
                cityId: city.id,
                pos,
                springTree: pal.springTree,
                summerTree: pal.summerTree,
                autumnTree: pal.autumnTree,
                winterTree: pal.winterTree,
                bushName: pal.bushName,
                bushLib: pal.bushLib,
                isBamboo: pal.isBamboo,
                variant: Math.floor(h3 * 100),
                scaleJitter: 1,
            });
        }

        this.groveCache.set(cacheKey, list);
        return list;
    }

    /** 按城级生成 1~4 套民生组合；固定约一半据点显示，险要不生成。 */
    private getOrCreateCityActors(city: CityDataV2): CityLifeActor[] {
        let list = this.actorsByCity.get(city.id);
        if (list) return list;
        list = [];
        // 位置、类型、组数永远按据点 id 固定；战后原地复耕，不重新抽取（2026-11-09 主人定）。
        const yk = city.id;
        this.plotElevPending = false;

        const cityType = String(city.type);
        const isPass = cityType === 'pass' || cityType === 'Pass';
        const maxSlots = cityType === 'big_city' ? 4
            : cityType === 'medium_city' ? 3
                : cityType === 'small_city' ? 2
                    : cityType === 'stockade' ? 1
                        : 0;
        // 同一据点永远保持同一显示结果与套数，不因视口移动、陆海瓦片重排或跨年重排而闪没。
        if (isPass || maxSlots === 0 || strHash01(city.id, 501) >= 0.5) {
            this.actorsByCity.set(city.id, list);
            return list;
        }
        const totalSlots = maxSlots === 1 ? 1 : 1 + Math.floor(strHash01(yk, 502) * maxSlots);

        const style: BuildingStyle = city.buildingStyle ?? 'CENTRAL';
        const geo = this.resolveCityGeo(city);
        if (geo === null) return this.prevActorsByCity.get(city.id) ?? list;
        // 海陆瓦片没到时一律先不生成（不入缓存，下一帧再来），否则「未到」按陆处理，农田草场会永久落进海里。
        if (this.hasPendingLandSeaAround(city.lat, city.lng)) return this.prevActorsByCity.get(city.id) ?? list;
        // 🔴 2026-11-05 主人令「有的文化这9种可能都有」：地理先去掉做不了的，剩下按文化权重每组各抽一次（见 livelihoodCatalog）。
        const candidates = livelihoodCandidates(style, geo, city.lat, city.lng);
        /** 本城这次找渔场失败过：后面各组不再抽渔业 */
        const noFishing = new Set<LivelihoodCategory>();

        // 猎物池（只给猎人用）：美洲文化换池
        let preyAnimalPool = LIVELIHOOD_SPECS.forest_hunting.animals;
        if (style === 'INCA') preyAnimalPool = ['LLAMA', 'ALPACA'];
        else if (style === 'MAPUCHE') preyAnimalPool = ['GUANACO', 'HORSE'];
        else if (style === 'AMERICA' || style === 'MAYANS' || style === 'TUPI') preyAnimalPool = ['TURKEY', 'DEER'];

        const cLat = city.lat;
        const cLng = city.lng;
        const deStyle = resolveCityDeBuildingStyle(city.id, city.type, city.region, cLat, cLng, city.buildingStyle);

        const villagerPresets: WarDamagePreset[] = [
            'corpse_and_fence',
            'broken_cart_and_bones',
            'rubble_and_corpse',
        ];
        const fishPool = Math.abs(cLat) > 42
            ? ['SALMON_FISH', 'SHORE_FISH', 'TUNA_FISH']
            : ['DORADO_FISH', 'TUNA_FISH', 'SHORE_FISH', 'SALMON_FISH'];

        // 树林只跟随本年抽到狩猎／伐木的组：第一组林场定下本城树丛（狩猎在远处外围、伐木环绕据点）
        let forestKind: 'forest_hunting' | 'forest_logging' | null = null;
        let forestNodes: CityForestProp[] = [];

        const newPlots: { cityId: string; x: number; y: number }[] = [];   // 本据点这次新放的地皮（提交时才进全局登记）
        // 🔴 2026-10-31「每田一只，随机，不要重复」：本据点本年已用过的农田畜种，各套农田之间不重样
        const usedFarmLivestock = new Set<string>();
        for (let i = 0; i < totalSlots; i++) {
            const h2 = strHash01(yk, i * 17 + 2);
            const h3 = strHash01(yk, i * 17 + 3);
            const h4 = strHash01(yk, i * 17 + 4);

            const baseAngle = (i / totalSlots) * Math.PI * 2 + (h3 - 0.5) * 0.7;

            // 本组的生产方式：按文化权重抽；抽到渔业但周围找不到渔场（找法是绕城一整圈），本城以后各组都不再抽渔业，本组重抽。
            let slotCat: LivelihoodCategory = pickLivelihood(candidates, strHash01(yk, 7000 + i * 13), noFishing) ?? 'farming_dry';
            let seaSpot: { homePos: Pt; gatePos: Pt } | null = null;
            if (slotCat === 'maritime_fishing') {
                seaSpot = this.findSeaFishingSpot(cLat, cLng, baseAngle, h4, FISHING_RADII_DEG);
                if (!seaSpot) {
                    noFishing.add('maritime_fishing');
                    slotCat = pickLivelihood(candidates, strHash01(yk, 7001 + i * 13), noFishing) ?? 'farming_dry';
                }
            }
            const isColdWinter = Math.abs(cLat) >= LIVELIHOOD_SPECS[slotCat].winterRestAboveLat;

            if (seaSpot) {
                    const facing = Math.floor(strHash01(yk, i * 17 + 5) * 8) % 8;
                    const phase = Math.floor(strHash01(yk, i * 17 + 6) * 1000);
                    const damageVariant = Math.floor(strHash01(yk, i * 17 + 7) * 100);
                    const fishResource = fishPool[Math.floor(h2 * fishPool.length) % fishPool.length];
                    const winterActive = !isColdWinter || i === 0;
                    // 🔴 2026-11-01 主人令「无论随机出几个渔业，最多出一个渔港」：渔业组合不带船坞，码头每城只有 getOrCreateCityPortDock 那一座。
                    list.push({
                        id: `${yk}_life_${i}`,
                        cityId: city.id,
                        cityPos: { lat: cLat, lng: cLng },
                        anchorPos: seaSpot.homePos,
                        isAnimal: false,
                        isSeaFishing: true,
                        livelihood: 'maritime_fishing',
                        fishResource,
                        lib: 'SUCAI',
                        dir: 'SHP_FISHING_SHIP',
                        homePos: seaSpot.homePos,
                        gatePos: seaSpot.gatePos,
                        lastDrawPos: { lat: seaSpot.homePos.lat, lng: seaSpot.homePos.lng },
                        facing,
                        phase,
                        slotIdx: i,
                        winterActive,
                        viewAlpha: 1,
                        peaceAlpha: 1,
                        actionAlpha: 1,
                        damageBlend: 0,
                        combatStartSec: 0,
                        damagePreset: 'sea_shipwreck',
                        damageVariant,
                        displayedAction: 'work',
                        desiredAction: 'work',
                    });
                    // 🔴 2026-10-30 主人令「渔业可以和农业一样，随机显示 1-4 个，有船，有鱼」：
                    //    一处渔场按哈希出 1~4 条渔船，主船之外的几条围在渔场四周（与农田四块同一套方位），
                    //    各带一群鱼、原地撒网不回港；落点不是深海就少一条，绝不上岸。
                    const owner = list[list.length - 1];
                    const boatCount = 1 + Math.floor(strHash01(owner.id, 911) * 4);
                    const extraCells = [0, 1, 2]
                        .sort((a, b) => strHash01(owner.id, 920 + a) - strHash01(owner.id, 920 + b))
                        .slice(0, boatCount - 1);
                    for (const k of extraCells) {
                        const o = FISHING_BOAT_OFFSETS[k];
                        const pos = this.plotCellPos(owner.homePos, PLOT_LEADER_CELL, o[0], o[1]);
                        if (!this.isDeepEnoughSea(pos)) continue;
                        list.push({
                            ...owner,
                            id: `${owner.id}_boat_${k}`,
                            fieldHand: true,
                            fishResource: fishPool[Math.floor(strHash01(owner.id, k * 23 + 931) * fishPool.length) % fishPool.length],
                            homePos: pos,
                            gatePos: { ...pos },
                            lastDrawPos: { ...pos },
                            facing: Math.floor(strHash01(owner.id, k * 23 + 932) * 8) % 8,
                            phase: Math.floor(strHash01(owner.id, k * 23 + 933) * 1000),
                            damageVariant: Math.floor(strHash01(owner.id, k * 23 + 934) * 100),
                        });
                    }
                    continue;
            }

            const landCat: LivelihoodCategory = slotCat === 'maritime_fishing' ? 'farming_dry' : slotCat;
            const villagerPool = LIVELIHOOD_SPECS[landCat].villagers;
            // 林场组：本城第一组林场定下树丛种类，后面的林场组共用这片树丛
            let slotForest: CityForestProp[] = [];
            if (landCat === 'forest_hunting' || landCat === 'forest_logging') {
                if (!forestKind) {
                    forestKind = landCat;
                    forestNodes = this.getOrCreateCityForest(city, forestKind);
                }
                slotForest = forestNodes;
            }

            // 农夫的男女差异不改变生产类型。
            const dir = villagerPool[Math.floor(h2 * villagerPool.length) % villagerPool.length];
            const isFarmer = dir === 'VIL_MALE_FARMER' || dir === 'VIL_FEMALE_FARMER';
            const isPastoral = dir === 'VIL_MALE_SHEPHERD';
            const isHunter = dir === 'VIL_MALE_HUNTER';
            const plotKind: SeasonalPlotKind | undefined = isFarmer ? (landCat === 'farming_rice' ? 'rice_farm' : 'dry_farm') : isPastoral ? 'pasture' : undefined;

            let homePos: Pt | null = null;
            let plotCells: number[] | undefined;
            // 🔴 2026-10-31 主人令「所有生产方式显示为 1-4 随机」：农田 / 水田 / 草场的块数、
            //    伐木 / 采集 / 采矿的人数、猎场的猎物数，统一按「据点＋年份＋组合」哈希出 1~4（渔船早已如此）。
            const unitCount = 1 + Math.floor(strHash01(yk, i * 17 + 9) * 4);
            // 有地皮的组合：在所有候选点里取能铺块数最多的；够本组要的块数即可提前停。
            const maxCells = unitCount;
            const tryPlot = (cand: Pt): boolean => {
                // 平地少的地方（沙漠绿洲、山谷）各组会抢同一块：与已放好的地皮重叠的候选一律作废，继续往外找
                if (this.plotOverlaps(cand, newPlots)) return false;
                const cells = this.plotCellsAt(cand);
                if (cells.length > (plotCells?.length ?? 0)) {
                    homePos = cand;
                    plotCells = cells;
                }
                return cells.length >= maxCells;
            };
            // 林间工种围绕树林；农田、猎场与牧场都放到外围，避免压住据点。
            if (!isFarmer && slotForest.length > 0) {
                const fn = slotForest[(i * 2) % slotForest.length];
                const cand = {
                    lat: fn.pos.lat + (h3 - 0.5) * 0.0055,
                    lng: fn.pos.lng + (h4 - 0.5) * 0.0065,
                };
                if (isPastoral) {
                    tryPlot(cand);
                } else if (isHunter ? this.isFarmFullyOnLand(cand) : !this.isSea(cand)) {
                    homePos = cand;
                }
            }

            if (!homePos || (plotKind && (plotCells?.length ?? 0) < maxCells)) {
                const distDeg = isPastoral || isHunter ? 0.095 + h4 * 0.025 : isFarmer ? 0.075 + h4 * 0.025 : 0.035 + h4 * 0.0275;
                // 有地皮的组合要找平地：由近到远八方向逐圈找，最远到据点周围约 40 km。
                const rings = plotKind ? [distDeg * 0.75, distDeg, distDeg * 1.3, ...PLOT_SEARCH_RINGS_DEG] : [distDeg];
                for (let attempt = 0; attempt < 8 * rings.length; attempt++) {
                    const ang = baseAngle + attempt * (Math.PI / 4);
                    const d = rings[Math.floor(attempt / 8)];
                    const cand = {
                        lat: cLat + Math.sin(ang) * d * 0.85,
                        lng: cLng + Math.cos(ang) * d,
                    };
                    if (plotKind) {
                        if (tryPlot(cand)) break;
                    } else if (isHunter ? this.isFarmFullyOnLand(cand) : !this.isSea(cand)) {
                        homePos = cand;
                        break;
                    }
                }
            }
            if (!homePos) continue;
            if (plotKind) newPlots.push({ cityId: city.id, ...this.plotPx(homePos) });
            // 平原能铺满四块时也只留本组抽到的块数：南块（主人）必留，其余按哈希挑。
            // 🔴 2026-11-10 主人令「如果是两块田地，要挨着，不要对角」：挑块时只许挑与已铺地块共边相邻的，
            //    两块田必须是南＋西或南＋东这样挨着的一对；南北、东西只对顶点，不许出现两块对角田。
            if (plotCells && plotCells.length > unitCount) {
                const keepCells = new Set<number>([PLOT_LEADER_CELL]);
                const others = plotCells
                    .filter((k) => k !== PLOT_LEADER_CELL)
                    .sort((a, b) => strHash01(yk, i * 17 + 10 + a) - strHash01(yk, i * 17 + 10 + b));
                for (const k of others) {
                    if (keepCells.size >= unitCount) break;
                    if (!PLOT_CELL_ADJACENT[k].some((n) => keepCells.has(n))) continue;
                    keepCells.add(k);
                }
                plotCells = plotCells.filter((k) => keepCells.has(k));
            }

            // 猎人只在猎场旁短距离搬运，交接点保持在已验收的陆上范围内，不跨海回城。
            const gatePos = isHunter ? {
                lat: homePos.lat + (cLat - homePos.lat) * 0.15,
                lng: homePos.lng + (cLng - homePos.lng) * 0.15,
            } : {
                lat: cLat + (homePos.lat - cLat) * 0.38,
                lng: cLng + (homePos.lng - cLng) * 0.38,
            };

            const facing = Math.floor(strHash01(yk, i * 17 + 5) * 8) % 8;
            const phase = Math.floor(strHash01(yk, i * 17 + 6) * 1000);
            const damageVariant = Math.floor(strHash01(yk, i * 17 + 7) * 100);
            const winterActive = !isColdWinter || dir === 'VIL_MALE_LUMBERJACK' || dir === 'VIL_MALE_HUNTER' || i === 0;

            let groundResource: string | undefined;
            let groundResourceLib: 'SUCAI_RESOURCE' | 'SUCAI_NATURE' | undefined;
            if (dir === 'VIL_MALE_FORAGER') {
                groundResource = ['TUPI', 'MAYANS', 'AFRICA', 'MUISCA'].includes(style) ? 'FORAGE_PAPAYA' : 'FORAGE_BUSH';
                groundResourceLib = 'SUCAI_RESOURCE';
            } else if (dir === 'VIL_MALE_LUMBERJACK') {
                groundResource = 'FELLED_GENERIC';
                groundResourceLib = 'SUCAI_NATURE';
            } else if (dir === 'VIL_MALE_MINER') {
                groundResource = h3 < 0.5 ? 'GOLD_MINE' : 'STONE_MINE';
                groundResourceLib = 'SUCAI_RESOURCE';
            }

            // 建筑与组合绑定，使用据点与槽位的固定哈希：重排地图不会随机闪换。
            let buildingResource: string | undefined;
            const buildingRoll = strHash01(yk, i * 17 + 301);
            const buildingVariant = Math.floor(strHash01(yk, i * 17 + 302) * 4);
            if (buildingRoll < (isFarmer ? 0.55 : 0.38)) {
                if (isFarmer) {
                    const bAge = buildingVariant % 2 === 0 ? 2 : 3;
                    if (buildingVariant < 2) {
                        buildingResource = deStyle && deStyle !== 'YURT'
                            ? `${deStyle}_MILL_AGE${bAge}`
                            : 'DARK_MILL_AGE1';
                    } else {
                        buildingResource = deStyle && deStyle !== 'YURT'
                            ? `${deStyle}_HOUSE_AGE${bAge}`
                            : 'DARK_HOUSE_AGE1';
                    }
                } else if (dir === 'VIL_MALE_SHEPHERD') {
                    // 游牧文化住毡帐营地；定居文化放牧是定居畜牧：牧场棚或本文化农舍，不画毡帐
                    buildingResource = NOMADIC_HERDER_CULTURES.has(style)
                        ? ['DARK_PASTURE', 'YURT_A', 'YURT_B', 'YURT_C'][buildingVariant]
                        : buildingVariant < 2 || !deStyle || deStyle === 'YURT'
                            ? 'DARK_PASTURE'
                            : `${deStyle}_HOUSE_AGE2`;
                } else if (dir === 'VIL_MALE_LUMBERJACK') {
                    buildingResource = buildingVariant % 2 === 0 ? 'GREEK_LUMBER_CAMP_AGE2' : 'THRACIAN_LUMBER_CAMP_AGE2';
                } else if (dir === 'VIL_MALE_HUNTER' || dir === 'VIL_MALE_FORAGER') {
                    buildingResource = ['HUT_A', 'HUT_B', 'HUT_C'][buildingVariant % 3];
                } else if (dir === 'VIL_MALE_MINER') {
                    buildingResource = buildingVariant % 2 === 0 ? 'GREEK_MINING_CAMP_AGE2' : 'THRACIAN_MINING_CAMP_AGE2';
                }
            }
            const buildingMirror = strHash01(yk, i * 17 + 303) < 0.5;

            list.push({
                id: `${yk}_life_${i}`,
                cityId: city.id,
                cityPos: { lat: cLat, lng: cLng },
                anchorPos: homePos,
                isAnimal: false,
                isSeaFishing: false,
                livelihood: landCat,
                fishResource: '',
                groundResource,
                groundResourceLib,
                hasFarm: isFarmer,
                seasonalPlot: plotKind,
                plotCells,
                buildingResource,
                buildingMirror,
                lib: 'SUCAI',
                dir,
                homePos,
                gatePos,
                lastDrawPos: { lat: homePos.lat, lng: homePos.lng },
                facing,
                phase,
                slotIdx: i,
                winterActive,
                viewAlpha: 1,
                peaceAlpha: 1,
                actionAlpha: 1,
                damageBlend: 0,
                combatStartSec: 0,
                damagePreset: villagerPresets[i % villagerPresets.length],
                damageVariant,
                displayedAction: 'work',
                desiredAction: 'work',
            });

            // 农田一块一个农夫：南块是组合主人（地皮、建筑都记在他身上），其余几块各补一个只种地的农夫。
            // 🔴 2026-10-28 主人令「现在种田的四块田都是一个在耕作，太单一了，可以把其中一个随机养猪」：
            //    四块里随机挑一块改养猪——该块不派农夫、放一头猪，四块地皮一律照旧是农田，不改铺牧场。
            //    块号按「据点＋年份＋组合」取哈希，年度重排也不会前后闪换。
            // 🔴 2026-10-31 主人令「农田只有猪，没有牛，我设计了牛，请修复」：农田的牲畜块原来写死一头猪，
            //    耕牛从来不出现。现固定为「一块耕牛 + 一块猪」（不养猪的文化只放耕牛）：耕牛取该文化农田
            //    真正的役畜——稻作＝水牛（BUFFALO），旱作＝黄牛（COW_BROWN），美洲原住民 1492 年前无牛无猪，
            //    安第斯/南美南部用羊驼（LLAMA），中美洲与亚马孙用火鸡（TURKEY）。猪块仍按史跳过禁猪文化。
            if (isFarmer && plotCells) {
                const owner = list[list.length - 1];
                const handCells = plotCells.filter((k) => k !== PLOT_LEADER_CELL);
                // 块序按哈希打乱：耕牛取第一块、猪取第二块，牛先占位，永远不会被猪挤掉。
                const orderedCells = [...handCells].sort(
                    (a, b) => strHash01(owner.id, 900 + a) - strHash01(owner.id, 900 + b)
                );
                // 🔴 2026-10-31 主人令「每田一只，随机，不要重复，人可以重复」：
                //   一套农田只养**一只**牲畜（占一块地皮；地皮不够就站到农夫身旁）；
                //   同一据点同一年的各套农田之间牲畜**不重样**：第一套先给耕牛，后面从该文化畜种池随机补；
                //   池子用光才允许重复。农夫不受限，想站几块站几块。
                const livestockPool = farmLivestockPool(style, landCat);
                const oxSpecies = farmOxSpecies(style, landCat);
                const unusedLivestock = livestockPool.filter((sp) => !usedFarmLivestock.has(sp));
                let livestockSpecies: string | undefined;
                if (!usedFarmLivestock.has(oxSpecies)) {
                    livestockSpecies = oxSpecies;                        // 第一套：保底有耕牛
                } else if (unusedLivestock.length) {
                    livestockSpecies = unusedLivestock[Math.floor(strHash01(owner.id, 907) * unusedLivestock.length) % unusedLivestock.length];
                } else {
                    // 该文化的畜种池用完了：这套田只种地、不再放牲畜 —— 宁可少一只，也不重复（人多几个无妨）
                    livestockSpecies = undefined;
                }
                if (livestockSpecies) usedFarmLivestock.add(livestockSpecies);
                const livestockCell = livestockSpecies ? orderedCells[0] : undefined;
                owner.pigCell = livestockSpecies === 'PIG' ? livestockCell : undefined;
                // 牲畜只在自家这块田里小范围来回（与草场牲畜同一套走动），不跑出地皮、不踩到人。
                const pushFarmLivestock = (cell: number, species: string, idTag: string, bx = 0, by = 0): void => {
                    const ang = strHash01(owner.id, cell * 23 + 231) * Math.PI * 2;
                    const wx = bx + Math.cos(ang) * PASTURE_WANDER_PX;
                    const wy = by + Math.sin(ang) * PASTURE_WANDER_PX * 0.6;
                    list.push({
                        ...owner,
                        id: `${owner.id}_${idTag}_${cell}`,
                        isAnimal: true,
                        lib: 'SUCAI_ANIMAL',
                        dir: species,
                        fieldHand: undefined,
                        hasFarm: false,
                        seasonalPlot: undefined,
                        plotCells: undefined,
                        pigCell: undefined,
                        groundResource: undefined,
                        groundResourceLib: undefined,
                        buildingResource: undefined,
                        homePos: this.plotCellPos(owner.homePos, cell, wx, wy),
                        gatePos: this.plotCellPos(owner.homePos, cell, -wx, -wy),
                        lastDrawPos: this.plotCellPos(owner.homePos, cell, wx, wy),
                        facing: Math.floor(strHash01(owner.id, cell * 23 + 232) * 8) % 8,
                        phase: Math.floor(strHash01(owner.id, cell * 23 + 233) * 1000),
                        damagePreset: 'animal_loss',
                        damageVariant: Math.floor(strHash01(owner.id, cell * 23 + 234) * 100),
                        displayedAction: 'walk',
                        desiredAction: 'walk',
                    });
                };
                // 🔴 2026-10-31「每田一只」：只能铺一块田时没有空余地块，牲畜站到农夫身旁，绝不缺席。
                // 🔴 地块下标 0 是 falsy，必须显式判 undefined，否则「第 0 块」会被误判成"没有空块"再多塞一只
                if (livestockSpecies && livestockCell === undefined) {
                    pushFarmLivestock(PLOT_LEADER_CELL, livestockSpecies, 'livestockAside', 26, -6);
                }
                for (const k of plotCells) {
                    if (k === PLOT_LEADER_CELL) continue;
                    if (livestockSpecies && k === livestockCell) {
                        pushFarmLivestock(k, livestockSpecies, 'livestock');
                        continue;
                    }
                    const pos = this.plotCellPos(owner.homePos, k, 0, 0);
                    list.push({
                        ...owner,
                        id: `${owner.id}_field_${k}`,
                        fieldHand: true,
                        groundResource: undefined,
                        groundResourceLib: undefined,
                        hasFarm: false,
                        seasonalPlot: undefined,
                        plotCells: undefined,
                        pigCell: undefined,
                        buildingResource: undefined,
                        homePos: pos,
                        gatePos: { ...pos },
                        lastDrawPos: { ...pos },
                        facing: (facing + k * 3) % 8,
                        phase: phase + k * 137,
                    });
                }
            }

            // 伐木 / 采集 / 采矿：主人之外再补 0~3 个同工种帮工，围在主人四周（与农田块同一套方位），
            // 各守一份自己的木材 / 果子 / 矿石原地劳作；建筑只归主人。落点是海就少一个。
            if (groundResource) {
                const owner = list[list.length - 1];
                const extraCells = PLOT_CELL_OFFSETS
                    .map((_, k) => k)
                    .filter((k) => k !== PLOT_LEADER_CELL)
                    .sort((a, b) => strHash01(owner.id, 940 + a) - strHash01(owner.id, 940 + b))
                    .slice(0, unitCount - 1);
                for (const k of extraCells) {
                    const pos = this.plotCellPos(owner.homePos, k, 0, 0);
                    if (this.isSea(pos)) continue;
                    list.push({
                        ...owner,
                        id: `${owner.id}_hand_${k}`,
                        fieldHand: true,
                        buildingResource: undefined,
                        homePos: pos,
                        gatePos: { ...pos },
                        lastDrawPos: { ...pos },
                        facing: Math.floor(strHash01(owner.id, k * 23 + 941) * 8) % 8,
                        phase: Math.floor(strHash01(owner.id, k * 23 + 942) * 1000),
                        damageVariant: Math.floor(strHash01(owner.id, k * 23 + 943) * 100),
                    });
                }
            }

            // 🔴 2026-10-31「所有元素都要显示，套用，多样化」：采集／伐木／矿冶这些没有地皮的组合，
            //   农舍旁也放一只散养家畜（鸡／山羊／驴／绵羊），让素材库里的鸡、鹅、驴、山羊都能在战略地图出现。
            if (!plotKind) {
                const owner = list[list.length - 1];
                const pen = pickPenSpecies(owner.id, style, landCat, SETTLEMENT_PEN_BY_CATEGORY, 913);
                if (pen) {
                    const ang = strHash01(owner.id, 913) * Math.PI * 2;
                    const wx = Math.cos(ang) * 22;
                    const wy = Math.sin(ang) * 12;
                    const a = this.plotCellPos(owner.homePos, PLOT_LEADER_CELL, wx, wy);
                    const b = this.plotCellPos(owner.homePos, PLOT_LEADER_CELL, -wx, -wy);
                    if (!this.isSea(a) && !this.isSea(b)) {
                        list.push({
                            ...owner,
                            id: `${owner.id}_pen`,
                            isAnimal: true,
                            lib: 'SUCAI_ANIMAL',
                            dir: pen,
                            fieldHand: undefined,
                            hasFarm: false,
                            seasonalPlot: undefined,
                            plotCells: undefined,
                            pigCell: undefined,
                            groundResource: undefined,
                            groundResourceLib: undefined,
                            buildingResource: undefined,
                            homePos: a,
                            gatePos: b,
                            lastDrawPos: { ...a },
                            facing: Math.floor(strHash01(owner.id, 914) * 8) % 8,
                            phase: Math.floor(strHash01(owner.id, 915) * 1000),
                            damagePreset: 'animal_loss',
                            damageVariant: Math.floor(strHash01(owner.id, 916) * 100),
                            displayedAction: 'walk',
                            desiredAction: 'walk',
                        });
                    }
                }
            }
        }

        // 当前要画的树丛：只有抽到狩猎 / 伐木的组合才有
        this.forestByCity.set(city.id, forestNodes);
        if (forestKind) {
            this.forestKindByCity.set(city.id, forestKind);
        } else {
            this.forestKindByCity.delete(city.id);
        }

        // 民生组合：1 个牧羊人固定带 4 只牲畜（四块草场一块一只）；1 个猎人固定带 1 只本地猎物。
        // 动物只在组合中央的两侧小范围真实往返，不与主人分散到据点不同位置。
        // 火鸡、原驼只产于美洲：旧大陆猎场只从鹿、野猪里抽。
        const isAmericas = ['MUISCA', 'MAYANS', 'TUPI', 'MAPUCHE', 'INCA', 'AMERICA'].includes(style);
        const preyPool = preyAnimalPool.filter((dir) => (isAmericas ? ['DEER', 'BOAR', 'TURKEY', 'GUANACO'] : ['DEER', 'BOAR']).includes(dir));
        const groupLeaders = list.filter((actor) => (actor.dir === 'VIL_MALE_SHEPHERD' || actor.dir === 'VIL_MALE_HUNTER') && !actor.isWhaleHarvester);
        for (const leader of groupLeaders) {
            const isShepherd = leader.dir === 'VIL_MALE_SHEPHERD';
            // 牧羊组合草场实际铺了几块就放几只，一块一只；牧羊人所在的南块也放一只陪着他。
            // 猎场按哈希出 1~4 只同种猎物：0 号是猎人正在猎的那只（走倒地／腐烂流程），其余是同群活兽。
            const preyCount = 1 + Math.floor(strHash01(yk, leader.slotIdx * 17 + 9) * 4);
            const cellList = isShepherd
                ? (leader.plotCells ?? [PLOT_LEADER_CELL])
                : Array.from({ length: preyCount }, (_, k) => k);
            const pastoralPool = pastoralPoolFor(style, leader.livelihood ?? 'nomadic_steppe', cLng);
            const pastoralOffset = Math.floor(strHash01(leader.id, 206) * pastoralPool.length) % pastoralPool.length;
            for (const j of cellList) {
                let homePos: Pt | null = null;
                let gatePos: Pt | null = null;
                const baseAngle = strHash01(leader.id, j * 23 + 201) * Math.PI * 2;
                const distDeg = 0.0055 + strHash01(leader.id, j * 23 + 202) * 0.0025;
                // 牧羊组合：每只牲畜各占一块草场，只在本块中心两侧小范围往返，不再穿过同一个中心叠在一起。
                // 牧羊人那块：牲畜站在他身旁偏东北，走动幅度减半，不踩到人。
                const withShepherd = j === PLOT_LEADER_CELL;
                const cx = withShepherd ? 16 : 0;
                const cy = withShepherd ? -6 : 0;
                const wander = withShepherd ? PASTURE_WANDER_PX * 0.5 : PASTURE_WANDER_PX;
                const center = isShepherd ? this.plotCellPos(leader.homePos, j, cx, cy) : leader.homePos;
                for (let attempt = 0; attempt < 8; attempt++) {
                    const ang = baseAngle + attempt * (Math.PI / 4);
                    let a: Pt;
                    let b: Pt;
                    if (isShepherd) {
                        const wx = Math.cos(ang) * wander;
                        const wy = Math.sin(ang) * wander * 0.6;
                        a = this.plotCellPos(leader.homePos, j, cx + wx, cy + wy);
                        b = this.plotCellPos(leader.homePos, j, cx - wx, cy - wy);
                    } else {
                        const dLat = Math.sin(ang) * distDeg;
                        const dLng = Math.cos(ang) * distDeg;
                        a = { lat: leader.homePos.lat + dLat, lng: leader.homePos.lng + dLng };
                        b = { lat: leader.homePos.lat - dLat, lng: leader.homePos.lng - dLng };
                    }
                    const mid = { lat: center.lat, lng: center.lng };
                    if (!this.isSea(a) && !this.isSea(mid) && !this.isSea(b)) {
                        homePos = a;
                        gatePos = b;
                        break;
                    }
                }
                if (!homePos || !gatePos) continue;

                // 一个牧场（四块）只养一种：按牧羊人哈希从文化畜种池里挑一种，四只都是它；不同牧场才会不同。
                const animalDir = isShepherd
                    ? pastoralPool[pastoralOffset]   // 四块合为一个牧场：一个牧场只养一种牲畜
                    // 🔴 2026-10-31 主人令「打猎的猎物要随机」：每只猎物各自从本地猎物池里按哈希抽种类。
                    : preyPool[Math.floor(strHash01(leader.id, 206 + j * 7) * preyPool.length) % preyPool.length] ?? 'DEER';
                const id = `${leader.id}_${isShepherd ? 'sheep' : j === 0 ? 'prey' : 'herd'}_${j}`;
                list.push({
                    id,
                    cityId: leader.cityId,
                    cityPos: { ...leader.cityPos },
                    anchorPos: leader.homePos,
                    isAnimal: true,
                    isSeaFishing: false,
                    fishResource: '',
                    lib: 'SUCAI_ANIMAL',
                    dir: animalDir,
                    homePos,
                    gatePos,
                    lastDrawPos: { ...homePos },
                    facing: Math.floor(strHash01(id, 203) * 8) % 8,
                    phase: Math.floor(strHash01(id, 204) * 1000),
                    slotIdx: leader.slotIdx,
                    winterActive: leader.winterActive,
                    viewAlpha: 1,
                    peaceAlpha: 1,
                    actionAlpha: 1,
                    damageBlend: 0,
                    combatStartSec: 0,
                    damagePreset: 'animal_loss',
                    damageVariant: Math.floor(strHash01(id, 205) * 100),
                    displayedAction: 'walk',
                    desiredAction: 'walk',
                });
            }
            // 🔴 2026-10-31「所有元素都要显示」：猎人身边配一条猎犬（DE WAR_DOG 素材），
            //   跟着猎人在猎场旁小范围活动；不参与猎捕循环、不替换猎物。
            if (!isShepherd) {
                const dogAngle = strHash01(leader.id, 241) * Math.PI * 2;
                const dLat = Math.sin(dogAngle) * 0.004, dLng = Math.cos(dogAngle) * 0.004;
                const a = { lat: leader.homePos.lat + dLat, lng: leader.homePos.lng + dLng };
                const b = { lat: leader.homePos.lat - dLat, lng: leader.homePos.lng - dLng };
                if (!this.isSea(a) && !this.isSea(b)) {
                    list.push({
                        ...leader,
                        id: `${leader.id}_dog`,
                        isAnimal: true,
                        lib: 'SUCAI_ANIMAL',
                        dir: 'WAR_DOG',
                        fieldHand: undefined,
                        hasFarm: false,
                        seasonalPlot: undefined,
                        plotCells: undefined,
                        pigCell: undefined,
                        groundResource: undefined,
                        groundResourceLib: undefined,
                        buildingResource: undefined,
                        homePos: a,
                        gatePos: b,
                        lastDrawPos: { ...a },
                        facing: Math.floor(strHash01(leader.id, 242) * 8) % 8,
                        phase: Math.floor(strHash01(leader.id, 243) * 1000),
                        damagePreset: 'animal_loss',
                        damageVariant: Math.floor(strHash01(leader.id, 244) * 100),
                        displayedAction: 'walk',
                        desiredAction: 'walk',
                    });
                }
            }
        }

        // 有地皮因高程未到被拒：整城这次不定案、不入缓存，下一帧瓦片到了重排，免得地皮永久缺失。
        // 重排期间沿用上一版布局，不让现有地块突然消失。必须在下面接管 activeActors 之前返回。
        if (this.plotElevPending) return this.prevActorsByCity.get(city.id) ?? [];

        // 重排落点时沿用同一角色已有的战火状态，避免战损画面闪烁；
        // 落点变了的（陆海数据到齐后重新选址）不许瞬移：旧的原地渐隐，新的在新位置从全透明渐显。
        for (const actor of list) {
            const prev = this.activeActors.get(actor.id);
            if (!prev) continue;
            const a = this.plotPx(prev.homePos);
            const b = this.plotPx(actor.homePos);
            const moved = Math.hypot(a.x - b.x, a.y - b.y) > 2;
            actor.peaceAlpha = prev.peaceAlpha;
            actor.actionAlpha = prev.actionAlpha;
            actor.damageBlend = prev.damageBlend;
            actor.combatStartSec = prev.combatStartSec;
            actor.displayedAction = prev.displayedAction;
            actor.previousAction = prev.previousAction;
            actor.desiredAction = prev.desiredAction;
            if (moved) {
                // 旧角色换个键留在原地渐隐（actor.id 不变，行为相位不乱），新角色从 0 渐显
                this.activeActors.delete(actor.id);
                prev.retiring = true;
                this.activeActors.set(`${actor.id}#old${++this.retireSeq}`, prev);
                actor.viewAlpha = 0;
            } else {
                actor.viewAlpha = prev.viewAlpha;
                if (prev.damageBlend > 0) actor.lastDrawPos = prev.lastDrawPos;
            }
            this.activeActors.set(actor.id, actor);
        }

        this.placedPlots = this.placedPlots.filter((p) => p.cityId !== city.id);
        this.placedPlots.push(...newPlots);
        this.actorsByCity.set(city.id, list);
        return list;
    }

    /** 计算某个角色在当前季节应当执行的动作名 */
    private resolveSeasonalAction(actor: CityLifeActor, season: number): string {
        if (actor.isSeaFishing) {
            // 渔船全年生产，秋季部分船只往返渔场与港湾，冬季也不停航闲置；同场的帮手船只撒网不回港。
            if (actor.fieldHand) return 'work';
            if (season === 2) return actor.slotIdx % 2 === 0 ? 'move' : 'work';
            return 'work';
        }
        if (actor.isAnimal) return this.usesIdleWalkCycle(actor) ? 'idle' : 'walk';
        if (actor.isWhaleHarvester) return actor.dir === 'VIL_MALE_HUNTER' ? 'gather' : 'work';
        // 所有陆地组合全年持续生产，换季只换劳作动作，不离开农田、资源或牧群。
        const isFarmer = actor.dir === 'VIL_MALE_FARMER' || actor.dir === 'VIL_FEMALE_FARMER';
        if (season === 0 && isFarmer) return actor.slotIdx % 2 === 0 ? 'seed' : 'work';
        return 'work';
    }

    /** 马与骆驼停驻吃草和间歇走动共用同一套行为，其他牲畜保持原样。 */
    /** 组合主人脚下（南块）为基准，求第 cell 块地皮中心再偏 (dx,dy) 像素处（PRODUCTION_ZOOM 级）的经纬度。 */
    private plotCellPos(shepherdHome: Pt, cell: number, dx: number, dy: number): Pt {
        const o = PLOT_CELL_OFFSETS[cell];
        const s = PLOT_CELL_OFFSETS[PLOT_LEADER_CELL];
        const p = this.plotPx(shepherdHome);
        const ll = this.plotLatLng(p.x + o[0] - s[0] + dx, p.y + o[1] - s[1] + dy);
        return { lat: ll.lat, lng: ll.lng };
    }

    private usesIdleWalkCycle(actor: CityLifeActor): boolean {
        return actor.dir === 'HORSE' || actor.dir === 'CAMEL' || actor.dir === 'DROMEDARY';
    }

    /**
     * 🔴 2026-10-31 主人令「家畜尽量不要动，野生尽量多动」：民生层牲畜的活动节奏。
     *   每 100 秒里只有 22 秒在挪动（其余 78 秒原地站着吃草／反刍），挪动幅度也只有正常行程的 35%，
     *   看上去就是偶尔踱两步；猎人猎物同样按这套节奏（猎物站着不动，猎人才好射）。
     */
    private getAnimalPace(actor: CityLifeActor, tSec: number): { moving: boolean; scale: number } {
        const cycleSec = 100;
        const moveSec = 22;
        const clock = Math.max(0, tSec) + (actor.phase % 100) * 0.7;
        const local = clock % cycleSec;
        return local < moveSec ? { moving: true, scale: 0.35 } : { moving: false, scale: 0 };
    }

    /** 每 12 秒停驻吃草 8 秒、真实走动 4 秒；cycle 只累计走动时间，停驻时不滑移。 */
    private getIdleWalkMotion(actor: CityLifeActor, tSec: number): { walking: boolean; cycle: number } {
        const cycleSec = 12;
        const idleSec = 8;
        const walkSec = cycleSec - idleSec;
        const clock = Math.max(0, tSec) + ((actor.phase % 100) / 100) * cycleSec;
        const round = Math.floor(clock / cycleSec);
        const local = clock - round * cycleSec;
        const walkedSec = round * walkSec + Math.min(walkSec, Math.max(0, local - idleSec));
        return {
            walking: local >= idleSec,
            cycle: (walkedSec * 0.12) % 2,
        };
    }

    private isHuntPrey(actor: CityLifeActor): boolean {
        return actor.isAnimal && actor.id.includes('_prey_');
    }

    /** DE 猎捕顺序：活动 → 倒地死亡 → 收集期间尸体腐烂（末段渐隐）→ 猎人搬走后下一只渐显接替。 */
    private getHuntVisual(actor: CityLifeActor, tSec: number): { stage: 'alive' | 'death' | 'decay'; elapsed: number; alpha: number } {
        const phase = (tSec + actor.phase % HUNT_CYCLE_SEC) % HUNT_CYCLE_SEC;
        if (phase >= HUNT_NEXT_PREY_SEC || phase < HUNT_DEATH_START_SEC) {
            const aliveElapsed = phase >= HUNT_NEXT_PREY_SEC
                ? phase - HUNT_NEXT_PREY_SEC
                : phase + HUNT_CYCLE_SEC - HUNT_NEXT_PREY_SEC;
            const alpha = aliveElapsed < HUNT_PREY_FADE_SEC ? smoothstep01(aliveElapsed / HUNT_PREY_FADE_SEC) : 1;
            return { stage: 'alive', elapsed: phase, alpha };
        }
        if (phase < HUNT_DECAY_START_SEC) return { stage: 'death', elapsed: phase - HUNT_DEATH_START_SEC, alpha: 1 };
        const decayRemaining = HUNT_NEXT_PREY_SEC - phase;
        const alpha = decayRemaining < HUNT_PREY_FADE_SEC ? smoothstep01(decayRemaining / HUNT_PREY_FADE_SEC) : 1;
        return { stage: 'decay', elapsed: phase - HUNT_DECAY_START_SEC, alpha };
    }

    /** 猎人与自己的猎物共用相位：射箭 → 等倒地 → taskA 收集 → 搬运 → 空手返回。 */
    private getHunterBehavior(actor: CityLifeActor, tSec: number): { action: string; cycle: number | null } {
        const preyPhase = Math.floor(strHash01(`${actor.id}_prey_0`, 204) * 1000);
        const phase = (tSec + preyPhase % HUNT_CYCLE_SEC) % HUNT_CYCLE_SEC;
        if (phase < HUNT_DEATH_START_SEC) return { action: 'work', cycle: null };
        if (phase < HUNT_DECAY_START_SEC) return { action: 'idle', cycle: null };
        if (phase < HUNT_CARRY_START_SEC) return { action: 'gather', cycle: null };
        if (phase < HUNT_RETURN_START_SEC) {
            return { action: 'carry', cycle: (phase - HUNT_CARRY_START_SEC) / (HUNT_RETURN_START_SEC - HUNT_CARRY_START_SEC) };
        }
        return { action: 'move', cycle: 1 + (phase - HUNT_RETURN_START_SEC) / (HUNT_CYCLE_SEC - HUNT_RETURN_START_SEC) };
    }

    /** 扫描当前正被围攻的据点集合（只认 siegeCityId；城边野战不算毁城，2026-11-09 主人定）。 */
    private scanEndangeredCities(nowMs: number, _visibleCities: CityDataV2[]): void {
        if (nowMs - this.lastCombatScanMs < 200) return;
        this.lastCombatScanMs = nowMs;
        this.endangeredCities.clear();

        const game = (window as any).game;
        if (!game) return;

        const armies: any[] = game.legionManager?.getArmies?.() ?? [];

        for (const a of armies) {
            if (!a || a.isDestroyed) continue;
            const inFight = a.getIsInCombat?.() === true
                || a.isAttacking
                || a.isBattling
                || a.inCombat
                || a.state === 'COMBAT'
                || a.state === 'SIEGE';
            // siegeTargetCityId 在战后仍会保留用于城图外推，只有真实交战时才能作为攻城依据。
            if (inFight && a.siegeTargetCityId) {
                this.endangeredCities.add(a.siegeTargetCityId);
            }
        }

        const activeBattles: any[] = game.combatSystem?.getActiveBattleFields?.() ?? [];
        for (const bf of activeBattles) {
            if (!bf || bf.isOver) continue;
            if (bf.siegeCityId) {
                this.endangeredCities.add(bf.siegeCityId);
            }
        }
    }

    /** 推进每城的战损进度（与缩放级别、有没有生产组合无关）。 */
    private updateCityDamage(dt: number, tSec: number): void {
        for (const id of this.endangeredCities) {
            if (!this.cityDamage.has(id)) {
                this.cityDamage.set(id, { blend: 0, peace: 1, peaceAtStart: 1, startSec: tSec, rising: true, recoverAtSec: 0 });
            }
        }
        for (const [id, d] of this.cityDamage) {
            const inWar = this.endangeredCities.has(id);
            if (inWar || d.rising) {
                if (!d.rising) {
                    d.rising = true;
                    d.startSec = tSec;
                    d.peaceAtStart = d.peace;
                }
                d.blend = Math.min(1, d.blend + dt / FADE_TO_DAMAGE_SEC);
                d.peace = d.peaceAtStart * (1 - d.blend);
                if (!inWar && d.blend >= 1) {
                    d.rising = false;
                    d.recoverAtSec = tSec + WAR_DAMAGE_LINGER_SEC;
                }
            } else if (d.blend > 0) {
                // 残骸与余火先留 15 秒再渐隐，这段时间生产一直不出现
                d.peace = 0;
                if (tSec >= d.recoverAtSec) d.blend = Math.max(0, d.blend - dt / FADE_RECOVER_PEACE_SEC);
            } else {
                // 残骸散尽后原地复耕：位置、种类、组数都不变
                d.peace = Math.min(1, d.peace + dt / PRODUCTION_FADE_IN_SEC);
                if (d.peace >= 1) this.cityDamage.delete(id);
            }
        }
    }

    private loadAsset(lib: 'SUCAI' | 'SUCAI_ANIMAL', dir: string, action: string): void {
        const key = `${lib}/${dir}:${action}`;
        if (this.assets.has(key)) return;
        const basePath = `/${lib}/${dir}`;
        const asset: SpriteSheetAsset = {
            key,
            basePath,
            action,
            frames: 1,
            dirs: {},
            sheets: [],
            ready: false,
            readyAtMs: 0,
            lastUsed: performance.now(),
        };
        this.assets.set(key, asset);

        fetch(`${basePath}/_meta.json`)
            .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`meta ${r.status}`))))
            .then((meta) => {
                const act = meta[action] ? action : meta['work'] ? 'work' : meta['move'] ? 'move' : meta['walk'] ? 'walk' : 'idle';
                const actBlock = meta[act];
                if (!actBlock) return;
                asset.frames = actBlock.frames ?? 1;
                asset.dirs = actBlock.dirs ?? {};
                const dirKeys = Object.keys(asset.dirs);
                const numDirs = dirKeys.length === 1 ? 1 : 8;
                asset.sheets = new Array(8).fill(null);
                let loaded = 0;
                for (let d = 0; d < numDirs; d++) {
                    const img = new Image();
                    img.onload = () => {
                        loaded++;
                        if (loaded === numDirs) {
                            if (numDirs === 1) {
                                for (let k = 1; k < 8; k++) asset.sheets[k] = img;
                            }
                            asset.ready = true;
                            asset.readyAtMs = performance.now();
                        }
                    };
                    img.onerror = () => {
                        loaded++;
                        if (loaded === numDirs) {
                            asset.ready = true;
                            asset.readyAtMs = performance.now();
                        }
                    };
                    img.src = `${basePath}/${act}_${d}.png`;
                    asset.sheets[d] = img;
                }
            })
            .catch(() => {});
    }

    private assetFor(lib: 'SUCAI' | 'SUCAI_ANIMAL', dir: string, action: string): SpriteSheetAsset | undefined {
        const key = `${lib}/${dir}:${action}`;
        let a = this.assets.get(key);
        if (!a) {
            this.loadAsset(lib, dir, action);
            return undefined;
        }
        a.lastUsed = performance.now();
        return a.ready ? a : undefined;
    }

    /** 加载单行精灵条资产（支持 SUCAI_BATTLEFIELD / SUCAI_NATURE / SUCAI_RESOURCE / SUCAI_BUILDING / SUCAI_FX） */
    private loadStripAsset(folder: StripFolder, name: string): void {
        const key = `${folder}/${name}`;
        if (this.stripAssets.has(key)) return;
        const basePath = `/${folder}/${name}`;
        const treeMeta = folder === 'SUCAI_NATURE' ? TREE_METAS[name] : undefined;
        const st: StripStaticAsset = {
            key,
            frames: 1,
            boxW: treeMeta?.boxW ?? 64,
            boxH: treeMeta?.boxH ?? 64,
            anchorX: treeMeta?.anchorX ?? 32,
            anchorY: treeMeta?.anchorY ?? 32,
            sheet: null,
            ready: false,
            readyAtMs: 0,
            lastUsed: performance.now(),
        };
        this.stripAssets.set(key, st);

        fetch(`${basePath}/_meta.json`)
            .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`strip meta ${r.status}`))))
            .then((meta) => {
                st.frames = Math.max(1, meta.frames ?? 1);
                st.boxW = treeMeta?.boxW ?? meta.box_w ?? 64;
                st.boxH = treeMeta?.boxH ?? meta.box_h ?? 64;
                st.anchorX = treeMeta?.anchorX ?? meta.anchor_x ?? Math.floor(st.boxW / 2);
                st.anchorY = treeMeta?.anchorY ?? meta.anchor_y ?? Math.floor(st.boxH / 2);
                const img = new Image();
                let triedFallback = false;
                img.onload = () => {
                    st.ready = true;
                    st.readyAtMs = performance.now();
                };
                img.onerror = () => {
                    // 部分 DE 小屋只保留单帧 preview.png，SUCAI_FX 备用 frames.png
                    if (folder === 'SUCAI_BUILDING' && !triedFallback) {
                        triedFallback = true;
                        img.src = `${basePath}/preview.png`;
                    } else if (folder === 'SUCAI_FX' && !triedFallback) {
                        triedFallback = true;
                        img.src = `${basePath}/frames.png`;
                    } else {
                        st.ready = false;
                    }
                };
                img.src = folder === 'SUCAI_FX' ? `${basePath}/fly_0.png` : `${basePath}/frames.png`;
                st.sheet = img;
            })
            .catch(() => {});
    }

    private stripAssetFor(folder: StripFolder, name: string): StripStaticAsset | undefined {
        const key = `${folder}/${name}`;
        let st = this.stripAssets.get(key);
        if (!st) {
            this.loadStripAsset(folder, name);
            return undefined;
        }
        st.lastUsed = performance.now();
        return st.ready ? st : undefined;
    }

    private assetFadeAlpha(readyAtMs: number, fadeSec = ASSET_READY_FADE_IN_SEC): number {
        if (readyAtMs <= 0) return 1;
        return smoothstep01((this.nowMs - readyAtMs) / (fadeSec * 1000));
    }

    private isActorPrimaryAssetReady(actor: CityLifeActor): boolean {
        const key = `${actor.lib}/${actor.dir}:${actor.displayedAction}`;
        return this.assets.get(key)?.ready === true;
    }

    /**
     * 沿海据点自动探测紧邻海岸线并生成对应文化的港口码头与船坞
     * 🔴 2026-11-10 主人令「不要在河上放港口，一律放海边」：
     *    严禁用内陆水体掩膜（isWaterSync）在江河/湖泊边放港口；只认连通外海的真实海域（isDeepEnoughSea），
     *    并从海面反向退到海陆交界岸线摆放，一律放在海边。
     */
    private getOrCreateCityPortDock(city: CityDataV2): CityPortDock | null {
        if (this.cityPortDockCache.has(city.id)) {
            return this.cityPortDockCache.get(city.id) ?? null;
        }
        if (city.buildingStyle === 'MONGOL') {
            this.cityPortDockCache.set(city.id, null);
            return null;
        }
        // 🔴 2026-11-14 主人定：码头严格跟历史港口 `city.isPort === true` 走（含城寨/险要真港，非港口海边城一律不放）。
        if (!city.isPort) {
            this.cityPortDockCache.set(city.id, null);
            return null;
        }
        if (this.hasPendingLandSeaAround(city.lat, city.lng)) {
            return null;
        }
        const h = (Math.floor(strHash01(city.id, 1301) * 0xFFFFFFFF) >>> 0);
        const cosLat = Math.max(0.25, Math.cos((city.lat * Math.PI) / 180));
        const radii = [0.06, 0.10, 0.15, 0.22];
        let bestPos: Pt | null = null;

        for (const r of radii) {
            for (let step = 0; step < 16; step++) {
                const dirIdx = (step + (h & 15)) & 15;
                const ang = (dirIdx / 16) * Math.PI * 2;
                const dLat = Math.sin(ang) * r;
                const dLng = (Math.cos(ang) * r) / cosLat;
                const seaCand = { lat: city.lat + dLat, lng: city.lng + dLng };
                if (this.isDeepEnoughSea(seaCand)) {
                    const coastPos = this.findSeasideCoastPos(city.lat, city.lng, seaCand);
                    if (coastPos && Math.hypot(coastPos.lat - city.lat, (coastPos.lng - city.lng) * cosLat) <= 0.12) {
                        bestPos = coastPos;
                        break;
                    }
                }
            }
            if (bestPos) break;
        }

        if (!bestPos) {
            this.cityPortDockCache.set(city.id, null);
            return null;
        }

        const rawDe = resolveCityDeBuildingStyle(city.id, city.type, city.region, city.lat, city.lng, city.buildingStyle) || 'ASIA';
        const deStyle = rawDe === 'YURT' ? 'ASIA' : rawDe;
        const asset = deStyle === 'GREEK'
            ? ((h & 1) === 0 ? 'GREEK_SHIPYARD_AGE2' : 'GREEK_DOCK_AGE2')
            : deStyle === 'THRACIAN'
                ? ((h & 1) === 0 ? 'THRACIAN_SHIPYARD_AGE2' : 'THRACIAN_DOCK_AGE2')
                : `${deStyle}_DOCK_AGE2`;

        const dock: CityPortDock = {
            pos: bestPos,
            asset,
            mirror: ((h >>> 4) & 1) === 1,
            variant: (h >>> 8) & 7,
        };
        this.cityPortDockCache.set(city.id, dock);
        return dock;
    }

    /** 预热战时所需的破坏残骸、沉船与尸体贴图 */
    private preloadWarDamageAssetsForActor(actor: CityLifeActor): void {
        if (actor.isSeaFishing) {
            this.loadAsset('SUCAI', 'SHP_FISHING_SHIP', 'sink');
            this.loadAsset('SUCAI', 'SHIP_SINK_SMALL', 'idle');
            return;
        }
        if (actor.isAnimal) {
            this.loadStripAsset('SUCAI_BATTLEFIELD', 'ANIMAL_SKELETON');
            this.loadStripAsset('SUCAI_BATTLEFIELD', 'FENCE_RUBBLE');
        } else {
            this.loadAsset('SUCAI', 'VIL_MALE_VILLAGER', 'death');
            this.loadStripAsset('SUCAI_BATTLEFIELD', 'FENCE_RUBBLE');
            this.loadStripAsset('SUCAI_BATTLEFIELD', 'CART_BROKEN');
            this.loadStripAsset('SUCAI_BATTLEFIELD', 'SKELETON_CIVILIAN');
            this.loadStripAsset('SUCAI_BATTLEFIELD', 'BARRICADE_RUBBLE_A');
        }
    }

    private evictAssets(): void {
        let bytes = this.debugAssetBytes();
        if (bytes <= CityLifeAmbientLayer.ASSET_BUDGET_BYTES) return;
        const inUse = new Set<string>();
        for (const a of this.activeActors.values()) {
            inUse.add(`${a.lib}/${a.dir}:${a.displayedAction}`);
            if (a.previousAction) inUse.add(`${a.lib}/${a.dir}:${a.previousAction}`);
            inUse.add(`${a.lib}/${a.dir}:${a.desiredAction}`);
            if (this.isHuntPrey(a)) {
                inUse.add(`${a.lib}/${a.dir}:death`);
                inUse.add(`${a.lib}/${a.dir}:decay`);
            }
            if (a.dir === 'VIL_MALE_HUNTER') {
                for (const action of ['work', 'idle', 'gather', 'carry', 'move']) {
                    inUse.add(`${a.lib}/${a.dir}:${action}`);
                }
            }
            if (a.damageBlend > 0) {
                inUse.add('SUCAI/VIL_MALE_VILLAGER:death');
                inUse.add('SUCAI/SHP_FISHING_SHIP:sink');
                inUse.add('SUCAI/SHIP_SINK_SMALL:idle');
            }
        }
        const cands = [...this.assets.entries()]
            .filter(([k]) => !inUse.has(k))
            .sort((x, y) => x[1].lastUsed - y[1].lastUsed);
        for (const [k, a] of cands) {
            if (bytes <= CityLifeAmbientLayer.ASSET_BUDGET_BYTES) break;
            for (const im of a.sheets) {
                if (im) bytes -= (im.naturalWidth || 0) * (im.naturalHeight || 0) * 4;
                releaseDrawable(im);
            }
            this.assets.delete(k);
        }
    }

    private update(dt: number): void {
        // 和平期各据点生产方式位置与组成常年固定（只做春耕→夏长→秋收→冬休的季节贴图过渡，不跨年重抽）；
        // 被围攻战毁后残骸保留 15 秒，消散后原地原样复耕，从不重新选址。

        const bounds = this.map.getBounds();
        const sw = bounds.getSouthWest();
        const ne = bounds.getNorthEast();
        const minLat = sw.lat - CULL_MARGIN_DEG;
        const maxLat = ne.lat + CULL_MARGIN_DEG;
        const minLng = sw.lng - CULL_MARGIN_DEG;
        const maxLng = ne.lng + CULL_MARGIN_DEG;

        // 🔴 [2026-10-31 战略地图素材规划] 视口据点列表只在镜头移动后重算，不再每帧线性扫全部 CITIES_V2
        const cullKey = `${minLat.toFixed(3)}|${maxLat.toFixed(3)}|${minLng.toFixed(3)}|${maxLng.toFixed(3)}|${CITIES_V2.length}`;
        if (cullKey !== this.visibleCitiesKey) {
            this.visibleCitiesKey = cullKey;
            this.visibleCitiesCache = [];
            for (const c of CITIES_V2) {
                if (c.lat >= minLat && c.lat <= maxLat && c.lng >= minLng && c.lng <= maxLng) {
                    this.visibleCitiesCache.push(c);
                }
            }
        }
        const visibleCities = this.visibleCitiesCache;

        const visibleCityIds = new Set(visibleCities.map((c) => c.id));
        for (const city of visibleCities) {
            const present = !cityLifePresenceFilter || cityLifePresenceFilter(city.id);
            const cur = this.cityPresenceAlpha.get(city.id) ?? 0;
            if (present) {
                this.cityPresenceAlpha.set(city.id, Math.min(1, cur + dt / PRODUCTION_FADE_IN_SEC));
            } else {
                const next = cur - dt / PRODUCTION_FADE_OUT_SEC;
                if (next <= 0) this.cityPresenceAlpha.delete(city.id);
                else this.cityPresenceAlpha.set(city.id, next);
            }
        }
        for (const cid of this.cityPresenceAlpha.keys()) {
            if (!visibleCityIds.has(cid)) this.cityPresenceAlpha.delete(cid);
        }
        this.scanEndangeredCities(this.nowMs, visibleCities);
        const season = this.getSeason();
        const nextSeason = this.getNextSeason(season);
        const seasonBlend = this.getSeasonBlend();
        const actionSeason = seasonBlend > 0 ? nextSeason : season;
        const inViewActorIds = new Set<string>();
        const tSec = this.nowMs / 1000;
        this.updateCityDamage(dt, tSec);
        const production = this.productionInZoom();
        this.productionAlpha = Math.max(0, Math.min(1, this.productionAlpha + (production ? dt : -dt) / LAYER_FADE_SEC));
        this.updateDynamicCoastalWhales(tSec);
        if (this.activeCoastalWhales.length > 0) {
            this.loadStripAsset('SUCAI_BATTLEFIELD', 'BEACHED_WHALE');
            this.loadStripAsset('SUCAI_BATTLEFIELD', 'ANIMAL_SKELETON');
        }
        if (production && this.activeCoastalWhales.length > 0) {
            this.loadAsset('SUCAI', 'VIL_MALE_HUNTER', 'gather');
            this.loadAsset('SUCAI', 'VIL_MALE_FORAGER', 'work');
            this.loadAsset('SUCAI', 'SHP_FISHING_SHIP', 'work');
        }

        for (const city of visibleCities) {
            // zoom 9、10 不选址、不载素材、不登记惊兽；已经在画的由下面「不在视野」那支渐隐
            const actors = production ? this.getOrCreateCityActors(city) : [];
            const forestProps = actors.length > 0 ? (this.forestByCity.get(city.id) ?? []) : [];
            const cityInWar = this.endangeredCities.has(city.id);
            const citySeason = city.lat < -5 ? (season + 2) % 4 : season;
            const cityNextSeason = (citySeason + nextSeason - season + 4) % 4;
            const cityActionSeason = seasonBlend > 0 ? cityNextSeason : citySeason;

            // 预热港口码头与据点动态 Flipbook 序列帧
            const painted = isPaintedCitiesEnabled(), portDock = painted ? null : this.getOrCreateCityPortDock(city);
            if (portDock || (painted && city.isPort)) {
                if (portDock) this.loadStripAsset('SUCAI_BUILDING', portDock.asset);
                if (cityInWar) {
                    this.loadAsset('SUCAI', 'SHIP_SINK_SMALL', 'idle');
                    this.loadStripAsset('SUCAI_BATTLEFIELD', 'BARRICADE_RUBBLE_A');
                }
            }
            this.loadStripAsset('SUCAI_FX', 'FIRE/FIRE_SMALL');
            if (cityInWar) {
                this.loadStripAsset('SUCAI_FX', 'FIRE/FIRE_MEDIUM');
                this.loadStripAsset('SUCAI_FX', 'FIRE/FIRE_LARGE');
                this.loadStripAsset('SUCAI_FX', 'IMPACT_TREBUCHET_SMOKE');
            }

            // 同时预热当前季与下一季，保证季末五秒交叉渐变不会闪空。
            for (const fp of forestProps) {
                const trees = [fp.springTree, fp.summerTree, fp.autumnTree, fp.winterTree];
                this.loadStripAsset('SUCAI_NATURE', trees[citySeason]);
                this.loadStripAsset('SUCAI_NATURE', trees[cityNextSeason]);
                this.loadStripAsset(fp.bushLib, fp.bushName);
                if (cityInWar) {
                    this.loadStripAsset('SUCAI_NATURE', fp.isBamboo ? 'FELLED_LUSH_BAMBOO' : 'FELLED_GENERIC');
                    this.loadStripAsset('SUCAI_NATURE', fp.isBamboo ? 'STUMP_LUSH_BAMBOO' : 'STUMP_GENERIC');
                    this.loadStripAsset('SUCAI_NATURE', 'DEAD_TREE');
                }
            }

            for (const actor of actors) {
                inViewActorIds.add(actor.id);
                if (!this.activeActors.has(actor.id)) {
                    actor.viewAlpha = 0;   // 新出现的生产组合（地皮、农夫、牲畜、建筑、树林）从全透明渐显
                    this.activeActors.set(actor.id, actor);
                }
                const seasonalAction = this.resolveSeasonalAction(actor, cityActionSeason);
                actor.desiredAction = (actor.dir === 'VIL_MALE_HUNTER' && !actor.isWhaleHarvester)
                    ? this.getHunterBehavior(actor, tSec).action
                    : this.usesIdleWalkCycle(actor)
                        ? (this.getIdleWalkMotion(actor, tSec).walking ? 'walk' : 'idle')
                        : seasonalAction;
                this.loadAsset(actor.lib, actor.dir, actor.desiredAction);
                if (this.usesIdleWalkCycle(actor)) {
                    this.loadAsset(actor.lib, actor.dir, 'idle');
                    this.loadAsset(actor.lib, actor.dir, 'walk');
                }
                if (actor.dir === 'VIL_MALE_HUNTER') {
                    // 五段动作全部预载，避免收集或搬运切换时短暂闪空。
                    for (const action of ['work', 'idle', 'gather', 'carry', 'move']) {
                        this.loadAsset(actor.lib, actor.dir, action);
                    }
                }
                if (actor.previousAction) this.loadAsset(actor.lib, actor.dir, actor.previousAction);
                if (this.isHuntPrey(actor)) {
                    this.loadAsset(actor.lib, actor.dir, 'death');
                    this.loadAsset(actor.lib, actor.dir, 'decay');
                }
                if (actor.isSeaFishing && actor.fishResource) {
                    this.loadStripAsset('SUCAI_RESOURCE', actor.fishResource);
                }
                if (actor.groundResource && actor.groundResourceLib) {
                    this.loadStripAsset(actor.groundResourceLib, actor.groundResource);
                }
                if (actor.buildingResource) {
                    this.loadStripAsset('SUCAI_BUILDING', actor.buildingResource);
                }
                if (cityInWar || actor.damageBlend > 0) {
                    this.preloadWarDamageAssetsForActor(actor);
                }
            }
        }

        const fadeOutSec = production ? PRODUCTION_FADE_OUT_SEC : LAYER_FADE_SEC;
        for (const [id, actor] of this.activeActors.entries()) {
            const damage = this.cityDamage.get(actor.cityId);
            actor.damageBlend = damage?.blend ?? 0;
            actor.peaceAlpha = damage?.peace ?? 1;
            if (damage) actor.combatStartSec = damage.startSec;
            const isRelocatedOld = id.includes('#old');
            const inView = inViewActorIds.has(id);
            if (inView && !isRelocatedOld && actor.retiring) {
                actor.retiring = false;
            }
            if (actor.retiring) {
                actor.viewAlpha -= dt / fadeOutSec;
                if (actor.viewAlpha <= 0) this.activeActors.delete(id);
                continue;
            }
            if (!inView) {
                const p = actor.lastDrawPos;
                const nearScreen = p.lat >= sw.lat - 0.35 && p.lat <= ne.lat + 0.35
                    && p.lng >= sw.lng - 0.35 && p.lng <= ne.lng + 0.35;
                if (visibleCityIds.has(actor.cityId) || nearScreen) {
                    // 据点还在视野里或元素仍在屏幕近旁：原地渐隐，不许一下消失
                    actor.retiring = true;
                    actor.viewAlpha -= dt / fadeOutSec;
                    if (actor.viewAlpha <= 0) this.activeActors.delete(id);
                } else {
                    this.activeActors.delete(id);
                }
                continue;
            }

            const hasExtraVisual = !!(actor.seasonalPlot || actor.buildingResource || actor.groundResource);
            if (hasExtraVisual || actor.viewAlpha > 0 || this.isActorPrimaryAssetReady(actor)) {
                actor.viewAlpha = Math.min(1, actor.viewAlpha + dt / PRODUCTION_FADE_IN_SEC);
            }
            if (actor.desiredAction !== actor.displayedAction) {
                if (this.usesIdleWalkCycle(actor) || actor.dir === 'VIL_MALE_HUNTER') {
                    // 吃草、迈步与猎捕工序都是行为切换，直接换动作，不做五秒半透明交叉渐隐。
                    actor.previousAction = undefined;
                    actor.displayedAction = actor.desiredAction;
                    actor.actionAlpha = 1;
                } else {
                    actor.previousAction = actor.displayedAction;
                    actor.displayedAction = actor.desiredAction;
                    actor.actionAlpha = 0;
                }
            }
            if (actor.previousAction && actor.previousAction !== actor.displayedAction) {
                // 有季末时间基准时与农田、树林严格同步；手动跳季时也在五秒内完成。
                actor.actionAlpha = seasonBlend > 0
                    ? seasonBlend
                    : Math.min(1, actor.actionAlpha + dt / SEASON_TRANSITION_SEC);
                if (actor.actionAlpha >= 1) {
                    actor.actionAlpha = 1;
                    actor.previousAction = undefined;
                }
            } else {
                actor.previousAction = undefined;
                actor.actionAlpha = 1;
            }
        }
    }

    /** 绘制单行精灵条中的指定帧（破坏残骸、灌丛浆果、海鱼群、砍伐树桩、据点动态 Flipbook 等） */
    private drawStripSprite(
        folder: StripFolder,
        name: string,
        frameIdx: number,
        px: number,
        py: number,
        scale: number,
        alpha: number,
        targetCtx: CanvasRenderingContext2D = this.ctx,
        mirror = false
    ): void {
        if (alpha <= 0.01) return;
        const st = this.stripAssetFor(folder, name);
        if (!st || !st.sheet || !st.sheet.complete || !st.sheet.naturalWidth) return;

        const frame = frameIdx % Math.max(1, st.frames);
        const sx = frame * st.boxW;
        const w = Math.round(st.boxW * scale);
        const h = Math.round(st.boxH * scale);
        const dx = Math.round(px) - Math.round(st.anchorX * scale);
        const dy = Math.round(py) - Math.round(st.anchorY * scale);

        targetCtx.save();
        targetCtx.imageSmoothingEnabled = true;
        targetCtx.imageSmoothingQuality = 'high';
        const fade = this.assetFadeAlpha(st.readyAtMs, folder === 'SUCAI_FX' ? 0.4 : ASSET_READY_FADE_IN_SEC);
        targetCtx.globalAlpha = Math.max(0, Math.min(1, alpha * fade));
        if (mirror) {
            // 以锚点竖线为轴左右翻转：落脚点不动，只换朝向
            targetCtx.translate(Math.round(px), 0);
            targetCtx.scale(-1, 1);
            targetCtx.drawImage(drawableOf(st.sheet), sx, 0, st.boxW, st.boxH, -Math.round(st.anchorX * scale), dy, w, h);
        } else {
            targetCtx.drawImage(
                drawableOf(st.sheet),
                sx,
                0,
                st.boxW,
                st.boxH,
                dx,
                dy,
                w,
                h
            );
        }
        targetCtx.restore();
    }

    /** 绘制渔猎据点的单棵季节性树木（直接按 DE 原生 boxW × boxH 等比缩放，严格对齐树根锚点） */
    private drawHuntingTree(treeName: string, variant: number, px: number, py: number, scale: number, alpha: number): void {
        if (alpha <= 0.01) return;
        const st = this.stripAssetFor('SUCAI_NATURE', treeName);
        if (!st || !st.sheet || !st.sheet.complete || !st.sheet.naturalWidth) return;

        const treeMeta = TREE_METAS[treeName];
        const validFrames = treeMeta?.frames;
        const frame = validFrames && validFrames.length > 0
            ? validFrames[variant % validFrames.length]
            : (variant % Math.max(1, st.frames));

        const w = Math.round(st.boxW * scale);
        const h = Math.round(st.boxH * scale);
        const dx = Math.round(px) - Math.round(st.anchorX * scale);
        const dy = Math.round(py) - Math.round(st.anchorY * scale);

        this.ctx.save();
        this.ctx.imageSmoothingEnabled = true;
        this.ctx.imageSmoothingQuality = 'high';
        this.ctx.globalAlpha = Math.max(0, Math.min(1, alpha * 0.95 * this.assetFadeAlpha(st.readyAtMs)));
        this.ctx.drawImage(drawableOf(st.sheet), frame * st.boxW, 0, st.boxW, st.boxH, dx, dy, w, h);
        this.ctx.restore();
    }

    /** 绘制 8 方向死亡倒地、尸体腐烂或沉没并定格的精灵。 */
    private drawDirectionalCorpse(
        lib: 'SUCAI' | 'SUCAI_ANIMAL',
        dir: string,
        action: string,
        facing: number,
        elapsedCombatSec: number,
        px: number,
        py: number,
        scale: number,
        alpha: number
    ): void {
        if (alpha <= 0.01) return;
        const deathAsset = this.assetFor(lib, dir, action);
        if (!deathAsset) return;

        const box = deathAsset.dirs[String(facing)] ?? deathAsset.dirs['0'];
        if (!box) return;
        const sheet = deathAsset.sheets[facing] ?? deathAsset.sheets[0];
        if (!sheet || !sheet.complete || !sheet.naturalWidth) return;

        const totalFrames = Math.max(1, deathAsset.frames);
        const animFrame = Math.floor(Math.max(0, elapsedCombatSec) * 16);
        const frame = Math.min(totalFrames - 1, animFrame);

        const fw = box.fw;
        const fh = box.fh;
        const dx = px - box.hx * scale;
        const dy = py - box.hy * scale;

        this.ctx.save();
        this.ctx.globalAlpha = Math.max(0, Math.min(1, alpha * this.assetFadeAlpha(deathAsset.readyAtMs, 0.5)));
        this.ctx.drawImage(drawableOf(sheet), frame * fw, 0, fw, fh, dx, dy, fw * scale, fh * scale);
        this.ctx.restore();
    }

    /** 绘制战时被破坏的图、尸体、沉船与牲畜损失（随 damageBlend 0->1 渐显） */
    private drawWarDamageForActor(
        actor: CityLifeActor,
        pt: { x: number; y: number },
        facing: number,
        tSec: number,
        damageAlpha: number
    ): void {
        const wreckScale = WRECK_SCALE_BASE;
        const elapsed = Math.max(0, tSec - actor.combatStartSec);

        if (actor.isSeaFishing || actor.damagePreset === 'sea_shipwreck') {
            // 海中渔船战损：播放 DE 原版渔船破裂沉没动画（SHP_FISHING_SHIP:sink）+ 海面漂浮沉船残骸水花（SHIP_SINK_SMALL）
            const shipScale = SHIP_SCALE_BASE;
            this.drawDirectionalCorpse('SUCAI', 'SHIP_SINK_SMALL', 'idle', 0, elapsed * 0.7, pt.x, pt.y + 2, shipScale, damageAlpha * 0.85);
            this.drawDirectionalCorpse('SUCAI', 'SHP_FISHING_SHIP', 'sink', facing, elapsed, pt.x, pt.y, shipScale, damageAlpha);
            return;
        }

        const corpseScale = VILLAGER_SCALE_BASE;
        const ox = ((actor.damageVariant % 7) - 3) * 4.5;
        const oy = (((actor.damageVariant >> 2) % 5) - 2) * 3.5;

        if (actor.fieldHand) {
            // 帮工农夫：只留自己的尸体；农车、栅栏、路障废墟归组合主人那一份
            this.drawDirectionalCorpse('SUCAI', 'VIL_MALE_VILLAGER', 'death', facing, elapsed, pt.x + ox * 0.5, pt.y + oy * 0.5, corpseScale, damageAlpha);
            return;
        }

        if (actor.damagePreset === 'animal_loss') {
            // 战争损失沿用统一的白骨与牧场残骸，不改变猎捕组合的 DE 死亡／腐烂流程。
            this.drawStripSprite('SUCAI_BATTLEFIELD', 'FENCE_RUBBLE', actor.damageVariant, pt.x - 10, pt.y - 5, wreckScale, damageAlpha * 0.92);
            this.drawStripSprite('SUCAI_BATTLEFIELD', 'ANIMAL_SKELETON', actor.damageVariant, pt.x + 12 + ox * 0.4, pt.y + 6 + oy * 0.4, wreckScale, damageAlpha * 0.95);
            return;
        }

        if (actor.damagePreset === 'broken_cart_and_bones') {
            this.drawStripSprite('SUCAI_BATTLEFIELD', 'CART_BROKEN', actor.damageVariant, pt.x - 6, pt.y - 3, wreckScale, damageAlpha);
            this.drawStripSprite('SUCAI_BATTLEFIELD', 'SKELETON_CIVILIAN', actor.damageVariant, pt.x + 14, pt.y + 7, wreckScale, damageAlpha);
            this.drawDirectionalCorpse('SUCAI', 'VIL_MALE_VILLAGER', 'death', facing, elapsed, pt.x + ox, pt.y + oy, corpseScale, damageAlpha * 0.95);
            return;
        }

        if (actor.damagePreset === 'rubble_and_corpse') {
            this.drawStripSprite('SUCAI_BATTLEFIELD', 'BARRICADE_RUBBLE_A', actor.damageVariant, pt.x, pt.y - 2, wreckScale, damageAlpha * 0.92);
            this.drawDirectionalCorpse('SUCAI', 'VIL_MALE_VILLAGER', 'death', facing, elapsed, pt.x + 8, pt.y + 5, corpseScale, damageAlpha);
            this.drawStripSprite('SUCAI_BATTLEFIELD', 'SKELETON_CIVILIAN', actor.damageVariant + 3, pt.x - 12, pt.y + 6, wreckScale, damageAlpha * 0.9);
            return;
        }

        this.drawStripSprite('SUCAI_BATTLEFIELD', 'FENCE_RUBBLE', actor.damageVariant, pt.x - 8, pt.y - 4, wreckScale, damageAlpha);
        this.drawDirectionalCorpse('SUCAI', 'VIL_MALE_VILLAGER', 'death', facing, elapsed, pt.x + 5, pt.y + 3, corpseScale, damageAlpha);
    }

    private draw(): void {
        this.reposition();
        const ctx = this.ctx;
        this.plotCtx.clearRect(0, 0, this.plotCanvas.width, this.plotCanvas.height);
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.fxCtx.clearRect(0, 0, this.fxCanvas.width, this.fxCanvas.height);

        const m = 64;
        const tSec = this.nowMs / 1000;
        const season = this.getSeason();
        const nextSeason = this.getNextSeason(season);
        const seasonBlend = this.getSeasonBlend();

        // 树丛没有自己的透明度，跟着本城的生产组合走：在役的取最大、退场的取最大再相加封顶 1，
        // 重排落点（旧的渐隐、新的渐显）时固定的树丛不会半透明闪一下。
        const forestAlpha = new Map<string, { active: number; retiring: number }>();
        for (const a of this.activeActors.values()) {
            const va = smoothstep01(a.viewAlpha);
            let acc = forestAlpha.get(a.cityId);
            if (!acc) forestAlpha.set(a.cityId, acc = { active: 0, retiring: 0 });
            if (a.retiring) acc.retiring = Math.max(acc.retiring, va);
            else acc.active = Math.max(acc.active, va);
        }

        // 1. 先绘制渔猎民族据点周围的四季树林、灌丛浆果与战时砍伐/焚毁断木树桩
        const treeBaseScale = TREE_SCALE_BASE;
        for (const [cityId, acc] of forestAlpha) {
            const viewAlpha = Math.min(1, acc.active + acc.retiring);
            if (viewAlpha <= 0.01) continue;
            const forestProps = this.forestByCity.get(cityId);
            if (!forestProps || forestProps.length === 0) continue;
            const damage = this.cityDamage.get(cityId);

            for (const fp of forestProps) {
                const pt = this.toContainerPt(fp.pos.lat, fp.pos.lng);
                if (pt.x < -m || pt.x > this.canvas.width + m || pt.y < -m || pt.y > this.canvas.height + m) continue;

                const peaceAlpha = viewAlpha * (damage?.peace ?? 1);
                const damageAlpha = viewAlpha * (damage?.blend ?? 0);
                const bushScale = RESOURCE_SCALE_BASE;

                // 战火破坏态：树林渐变为被砍倒的断木（FELLED_GENERIC）、树桩（STUMP_GENERIC）与焦枯死树（DEAD_TREE）
                if (damageAlpha > 0.01) {
                    const felledName = fp.isBamboo ? 'FELLED_LUSH_BAMBOO' : 'FELLED_GENERIC';
                    const stumpName = fp.isBamboo ? 'STUMP_LUSH_BAMBOO' : 'STUMP_GENERIC';
                    this.drawStripSprite('SUCAI_NATURE', stumpName, fp.variant, pt.x - 10, pt.y + 3, RESOURCE_SCALE_BASE, damageAlpha);
                    this.drawStripSprite('SUCAI_NATURE', felledName, fp.variant, pt.x + 4, pt.y + 2, RESOURCE_SCALE_BASE, damageAlpha);
                    if (fp.variant % 2 === 0) {
                        this.drawHuntingTree('DEAD_TREE', fp.variant, pt.x - 6, pt.y - 2, treeBaseScale, damageAlpha * 0.88);
                    }
                }

                // 和平四季态：主树与伴生小树同步交叉渐变；同树种不叠画，避免半透明发虚。
                if (peaceAlpha > 0.01) {
                    this.drawStripSprite(fp.bushLib, fp.bushName, fp.variant, pt.x + 11, pt.y + 5, bushScale, peaceAlpha * 0.92);
                    const trees = [fp.springTree, fp.summerTree, fp.autumnTree, fp.winterTree];
                    const fpSeason = fp.pos.lat < -5 ? (season + 2) % 4 : season;
                    const fpNextSeason = (fpSeason + nextSeason - season + 4) % 4;
                    const curTree = trees[fpSeason];
                    const nextTree = trees[fpNextSeason];
                    const mainScale = treeBaseScale;
                    const subScale = treeBaseScale;
                    const nextReady = curTree !== nextTree && !!this.stripAssetFor('SUCAI_NATURE', nextTree);
                    if (curTree === nextTree || !nextReady || seasonBlend <= 0.002) {
                        this.drawHuntingTree(curTree, fp.variant, pt.x, pt.y, mainScale, peaceAlpha);
                        this.drawHuntingTree(curTree, fp.variant + 2, pt.x - 12, pt.y + 4, subScale, peaceAlpha);
                    } else {
                        const a1 = (1 - seasonBlend) * 0.95;
                        const a2 = (1 - (1 - 0.95) / Math.max(0.05, 1 - a1)) / 0.95;
                        this.drawHuntingTree(curTree, fp.variant, pt.x, pt.y, mainScale, peaceAlpha * (1 - seasonBlend));
                        this.drawHuntingTree(curTree, fp.variant + 2, pt.x - 12, pt.y + 4, subScale, peaceAlpha * (1 - seasonBlend));
                        this.drawHuntingTree(nextTree, fp.variant, pt.x, pt.y, mainScale, peaceAlpha * a2);
                        this.drawHuntingTree(nextTree, fp.variant + 2, pt.x - 12, pt.y + 4, subScale, peaceAlpha * a2);
                    }
                }
            }
        }

        // 2. 按纬度从北到南排序绘制民生角色、海中渔船鱼群与战损尸骸
        const list = [...this.activeActors.values()].filter(
            (a) => a.viewAlpha > 0.01 && (a.peaceAlpha > 0.01 || a.damageBlend > 0.01)
        );
        list.sort((a, b) => b.homePos.lat - a.homePos.lat);

        // 所有农田与草场先统一铺底；不能按组合穿插绘制，否则后画的地皮会盖住先画的动物。
        this.nearPlotBakedThisFrame = false;
        for (const actor of list) {
            const yard = this.yardKindOf(actor);
            if (actor.isSeaFishing || actor.isAnimal || !(actor.seasonalPlot || yard)) continue;
            const peaceFinalAlpha = smoothstep01(actor.viewAlpha) * actor.peaceAlpha;
            if (peaceFinalAlpha <= 0.01) continue;
            const groupPt = this.groupContainerPt(actor.anchorPos, actor.homePos);
            if (groupPt.x < -140 || groupPt.x > this.plotCanvas.width + 140 || groupPt.y < -90 || groupPt.y > this.plotCanvas.height + 140) continue;
            const actorSeason = actor.homePos.lat < -5 ? (season + 2) % 4 : season;
            const actorNextSeason = (actorSeason + nextSeason - season + 4) % 4;
            const variant = actor.damageVariant % NEAR_PLOT_VARIANTS;
            if (!actor.seasonalPlot) {
                // 房子在主人北边 28 像素，土场铺在房子与人之间
                this.drawNearPlot(actor, { kind: 'yard', cells: [], system: 'millet', variant, yard }, groupPt.x, groupPt.y - (actor.buildingResource ? 12 : 0), actorSeason, actorNextSeason, seasonBlend, peaceFinalAlpha);
                continue;
            }
            // 农田 / 水田 / 草场都按选址时判出的块数铺 1~4 块（主人在南块）
            const pasture = actor.seasonalPlot === 'pasture';
            actor.cropSystem ??= pasture ? 'millet' : cropSystemAt(actor.homePos.lat, actor.homePos.lng, actor.seasonalPlot === 'rice_farm');
            this.drawNearPlot(actor, {
                kind: pasture ? 'pasture' : 'farm', cells: actor.plotCells ?? [PLOT_LEADER_CELL], system: actor.cropSystem,
                variant, yard: actor.buildingResource ? 'soil' : null,
            }, groupPt.x, groupPt.y - PLOT_DY + 4, actorSeason, actorNextSeason, seasonBlend, peaceFinalAlpha);
        }

        // 绘制动态海岸搁浅鲸鱼生态（真实偶发 + 完整生命周期：新搁浅采割 → 腐化白骨残骸 → 潮汐冲刷消逝）
        for (const w of this.activeCoastalWhales) {
            const elapsed = tSec - w.spawnTimeSec;
            if (elapsed < 0 || elapsed >= WHALE_TOTAL_LIFECYCLE_SEC) continue;

            let fleshAlpha = 0;
            let skeletonAlpha = 0;
            let harvesterAlpha = 0;

            if (elapsed < WHALE_STAGE_FRESH_SEC) {
                fleshAlpha = Math.min(1, elapsed / 2.5);
                skeletonAlpha = 0;
                harvesterAlpha = Math.min(1, elapsed / 2.5);
            } else if (elapsed < WHALE_STAGE_FRESH_SEC + WHALE_STAGE_DECAY_SEC) {
                const p = (elapsed - WHALE_STAGE_FRESH_SEC) / WHALE_STAGE_DECAY_SEC;
                fleshAlpha = Math.max(0, 1 - p);
                skeletonAlpha = Math.min(1, p);
                harvesterAlpha = Math.max(0, 1 - p * 1.5);
            } else if (elapsed < WHALE_STAGE_FRESH_SEC + WHALE_STAGE_DECAY_SEC + WHALE_STAGE_SKELETON_SEC) {
                fleshAlpha = 0;
                skeletonAlpha = 1;
                harvesterAlpha = 0;
            } else {
                const p = (elapsed - (WHALE_STAGE_FRESH_SEC + WHALE_STAGE_DECAY_SEC + WHALE_STAGE_SKELETON_SEC)) / WHALE_STAGE_WASH_SEC;
                fleshAlpha = 0;
                skeletonAlpha = Math.max(0, 1 - p);
                harvesterAlpha = 0;
            }

            const wPt = this.toContainerPt(w.whalePos.lat, w.whalePos.lng);
            if (wPt.x < -m || wPt.x > this.canvas.width + m || wPt.y < -m || wPt.y > this.canvas.height + m) continue;

            if (skeletonAlpha > 0.01) {
                this.drawStripSprite(
                    'SUCAI_BATTLEFIELD',
                    'ANIMAL_SKELETON',
                    w.variant,
                    wPt.x,
                    wPt.y,
                    WRECK_SCALE_BASE,
                    skeletonAlpha * 0.95,
                    this.ctx,
                    w.mirror
                );
            }

            if (fleshAlpha > 0.01) {
                this.drawStripSprite(
                    'SUCAI_BATTLEFIELD',
                    'BEACHED_WHALE',
                    w.variant,
                    wPt.x,
                    wPt.y,
                    RESOURCE_SCALE_BASE,
                    fleshAlpha,
                    this.ctx,
                    w.mirror
                );
            }

            // 采割的人和船属于生产方式，zoom 11 起才来
            harvesterAlpha *= smoothstep01(this.productionAlpha);
            if (harvesterAlpha > 0.01) {
                for (const vil of w.villagers) {
                    const vPt = this.groupContainerPt(w.whalePos, vil.pos);
                    const asset = this.assetFor('SUCAI', vil.dir, vil.action);
                    if (!asset) continue;
                    const box = asset.dirs[String(vil.facing)] ?? asset.dirs['0'];
                    const sheet = asset.sheets[vil.facing] ?? asset.sheets[0];
                    if (!box || !sheet || !sheet.complete || !sheet.naturalWidth) continue;
                    const frame = Math.floor(tSec * 14 + vil.phase) % Math.max(1, asset.frames);
                    const scale = VILLAGER_SCALE_BASE;
                    const dx = vPt.x - box.hx * scale;
                    const dy = vPt.y - box.hy * scale;
                    this.ctx.save();
                    this.ctx.globalAlpha = harvesterAlpha * this.assetFadeAlpha(asset.readyAtMs);
                    this.ctx.drawImage(drawableOf(sheet), frame * box.fw, 0, box.fw, box.fh, dx, dy, box.fw * scale, box.fh * scale);
                    this.ctx.restore();
                }
                for (const boat of w.ships) {
                    const bPt = this.groupContainerPt(w.whalePos, boat.pos);
                    const asset = this.assetFor('SUCAI', 'SHP_FISHING_SHIP', 'work');
                    if (!asset) continue;
                    const box = asset.dirs[String(boat.facing)] ?? asset.dirs['0'];
                    const sheet = asset.sheets[boat.facing] ?? asset.sheets[0];
                    if (!box || !sheet || !sheet.complete || !sheet.naturalWidth) continue;
                    const frame = Math.floor(tSec * 12 + boat.phase) % Math.max(1, asset.frames);
                    const scale = SHIP_SCALE_BASE;
                    const dx = bPt.x - box.hx * scale;
                    const dy = bPt.y - box.hy * scale;
                    this.ctx.save();
                    this.ctx.globalAlpha = harvesterAlpha * this.assetFadeAlpha(asset.readyAtMs);
                    this.ctx.drawImage(drawableOf(sheet), frame * box.fw, 0, box.fw, box.fh, dx, dy, box.fw * scale, box.fh * scale);
                    this.ctx.restore();
                }
            }
        }

        for (const actor of list) {
            // 🔴 2026-10-31 主人令「家畜尽量不要动，野生尽量多动」：
            //   民生层的牲畜（农田耕牛/畜圈家畜、牧场畜群、猎人猎物）改为「长时间站着吃草、偶尔挪几步」，
            //   挪动幅度只有正常行程的 35%，且每 100 秒里只有 22 秒在挪；其余时间原地不动。
            const animalPace = actor.isAnimal ? this.getAnimalPace(actor, tSec) : null;
            const act = animalPace ? (animalPace.moving ? 'walk' : 'idle') : actor.displayedAction;
            const huntVisual = this.isHuntPrey(actor) ? this.getHuntVisual(actor, tSec) : null;
            const idleWalkMotion = this.usesIdleWalkCycle(actor) ? this.getIdleWalkMotion(actor, tSec) : null;
            const hunterBehavior = actor.dir === 'VIL_MALE_HUNTER' ? this.getHunterBehavior(actor, tSec) : null;
            let drawLat = actor.homePos.lat;
            let drawLng = actor.homePos.lng;
            let facing = actor.facing;

            if (actor.damageBlend <= 0.05) {
                if (huntVisual && huntVisual.stage !== 'alive') {
                    // 死亡后锁定在倒地位置，尸体不能继续跟着行走端点移动。
                    drawLat = actor.lastDrawPos.lat;
                    drawLng = actor.lastDrawPos.lng;
                } else if (idleWalkMotion || (hunterBehavior && hunterBehavior.cycle !== null) || act === 'carry' || act === 'move' || act === 'walk') {
                    const speed = actor.isSeaFishing ? 0.10 : act === 'walk' ? 0.08 : 0.14;
                    let cycle = idleWalkMotion?.cycle ?? hunterBehavior?.cycle ?? (tSec * speed + (actor.phase % 100) / 100) % 2;
                    // 家畜：只有 pacing 时段才挪，且幅度压到 35%
                    if (animalPace) cycle = animalPace.moving ? cycle * animalPace.scale : 0;
                    const u = cycle <= 1 ? cycle : 2 - cycle;
                    drawLat = actor.homePos.lat + (actor.gatePos.lat - actor.homePos.lat) * u;
                    drawLng = actor.homePos.lng + (actor.gatePos.lng - actor.homePos.lng) * u;
                    const dLat = cycle <= 1
                        ? actor.gatePos.lat - actor.homePos.lat
                        : actor.homePos.lat - actor.gatePos.lat;
                    const dLng = cycle <= 1
                        ? actor.gatePos.lng - actor.homePos.lng
                        : actor.homePos.lng - actor.gatePos.lng;
                    facing = dirFromDelta(dLat, dLng);
                } else if (hunterBehavior) {
                    // 猎人原地射箭 / 等倒地 / 剖肉：面朝自己的猎物（DE 里猎人始终对着猎物），不再随机转向
                    const prey = this.activeActors.get(`${actor.id}_prey_0`);
                    if (prey) {
                        const dLat = prey.lastDrawPos.lat - actor.homePos.lat;
                        const dLng = prey.lastDrawPos.lng - actor.homePos.lng;
                        if (dLat !== 0 || dLng !== 0) facing = dirFromDelta(dLat, dLng);
                    }
                } else {
                    const turnOffset = Math.floor((tSec + actor.phase) / 8) % 2;
                    facing = (actor.facing + turnOffset) % 8;
                }
                if (!huntVisual || huntVisual.stage === 'alive') {
                    actor.lastDrawPos.lat = drawLat;
                    actor.lastDrawPos.lng = drawLng;
                }
            } else {
                drawLat = actor.lastDrawPos.lat;
                drawLng = actor.lastDrawPos.lng;
            }

            const pt = this.groupContainerPt(actor.anchorPos, { lat: drawLat, lng: drawLng });
            if (pt.x < -m || pt.x > this.canvas.width + m || pt.y < -m || pt.y > this.canvas.height + m) continue;

            const smoothViewAlpha = smoothstep01(actor.viewAlpha);
            // 战火破坏层（破损农车/栅栏废墟、平民尸体、牲畜尸骨、沉没渔船），随 damageBlend (0 -> 1) 渐显
            const damageAlpha = smoothViewAlpha * actor.damageBlend;
            if (damageAlpha > 0.01) {
                this.drawWarDamageForActor(actor, pt, facing, tSec, damageAlpha);
            }

            // 战争透明度与换季动作透明度分开，避免换季时整组农田、资源和建筑一起消失。
            const peaceFinalAlpha = smoothViewAlpha * actor.peaceAlpha;
            if (peaceFinalAlpha > 0.01) {
                // 农田与草场已在角色前统一铺底；果子、木材、矿石与随机建筑仍固定在主人脚下／两侧。
                if (!actor.isSeaFishing && !actor.isAnimal) {
                    const groupPt = this.groupContainerPt(actor.anchorPos, actor.homePos);
                    const side = actor.slotIdx % 2 === 0 ? -1 : 1;
                    if (actor.groundResource && actor.groundResourceLib) {
                        this.drawStripSprite(
                            actor.groundResourceLib,
                            actor.groundResource,
                            actor.damageVariant,
                            groupPt.x - side * 15,
                            groupPt.y + 5,
                            RESOURCE_SCALE_BASE,
                            peaceFinalAlpha
                        );
                    }
                    if (actor.buildingResource) {
                        const bSt = this.stripAssetFor('SUCAI_BUILDING', actor.buildingResource);
                        // 1×1 小号毡帐/茅屋/围栏（YURT_B/C、DARK_PASTURE、HUT_A/B 原生仅 128~144px）按 2×2 标准大毡帐（YURT_A 204px）对齐底宽，避免牧场/猎场房屋比人还小
                        const bNorm = bSt && bSt.boxW > 0 && bSt.boxW < 180 ? 204 / bSt.boxW : 1;
                        this.drawStripSprite(
                            'SUCAI_BUILDING',
                            actor.buildingResource,
                            actor.damageVariant,
                            // 🔴 [2026-11-02 主人令「生产方式中的建筑，可以放到地的中间。例如四块田地，房屋放四个中间。但是显示还是随机显示1-4块田」]
                            //    主人固定在南块 [0, +PLOT_DY]，四块地皮的几何正中心即 (groupPt.x, groupPt.y + (-PLOT_DY + 4))。
                            groupPt.x,
                            groupPt.y + (-PLOT_DY + 4),
                            BUILDING_SCALE_BASE * bNorm,
                            peaceFinalAlpha,
                            this.ctx,
                            actor.buildingMirror === true
                        );
                    }
                }

                // 鱼群跟随渔船实时位置，船返港时也不会把鱼群独自留在渔场。
                if (actor.isSeaFishing && actor.fishResource) {
                    const fishFrame = Math.floor(tSec * 15 + actor.phase);
                    this.drawStripSprite(
                        'SUCAI_RESOURCE',
                        actor.fishResource,
                        fishFrame,
                        pt.x + 12,
                        pt.y + 6,
                        FISH_SCALE_BASE,
                        peaceFinalAlpha * 0.92
                    );
                }

                const baseScale = actor.isSeaFishing
                    ? SHIP_SCALE_BASE
                    : actor.isAnimal
                        ? ANIMAL_SCALE_BASE
                        : VILLAGER_SCALE_BASE;
                const scale = baseScale;
                const huntAlpha = huntVisual ? huntVisual.alpha : 1;
                if (huntVisual && huntVisual.stage !== 'alive') {
                    this.drawDirectionalCorpse(
                        actor.lib,
                        actor.dir,
                        huntVisual.stage,
                        facing,
                        huntVisual.elapsed,
                        pt.x,
                        pt.y,
                        scale,
                        peaceFinalAlpha * huntAlpha
                    );
                    continue;
                }
                const actionLayers = actor.previousAction && actor.previousAction !== actor.displayedAction
                    ? [
                        { action: actor.previousAction, weight: 1 - actor.actionAlpha },
                        { action: actor.displayedAction, weight: actor.actionAlpha },
                    ]
                    : [{ action: actor.displayedAction, weight: 1 }];

                for (const actionLayer of actionLayers) {
                    if (actionLayer.weight <= 0.001) continue;
                    const asset = this.assetFor(actor.lib, actor.dir, actionLayer.action);
                    if (!asset) continue;
                    const box = asset.dirs[String(facing)] ?? asset.dirs['0'];
                    if (!box) continue;
                    const sheet = asset.sheets[facing] ?? asset.sheets[0];
                    if (!sheet || !sheet.complete || !sheet.naturalWidth) continue;

                    const fps = actionLayer.action === 'idle' ? 10 : 14;
                    const frame = Math.floor(tSec * fps + actor.phase) % Math.max(1, asset.frames);
                    const fw = box.fw;
                    const fh = box.fh;
                    const dx = pt.x - box.hx * scale;
                    const dy = pt.y - box.hy * scale;
                    const spriteViewFade = Math.min(smoothViewAlpha, this.assetFadeAlpha(asset.readyAtMs));

                    ctx.save();
                    ctx.globalAlpha = Math.max(0, Math.min(1, spriteViewFade * actor.peaceAlpha * huntAlpha * actionLayer.weight));
                    ctx.drawImage(drawableOf(sheet), frame * fw, 0, fw, fh, dx, dy, fw * scale, fh * scale);
                    ctx.restore();
                }
            }
        }

        // 3. 沿海/沿河据点专属港口码头船坞（cityLifePane）+ 据点 Flipbook 动态序列帧元素（cityFlipbookPane：铁匠炉火、围城烈焰浓烟）
        const fxScale = 0.28, paintedPorts = isPaintedCitiesEnabled();
        this.paintedPorts.begin();
        for (const city of this.visibleCitiesCache) {
            // 🔴 [2026-11-24 主人] 这一年还没有的据点：港口、火把、炉火、围城火都不画（生产方式 1、2 段照画），切年时平滑渐显/渐隐
            const presence = smoothstep01(this.cityPresenceAlpha.get(city.id) ?? 0);
            if (presence <= 0.01) continue;
            const cPt = this.toContainerPt(city.lat, city.lng);
            if (cPt.x < -m || cPt.x > this.canvas.width + m || cPt.y < -m || cPt.y > this.canvas.height + m) continue;

            const cityInWar = this.endangeredCities.has(city.id);
            const damage = this.cityDamage.get(city.id);
            const peaceAlpha = presence * (damage?.peace ?? 1);
            const damageAlpha = presence * (damage?.blend ?? 0);
            const h = (Math.floor(strHash01(city.id, 1307) * 0xFFFFFFFF) >>> 0);

            // 3A. 港口码头：平时是自己画的码头（独立图片），被围攻时换成废墟和沉船
            const portAt = paintedPorts ? this.paintedPorts.show(city, peaceAlpha) : null;
            const portDock = paintedPorts ? null : this.cityPortDockCache.get(city.id);
            if (portDock || portAt) {
                const dPt = portDock ? this.toContainerPt(portDock.pos.lat, portDock.pos.lng) : { x: cPt.x + portAt!.dx * 1.2, y: cPt.y + portAt!.dy * 1.2 };
                if (dPt.x >= -m && dPt.x <= this.canvas.width + m && dPt.y >= -m && dPt.y <= this.canvas.height + m) {
                    if (damageAlpha > 0.01) {
                        this.drawDirectionalCorpse('SUCAI', 'SHIP_SINK_SMALL', 'idle', 0, (tSec + (h & 7)) * 0.7, dPt.x, dPt.y + 3, SHIP_SCALE_BASE, damageAlpha * 0.85);
                        this.drawStripSprite('SUCAI_BATTLEFIELD', 'BARRICADE_RUBBLE_A', portDock?.variant ?? h & 7, dPt.x, dPt.y, WRECK_SCALE_BASE, damageAlpha * 0.9, this.ctx);
                    }
                    if (portDock && peaceAlpha > 0.01) {
                        this.drawStripSprite(
                            'SUCAI_BUILDING',
                            portDock.asset,
                            portDock.variant,
                            dPt.x,
                            dPt.y,
                            BUILDING_SCALE_BASE,
                            peaceAlpha,
                            this.ctx,
                            portDock.mirror
                        );
                    }
                }
            }

            // 3B. 和平期据点 Flipbook 动态细节：小城/中城/大城（非漠北纯毡帐）城内工坊铁匠炉火。
            //     🔴 [2026-11-24 主人令「删除火把」] 险要、城寨城门两侧的火把台与火苗、城内火盆火把一律不画。
            if (peaceAlpha > 0.05 && city.type !== 'pass' && city.type !== 'stockade' && city.buildingStyle !== 'MONGOL') {
                const r = (city.type === 'big_city' ? 18 : city.type === 'medium_city' ? 15 : 12);
                const ang = ((h & 7) / 8) * Math.PI * 2;
                const fxX = cPt.x + Math.cos(ang) * r;
                const fxY = cPt.y + Math.sin(ang) * r * 0.58 - 4;
                const forgeFrame = Math.floor(tSec * 20 + (h & 63));
                this.drawStripSprite('SUCAI_FX', 'FIRE/FIRE_SMALL', forgeFrame, fxX, fxY, fxScale * 0.85, peaceAlpha * 0.82, this.fxCtx);
            }

            // 3C. 战时围城 Flipbook 烈焰与滚滚浓烟（60 帧 FIRE_LARGE / FIRE_MEDIUM / FIRE_SMALL + 10 帧 IMPACT_TREBUCHET_SMOKE）
            const warAlpha = cityInWar ? damageAlpha : damageAlpha * 0.75;
            if (warAlpha > 0.05) {
                const spread = (city.type === 'big_city' ? 24 : city.type === 'medium_city' ? 20 : city.type === 'pass' ? 20 : 15);
                const fireSpots: ReadonlyArray<readonly [number, number, 'FIRE/FIRE_LARGE' | 'FIRE/FIRE_MEDIUM' | 'FIRE/FIRE_SMALL', number]> = [
                    [-0.55, -0.20, 'FIRE/FIRE_MEDIUM', 1.0],
                    [0.50, 0.18, 'FIRE/FIRE_LARGE', 1.1],
                    [0.05, -0.38, 'FIRE/FIRE_SMALL', 0.9],
                    [-0.25, 0.32, 'FIRE/FIRE_MEDIUM', 0.95],
                ];
                for (let idx = 0; idx < fireSpots.length; idx++) {
                    const [ux, uy, fireAsset, sc] = fireSpots[idx];
                    const dirSign = ((h >>> idx) & 1) === 0 ? 1 : -1;
                    const sx = cPt.x + ux * spread * dirSign;
                    const sy = cPt.y + uy * spread;
                    const smokeFrame = Math.floor(tSec * 10 + idx * 3 + (h & 15));
                    const fireFrame = Math.floor(tSec * 24 + idx * 11 + (h & 63));
                    this.drawStripSprite(
                        'SUCAI_FX',
                        'IMPACT_TREBUCHET_SMOKE',
                        smokeFrame,
                        sx,
                        sy - 12,
                        fxScale * sc * 1.15,
                        warAlpha * 0.65,
                        this.fxCtx,
                        dirSign < 0
                    );
                    this.drawStripSprite(
                        'SUCAI_FX',
                        fireAsset,
                        fireFrame,
                        sx,
                        sy,
                        fxScale * sc,
                        warAlpha * 0.92,
                        this.fxCtx,
                        dirSign < 0
                    );
                }
            }
        }
        this.paintedPorts.end();
    }

    private tick(now: number): void {
        if (!this.running) return;
        if (!this.frameGate.shouldRun(now, this.map)) {
            requestAnimationFrame(this.tick.bind(this));
            return;
        }
        const dt = Math.min(0.1, this.lastTime > 0 ? (now - this.lastTime) / 1000 : 0.016);
        this.lastTime = now;
        this.nowMs = now;

        if (this.isHardHiddenNow()) {
            this.layerAlpha = 0;
            this.applyCanvasOpacity(0);
            if (!this.clearedWhileHidden) {
                this.plotCtx.clearRect(0, 0, this.plotCanvas.width, this.plotCanvas.height);
                this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
                this.fxCtx.clearRect(0, 0, this.fxCanvas.width, this.fxCanvas.height);
                this.clearedWhileHidden = true;
            }
            requestAnimationFrame(this.tick.bind(this));
            return;
        }

        const shouldShow = this.shouldShowLayer();
        if (!shouldShow) {
            if (this.layerAlpha > 0) {
                this.layerAlpha = Math.max(0, this.layerAlpha - dt / LAYER_FADE_SEC);
                if (this.layerAlpha <= 0.005) {
                    this.layerAlpha = 0;
                    this.applyCanvasOpacity(0);
                    this.plotCtx.clearRect(0, 0, this.plotCanvas.width, this.plotCanvas.height);
                    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
                    this.fxCtx.clearRect(0, 0, this.fxCanvas.width, this.fxCanvas.height);
                    if (!this.layerVisible) {
                        this.plotCanvas.style.display = 'none';
                        this.canvas.style.display = 'none';
                        this.fxCanvas.style.display = 'none';
                    }
                    this.clearedWhileHidden = true;
                } else {
                    try {
                        this.draw();
                        this.applyCanvasOpacity(smoothstep01(this.layerAlpha));
                    } catch (e) {
                        console.error('[CityLifeAmbientLayer] tick fade-out 出错', e);
                    }
                }
            } else if (!this.clearedWhileHidden) {
                this.applyCanvasOpacity(0);
                this.plotCtx.clearRect(0, 0, this.plotCanvas.width, this.plotCanvas.height);
                this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
                this.fxCtx.clearRect(0, 0, this.fxCanvas.width, this.fxCanvas.height);
                if (!this.layerVisible) {
                    this.plotCanvas.style.display = 'none';
                    this.canvas.style.display = 'none';
                    this.fxCanvas.style.display = 'none';
                }
                this.clearedWhileHidden = true;
            }
            requestAnimationFrame(this.tick.bind(this));
            return;
        }

        this.clearedWhileHidden = false;
        if (this.plotCanvas.style.display === 'none') {
            this.plotCanvas.style.display = 'block';
            this.canvas.style.display = 'block';
            this.fxCanvas.style.display = 'block';
        }
        this.layerAlpha = Math.min(1, this.layerAlpha + dt / LAYER_FADE_SEC);

        // 单帧出错不能让整条帧循环断掉（否则整局都不再显示），下一帧照常继续。
        try {
            const t0 = performance.now();
            this.update(dt);
            this.evictAssets();
            this.draw();
            this.applyCanvasOpacity(smoothstep01(this.layerAlpha));
            perfDoctor.note('CityLifeAmbientLayer.tick(据点民生层)', performance.now() - t0, 'src/map/CityLifeAmbientLayer.ts:tick');
        } catch (e) {
            console.error('[CityLifeAmbientLayer] tick 出错', e);
        }
        requestAnimationFrame(this.tick.bind(this));
    }
}

let singleton: CityLifeAmbientLayer | null = null;
let visible = true;

/** 据点这一年在不在（历史模式按建城年）；不在的据点不画港口、火把、炉火等附着物。null＝不过滤 */
let cityLifePresenceFilter: ((cityId: string) => boolean) | null = null;
export function setCityLifePresenceFilter(fn: ((cityId: string) => boolean) | null): void {
    cityLifePresenceFilter = fn;
}

export function initializeCityLifeAmbientLayer(gameMap: GameMap): CityLifeAmbientLayer {
    if (singleton) return singleton;
    singleton = new CityLifeAmbientLayer(gameMap.getLeafletMap());
    if (import.meta.env.DEV) {
        perfDoctor.registerCache({
            name: 'CityLifeAmbientLayer:assets(据点民生与战损素材)',
            where: 'src/map/CityLifeAmbientLayer.ts:ASSET_BUDGET_BYTES',
            entries: () => singleton!.debugAssetCount(),
            bytes: () => singleton!.debugAssetBytes(),
            limitKind: 'bytes',
            limitValue: 64 * 1024 * 1024,
        });
    }
    singleton.setVisible(visible);
    return singleton;
}

export function getCityLifeAmbientLayer(): CityLifeAmbientLayer | null {
    return singleton;
}

export function setCityLifeAmbientLayerVisible(nextVisible: boolean): void {
    visible = nextVisible;
    singleton?.setVisible(nextVisible);
}
