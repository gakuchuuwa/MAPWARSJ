import L from 'leaflet';
import { STRATEGIC_MAX_ZOOM } from '../config/StrategicView';
import { CITIES_V2 } from '../data/cities_v2';
import { resolveTerrainTile } from '../ui/Scene13Biome';
import { loadWorldBaseData, queryBaseTile, queryWinterSnow } from '../ui/scene13/WorldBaseMap';
import type { TreeSeason } from '../ui/scene13/TreeAssignment';
import { LandSeaSystem } from '../world/land-sea/LandSeaSystem';
import { perfDoctor } from '../debug/PerfDoctor';
import { drawableOf } from './DecodedSprite';
import {
    loadStrategicForestMask,
    queryStrategicCanopyDensity,
    queryStrategicForestBiome,
} from './StrategicForestMask';
import { loadLandUseMask } from './LandUseMask';
import { FOREST_COVER_THRESHOLD, forestCoverAt, forestPotentialAt, isForestSteppeAt, treeLineAt } from '../world/environment/forestModel';
import { envZoneAt } from '../world/environment/envZones';
import { plantTreeAt } from '../world/environment/plantCatalog';
import { seasonalDeTree } from '../ui/scene13/Scene13DeTrees';
import { localSeasonAtLat } from '../world/environment/seasonalGround';
import { VECTOR_ROAD_DATA } from '../data/VectorRoadData';
import { getStrategicRiverFeatures } from './StrategicRiverProximity';
import { STRATEGIC_TREE_SCALE } from './strategicSpriteScale';
import { loadPaintedTreeAtlas, paintedTreeHeight, paintedTreeImage, paintedTreeTone, treeStyle } from './PaintedTerrain';
import { getGameMode } from '../data/generalOnStage';

const PANE = 'vegetationPane';
const SAMPLE_ZOOM = 9;
const MIN_ZOOM = 9;
const CITY_CLEAR_PX = 74;
/** 战略道路穿过森林时的半幅净空（px，SAMPLE_ZOOM=9 下 20px，全幅 40px 林间走廊） */
const ROAD_CLEAR_PX = 20;
/** 矢量河流穿过森林时的半幅河道净空（px，SAMPLE_ZOOM=9 下 20px，全幅 40px 河谷走廊） */
const RIVER_CLEAR_PX = 20;
/** 水域掩膜（宽阔大河、湖泊、水路）岸线净空半径（px，SAMPLE_ZOOM=9 下 12px 内不长树） */
const WATER_CLEAR_PX = 12;
/** 无森林区域在道路/河道旁检测并贴岸生成少量植被的采样半径（px，树位紧贴路边/河岸 13~19px） */
const CORRIDOR_DETECT_PX = 34;
const ROAD_BUCKET_PX = 64;
/** 画布四周离屏余量（px）：平移期间直接由 mapPane GPU 硬件变换同步移动，消除每帧亚像素重采样闪烁 */
const CANVAS_PAD_PX = 160;
/** 镜头平移累计超过该阈值（px）才重定位并重绘离屏余量画布（小于 CANVAS_PAD_PX，屏边不露白） */
const CANVAS_REPAINT_DRIFT_PX = 96;
/** 两次重建之间的最小间隔（ms）。跟拍军团时 GameAppLoop 每帧 setView → 每帧 moveend，
 *  不节流的话整层色块每帧重画。 */
const MIN_RENDER_INTERVAL_MS = 200;
/** 战略树木保持饱满通透的色彩质感，同时留出微透余量与地形自然融合。 */
const TREE_OPACITY = 0.94;
/** 树根处的轻微接地阴影，只用于消除贴图悬浮感，避免在浅色地表留下脏黑斑。 */
const TREE_SHADOW_OPACITY = 0.11;

export interface TreeAssetMeta {
    boxW: number;
    boxH: number;
    anchorX: number;
    anchorY: number;
    frames: number[];
}

/** 
 * 自然树木资产的精确元数据与接地锚点配置
 * 🔴 树根接地锚点（anchorX, anchorY）严格落在树干底座接触地面处，
 *    保证四季切换时无论树冠高矮胖瘦，树木在地面上的根部绝对钉死不动！
 */
export const TREE_METAS: Record<string, TreeAssetMeta> = {
    OAK: { boxW: 332, boxH: 228, anchorX: 132, anchorY: 200, frames: [0, 3, 6, 12, 27, 30, 33, 36, 39] },
    GREEN_OAK: { boxW: 184, boxH: 200, anchorX: 112, anchorY: 172, frames: [0, 3, 6, 9, 12, 15, 18, 21, 24] },
    AUTUMN_OAK: { boxW: 332, boxH: 232, anchorX: 132, anchorY: 200, frames: [0, 3, 6, 12, 18, 21, 27, 30, 33, 36, 39] },
    SNOW_AUTUMN_OAK: { boxW: 204, boxH: 224, anchorX: 128, anchorY: 192, frames: [0, 3, 6, 12, 18, 21, 27, 30, 33, 36, 39] },
    ASIAN_MAPLE_GREEN: { boxW: 336, boxH: 352, anchorX: 136, anchorY: 192, frames: [0, 1, 2, 3, 4, 5, 6, 7, 8] },
    ASIAN_MAPLE_AUTUMN: { boxW: 340, boxH: 348, anchorX: 140, anchorY: 188, frames: [0, 2, 4, 6, 8, 10, 12, 14, 16] },
    ASIAN_PINE: { boxW: 232, boxH: 196, anchorX: 130, anchorY: 146, frames: [0, 1, 2, 3] },
    // 🔴 PINE / SNOW_PINE 的第 0/15/18 帧在 DE 原生精灵表中是全秃枯木桩，仅保留 3/6/9/12/21/24 翠绿/覆雪饱满松树帧
    PINE: { boxW: 156, boxH: 192, anchorX: 92, anchorY: 164, frames: [3, 6, 9, 12, 21, 24] },
    SNOW_PINE: { boxW: 152, boxH: 188, anchorX: 92, anchorY: 160, frames: [3, 6, 9, 12, 21, 24] },
    BIRCH_GREEN: { boxW: 204, boxH: 244, anchorX: 136, anchorY: 216, frames: [0, 1, 2, 3, 4, 5, 6, 7] },
    BIRCH_AUTUMN: { boxW: 212, boxH: 240, anchorX: 140, anchorY: 216, frames: [0, 3, 6, 9, 12, 15, 18, 21, 24] },
    BIRCH_WINTER: { boxW: 200, boxH: 196, anchorX: 128, anchorY: 176, frames: [3, 4, 5] },
    PALM: { boxW: 208, boxH: 208, anchorX: 128, anchorY: 180, frames: [6, 12, 15, 21, 27, 30] },
    OLIVE: { boxW: 216, boxH: 176, anchorX: 140, anchorY: 156, frames: [0, 3, 6, 9, 12, 15, 18, 21] },
    CYPRESS: { boxW: 128, boxH: 192, anchorX: 100, anchorY: 184, frames: [0, 3, 6, 9] },
    CYPRESS_DEC: { boxW: 80, boxH: 116, anchorX: 60, anchorY: 108, frames: [0, 1, 2, 3, 4, 5] },
    WILLOW: { boxW: 240, boxH: 240, anchorX: 152, anchorY: 200, frames: [0, 1, 2] },
    BAMBOO: { boxW: 108, boxH: 100, anchorX: 68, anchorY: 76, frames: [9, 10, 11] },
    LUSH_BAMBOO: { boxW: 212, boxH: 180, anchorX: 118, anchorY: 146, frames: [0, 3, 6, 9] },
    PEACH_BLOSSOM: { boxW: 224, boxH: 172, anchorX: 130, anchorY: 138, frames: [0, 1, 2, 3] },
    DEAD_TREE: { boxW: 368, boxH: 232, anchorX: 168, anchorY: 200, frames: [0, 1, 2, 6, 7, 8, 9, 11, 12] },
    RAINFOREST: { boxW: 348, boxH: 240, anchorX: 148, anchorY: 200, frames: [0, 3, 6, 12, 18, 21, 27, 30, 33, 36, 39] },
    BAOBAB: { boxW: 348, boxH: 236, anchorX: 148, anchorY: 200, frames: [0, 3, 6, 9] },
    DRAGON_TREE: { boxW: 200, boxH: 172, anchorX: 124, anchorY: 144, frames: [0, 2, 4, 6] },
    ACACIA: { boxW: 340, boxH: 236, anchorX: 140, anchorY: 196, frames: [0, 3, 6, 9] },
    ITALIAN_PINE: { boxW: 152, boxH: 124, anchorX: 88, anchorY: 96, frames: [0, 2, 4, 6, 8, 10, 12, 14, 16] },
    MONKEY_PUZZLE: { boxW: 220, boxH: 208, anchorX: 140, anchorY: 180, frames: [0, 1, 2, 3] },
    BRAZILWOOD: { boxW: 268, boxH: 244, anchorX: 164, anchorY: 196, frames: [0, 2, 4, 6, 8, 10] },
    MANGROVE: { boxW: 220, boxH: 176, anchorX: 132, anchorY: 144, frames: [0, 2, 4, 6, 8, 10, 12] },
    // 🔴 [2026-09-19 补] CACTUS 是 pickTree 会返回、却漏在元数据表外的一种（美洲荒漠底图用）。
    //    实测：preview 60×76、frames.png 660×76 = 11 帧齐；锚点取最低有彩色像素（树干接地）(36,65)。
    //    漏登记时它会走「按图片尺寸底部居中」兜底（无接地锚点），且不参与预载。
    CACTUS: { boxW: 60, boxH: 76, anchorX: 36, anchorY: 65, frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
    WAX_PALM: { boxW: 272, boxH: 288, anchorX: 180, anchorY: 264, frames: [0, 1, 2, 3] },
    BUSH_TREE_A: { boxW: 156, boxH: 104, anchorX: 86, anchorY: 74, frames: [0, 1, 2, 3] },
    // 🔴 2026-10-31 植物总表新用到的五种（尺寸取各自 _meta.json；帧逐张看过，剔除枯木杆、贴地小灌丛、秋色帧）
    SPRUCE: { boxW: 144, boxH: 196, anchorX: 96, anchorY: 176, frames: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 21, 23, 24] },
    SPRUCE_SNOW: { boxW: 144, boxH: 184, anchorX: 100, anchorY: 168, frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
    JUNGLE: { boxW: 332, boxH: 236, anchorX: 132, anchorY: 200, frames: [21, 22, 23, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38] },
    BUSH_TREE_B: { boxW: 156, boxH: 120, anchorX: 72, anchorY: 84, frames: [0, 2, 4, 6, 8, 10, 12, 14, 18, 20, 22, 24, 26, 28, 30, 36, 38, 40, 42, 44] },
    BUSH_TREE_C: { boxW: 168, boxH: 104, anchorX: 92, anchorY: 64, frames: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26] },
    // 战役大树阔叶变体（精确锚定树干底座接地处，消除换季跳动）：
    SCENARIO_TREE_A: { boxW: 176, boxH: 172, anchorX: 112, anchorY: 148, frames: [0, 1, 2] },
    SCENARIO_TREE_B: { boxW: 164, boxH: 188, anchorX: 104, anchorY: 168, frames: [0, 1, 2] },
    SCENARIO_TREE_C: { boxW: 164, boxH: 188, anchorX: 104, anchorY: 164, frames: [0, 1, 2] },
    SCENARIO_TREE_D: { boxW: 172, boxH: 160, anchorX: 108, anchorY: 132, frames: [0, 1, 2] },
    SCENARIO_TREE_E: { boxW: 160, boxH: 188, anchorX: 108, anchorY: 168, frames: [0, 1, 2] },
    SCENARIO_TREE_F: { boxW: 364, boxH: 200, anchorX: 164, anchorY: 180, frames: [0, 1, 2] },
    SCENARIO_TREE_G: { boxW: 184, boxH: 204, anchorX: 120, anchorY: 180, frames: [0, 1, 2] },
    SCENARIO_TREE_H: { boxW: 184, boxH: 204, anchorX: 120, anchorY: 180, frames: [0, 1, 2] },
    SCENARIO_TREE_I: { boxW: 336, boxH: 188, anchorX: 136, anchorY: 172, frames: [0, 1, 2] },
    SCENARIO_TREE_J: { boxW: 160, boxH: 160, anchorX: 104, anchorY: 136, frames: [0, 1, 2] },
    SCENARIO_TREE_K: { boxW: 164, boxH: 160, anchorX: 104, anchorY: 136, frames: [0, 1, 2] },
    SCENARIO_TREE_L: { boxW: 180, boxH: 144, anchorX: 112, anchorY: 120, frames: [0, 1, 2] },
};

interface SmallTree { asset: string; tone: ReturnType<typeof paintedTreeTone>; snow: boolean }

/** 一处树位画成一小丛：几棵，散开的半径（ZOOM 9 像素）。半径小于离路、离水的净空，不会画到路上、水里 */
const SMALL_CLUMP_MIN = 3;
const SMALL_CLUMP_MAX = 5;
const SMALL_CLUMP_RX = 9;
const SMALL_CLUMP_RY = 6;

/**
 * 一棵树的采样结果。
 * 🔴 只存**经纬度**，不存屏幕坐标、不存 Image 引用：
 *    屏幕坐标一旦固化，地图平移时树就相对地形滑动（「军团一动树也动」）；
 *    Image 引用固化则会绕过按字节预算的贴图缓存淘汰。两者都在 paint() 里现取。
 */
interface TreeDrawCommand {
    lat: number;
    lng: number;
    /** 每棵树固定的高度抖动系数（保证平移/缩放时同一棵树大小稳定） */
    jitter: number;
    asset: string;
    /** 下一季的树种（季末交叉淡出用；与 asset 相同表示这棵不换装） */
    assetNext: string;
    /** 稳定分配的健康形态变体索引 */
    variant: number;
    /** 写实山林地貌开着时画的小树（本季、下一季）：树种取无雪形态，积雪靠染白，与地面铺的树一致 */
    small: SmallTree;
    smallNext: SmallTree;
    /** 是否属于成团密林的主树节点 */
    inGrove?: boolean;
    /** SAMPLE_ZOOM 下的世界像素坐标（采样时算一次，paint 不再逐树 latLngToLayerPoint） */
    wx: number;
    wy: number;
    /** 树位键（经纬度 5 位小数），paint 里「上一次画成的贴图」备忘用，采样时算一次 */
    posKey: string;
}

/** 战略地图树贴图缓存：树名 → preview.png（DE 单棵成品图，第 0 帧） */
const TREE_IMG = new Map<string, HTMLImageElement>();
const TREE_IMG_FAILED = new Set<string>();

/** 战略地图多变体精灵图缓存：树名 → frames.png */
const TREE_FRAMES_IMG = new Map<string, HTMLImageElement>();
const TREE_FRAMES_FAILED = new Set<string>();

/**
 * 🔴 [2026-09-19 主人报「樱花树过季就消失了」] 每棵树「上一帧真正画成功的贴图」备忘：
 *   换季那一瞬若本季/下一季两张都还没解码完，drawTreeAsset 会**一张都画不出来**（静默 return）
 *   → 屏幕上就是「樱花淡没了、绿树没来」。这里按树位（经纬度 5 位小数）记住上一次画成的图，
 *   两张都不行时拿它顶上：宁可晚一帧换季，也绝不出现一棵空树。
 */
const LAST_DRAWN_ASSET = new Map<string, string>();
const LAST_DRAWN_MAX = 6000;

function treeImage(asset: string, onReady: () => void): HTMLImageElement | null {
    if (TREE_IMG_FAILED.has(asset)) return null;
    const hit = TREE_IMG.get(asset);
    if (hit) return hit.complete && hit.naturalWidth > 0 ? hit : null;
    const img = new Image();
    img.onload = () => onReady();
    img.onerror = () => { TREE_IMG.delete(asset); TREE_IMG_FAILED.add(asset); };
    img.src = `/SUCAI_NATURE/${asset}/preview.png`;
    TREE_IMG.set(asset, img);
    return null;
}

function treeFramesImage(asset: string, onReady: () => void): HTMLImageElement | null {
    if (TREE_FRAMES_FAILED.has(asset)) return null;
    const hit = TREE_FRAMES_IMG.get(asset);
    if (hit) return hit.complete && hit.naturalWidth > 0 ? hit : null;
    const img = new Image();
    img.onload = () => onReady();
    img.onerror = () => { TREE_FRAMES_IMG.delete(asset); TREE_FRAMES_FAILED.add(asset); };
    img.src = `/SUCAI_NATURE/${asset}/frames.png`;
    TREE_FRAMES_IMG.set(asset, img);
    return null;
}

/** 检查某树资产是否已在内存中解码完毕 */
function isTreeAssetReady(asset: string): boolean {
    const meta = TREE_METAS[asset];
    if (meta) {
        const frames = TREE_FRAMES_IMG.get(asset);
        if (frames && frames.complete && frames.naturalWidth > 0) return true;
        // 🔴 若该树种第 0 帧被剔除（如 PINE / SNOW_PINE 的 preview.png 是第 0 帧枯木棍），必须等待 frames.png 就绪
        if (!meta.frames.includes(0)) return false;
        const prev = TREE_IMG.get(asset);
        if (prev && prev.complete && prev.naturalWidth > 0) return true;
        return false;
    }
    const im = TREE_IMG.get(asset);
    return !!(im && im.complete && im.naturalWidth > 0);
}

/**
 * 🔴 [2026-09-19 主人令「全面修复」] 撤掉「启动全量预载」。
 *
 * 上一版在构造时调 `preloadAllTreeAssets()`，把 TREE_METAS 里 43 种树 × (preview.png + frames.png)
 * 一次全拉 —— 实测 **86 个文件、13.1 MB**（最肥 RAINFOREST 1.25MB / BAOBAB 1MB / AUTUMN_OAK 0.96MB），
 * 与主人自己的性能铁律冲突（`docs/03-runtime/perf-doctor.md` 把「开机预载」列为已知病灶；
 * 军团那次的教训是全量预载 300+ 单位 → 实测 600 次长任务 / 160 秒）。
 *
 * 而且它是**冗余**的：
 *   1. 采样循环（`renderInner`）对每棵采到的树都会把「本季 asset + 下一季 assetNext」两张
 *      一起预热 —— 屏幕上画得出来的树，本来就提前一整季把下一季贴图拿到手；
 *   2. 真正确保「换季不消失」的是 `paint()` 里那道判断：**两张都解码就绪才允许交叉淡化，
 *      否则整棵满额画老树**。
 * 故只保留「按采样预热 + 就绪才淡化」，不再开机全量拉图。
 */

if (import.meta.env.DEV) {
    perfDoctor.registerCache({
        name: 'VegetationLayer:TREE_IMG(战略树贴图)',
        where: 'src/map/VegetationLayer.ts:TREE_IMG',
        entries: () => TREE_IMG.size,
        bytes: () => {
            let b = 0;
            for (const im of TREE_IMG.values()) b += (im.naturalWidth || 0) * (im.naturalHeight || 0) * 4;
            return b;
        },
        limitKind: 'count',
        limitValue: 133,
    });
}

function hash(x: number, y: number, salt = 0): number {
    const n = Math.sin(x * 12.9898 + y * 78.233 + salt * 37.719) * 43758.5453123;
    return n - Math.floor(n);
}

const BASE_FOREST_TILES = new Set([
    'for',
    'fo2',
    'underbrush_leaves',
    'snf',
]);

/** 🔴 绝对禁止长树的地表材质：沙漠沙丘、流沙、干涸盐壳、戈壁砾石、高山裸岩与冰雪 */
const NON_VEGETATION_TILES = new Set([
    'pal',             // 砂质沙漠（塔克拉玛干、撒哈拉等流动沙丘）
    'qs',              // 沙漠流沙（腹地沙丘）
    'pal1',            // 裂开沙漠 / 干涸盐壳（罗布泊、艾丁湖）
    'ds5',             // 戈壁沙漠（砾石戈壁滩）
    'des',             // 极旱荒漠泥地
    'gravel_default',  // 高山高寒砾石 / 流石滩
    'rck',             // 陡峻山地裸岩 / 刃脊
    'sno',             // 积雪雪原
    'sn2',             // 松软深雪
    'snd',             // 雪地地基
    'ice',             // 冰川冰原
]);

/**
 * 基于经纬度的多频连续世界坐标密度场 (0..1)
 * 纯数学函数，无任何随机状态，保证相同经纬度在任何时候、任何缩放级别下输出绝对恒定
 */
function forestNoise(lat: number, lng: number): number {
    // 低频宏观轮廓 (~1.5度波长，约150km，塑造大尺度林区连绵与开阔原野)
    const n1 = Math.sin(lat * 0.85 + lng * 0.62) * Math.cos(lat * 0.71 - lng * 0.79);
    // 中频林缘凹凸与林隙 (~0.35度波长，约35km，塑造有机自然林缘、山谷林隙)
    const n2 = Math.sin(lat * 3.21 - lng * 2.85) * Math.cos(lat * 2.67 + lng * 3.43);
    // 高频林缘毛边与散树 (~0.08度波长，约8km，形成自然的稀疏林缘过渡)
    const n3 = Math.sin(lat * 11.45 + lng * 13.27) * Math.cos(lat * 14.12 - lng * 9.87);

    return 0.5 + 0.30 * n1 + 0.14 * n2 + 0.06 * n3;
}

const RESOLVE_FOREST_BIOMES = new Set([1, 2, 3, 4, 5, 6, 12, 14]);

/** 丝路绿洲、西域/河西、中亚河中、波斯、两河、尼罗河与马格里布绿洲据点建筑风格 */
const OASIS_STYLES = new Set([
    'WESTERN', 'CENTRAL_ASIA', 'SASANIAN', 'PERSIAN', 'ORIE', 'EGYPT', 'BABYLON', 'BERBER',
]);

/**
 * 精准地理生境补充判定（2026-10-30 主人令）：
 * 在严守「华北/关中/汾河等农耕大平原不乱长树、流动沙海/戈壁腹地不长树」的前提下，精准还原四大历史生态植被带：
 *   1. 西北与塞北高山森林绿岛（天山北麓雪岭云杉、祁连山青海云杉、阴山/贺兰山松桦林、阿尔泰/杭爱/肯特山泰加林）；
 *   2. 藏东南与雅鲁藏布江中游河谷（海拔 < 3850m）的巨柏林（CYPRESS）；
 *   3. 古典地中海、黎巴嫩雪松山地、阿特拉斯山脉与扎格罗斯/厄尔布尔士山地林（OLIVE / ITALIAN_PINE / CYPRESS / OAK）；
 *   4. 非洲萨赫勒/东非/德干稀树草原疏林（ACACIA / BAOBAB）、也门索科特拉龙血树（DRAGON_TREE）及丝路/大河绿洲红柳椰枣林（BUSH_TREE_A / PALM）。
 */
export function resolveSpecialEcoVegetation(
    lat: number,
    lng: number,
    elev: number | null,
    tile: string,
    forestBiome: number,
    canopyDensity: number,
    noiseVal: number,
    oasisCityBoost: number,
): { weight: number; effectiveTile: string } {
    // 流动流沙、干涸盐壳、常年冰雪与荒漠群系（非绿洲）一票否决
    if (tile === 'qs' || tile === 'pal1' || tile === 'sno' || tile === 'sn2' || tile === 'snd' || tile === 'ice' || tile === 'ic3') {
        return { weight: 0, effectiveTile: tile };
    }
    if (forestBiome === 13 && oasisCityBoost <= 0) {
        return { weight: 0, effectiveTile: tile };
    }

    const clusterFactor = noiseVal >= 0.24 ? Math.min(1, 0.36 + (noiseVal - 0.24) * 1.05) : 0;

    // ① 丝路绿洲据点外围 & 尼罗河/两河冲积绿洲林带（红柳/梭梭灌丛 BUSH_TREE_A 与椰枣棕榈 PALM）
    //    仅对非森林群系（forestBiome === 0 或 13）的干旱底图生效，避免把黎巴嫩山/阿特拉斯山（forestBiome 12）变成沙漠棕榈
    const isAridOasisTile = (forestBiome === 0 || forestBiome === 13) &&
        (tile === 'pal' || tile === 'des' || tile === 'ds2' || tile === 'ds5' || tile === 'gr7' || tile === 'gr3' || tile === 'gr2');
    const isNileOrMesopotamiaOasis = (
        (lat >= 24.0 && lat <= 31.5 && lng >= 29.8 && lng <= 32.6 && (tile === 'ds2' || tile === 'gr2' || tile === 'gr3' || tile === 'des')) ||
        (lat >= 30.0 && lat <= 35.5 && lng >= 43.2 && lng <= 48.5 && (tile === 'ds2' || tile === 'gr2' || tile === 'gr3'))
    ) && (elev === null || elev < 220) && noiseVal >= 0.54;
    if ((oasisCityBoost > 0 && isAridOasisTile) || isNileOrMesopotamiaOasis) {
        const w = Math.max(oasisCityBoost, isNileOrMesopotamiaOasis ? 0.16 + (noiseVal - 0.54) * 0.25 : 0);
        if (w >= 0.12) {
            const isTemperateSilkRoad = lat >= 35.5 && lng >= 45.0 && lng <= 115.0;
            return {
                weight: w,
                effectiveTile: isTemperateSilkRoad ? 'ds5' : 'des',
            };
        }
    }

    if (clusterFactor <= 0) return { weight: 0, effectiveTile: tile };

    // ② 西北与塞北四大高山森林绿岛（严格限山腰林带海拔或 RESOLVE 针叶林群系，盆地戈壁与沙海不长树）
    // 2a. 天山北麓与伊犁河谷雪岭云杉林带（41.8°~44.8°N, 78.5°~94.5°E）
    if (lat >= 41.8 && lat <= 44.8 && lng >= 78.5 && lng <= 94.5 && tile !== 'pal' && tile !== 'des') {
        if (forestBiome === 5 || (elev !== null && elev >= 1400 && elev <= 2850)) {
            const w = (0.42 + 0.25 * Math.min(1, canopyDensity / 18)) * clusterFactor;
            return { weight: w, effectiveTile: 'underbrush_leaves' };
        }
    }
    // 2b. 祁连山北麓与焉支山青海云杉/圆柏水源林（37.0°~39.6°N, 97.5°~103.2°E）
    if (lat >= 37.0 && lat <= 39.6 && lng >= 97.5 && lng <= 103.2 && tile !== 'pal' && tile !== 'des') {
        if (forestBiome === 5 || (elev !== null && elev >= 2050 && elev <= 3450)) {
            const w = (0.44 + 0.22 * Math.min(1, canopyDensity / 12)) * clusterFactor;
            return { weight: w, effectiveTile: 'underbrush_leaves' };
        }
    }
    // 2c. 阴山山脉（大青山/乌拉山）与贺兰山松桦林带
    const isYinshan = lat >= 40.45 && lat <= 41.45 && lng >= 108.2 && lng <= 112.5 && (forestBiome === 5 || (elev !== null && elev >= 1280 && elev <= 2350));
    const isHelanshan = lat >= 38.3 && lat <= 39.35 && lng >= 105.55 && lng <= 106.4 && (forestBiome === 5 || (elev !== null && elev >= 1400 && elev <= 2950));
    if ((isYinshan || isHelanshan) && tile !== 'pal' && tile !== 'des') {
        const w = 0.44 * clusterFactor;
        return { weight: w, effectiveTile: 'underbrush_leaves' };
    }
    // 2d. 阿尔泰山、杭爱山、肯特山（不儿罕合勒敦山）泰加针叶与白桦林带（46.2°~51.8°N, 85.0°~112.5°E）
    if (lat >= 46.2 && lat <= 51.8 && lng >= 85.0 && lng <= 112.5 && tile !== 'pal' && tile !== 'des') {
        if (forestBiome === 5 || forestBiome === 6 || (elev !== null && elev >= 1400 && elev <= 2450 && tile === 'gr7')) {
            const w = (0.38 + 0.35 * Math.min(1, canopyDensity / 30)) * clusterFactor;
            return { weight: w, effectiveTile: 'underbrush_leaves' };
        }
    }

    // ③ 藏东南（林芝）与雅鲁藏布江中游河谷巨柏林（CYPRESS，严格限河谷海拔 < 3850m，藏北高寒羌塘高原不长树）
    if (lat >= 27.5 && lat <= 31.8 && lng >= 88.0 && lng <= 98.8) {
        const inValleyElev = elev === null ? (forestBiome === 4 || forestBiome === 5) : (elev >= 1600 && elev <= 3850);
        if (inValleyElev && ((forestBiome === 4 || forestBiome === 5) || ((tile === 'gravel_default' || tile === 'ds2' || tile === 'gr3') && noiseVal >= 0.45))) {
            const w = (forestBiome === 4 || forestBiome === 5 ? 0.42 + 0.35 * Math.min(1, canopyDensity / 40) : 0.34) * clusterFactor;
            return { weight: w, effectiveTile: 'gravel_default' };
        }
    }

    // ④ 古典地中海、黎巴嫩雪松山地、阿特拉斯山脉与扎格罗斯/厄尔布尔士山地林
    // 4a. 地中海森林与灌木林群系（forestBiome === 12：黎凡特/黎巴嫩、阿特拉斯山脉、希腊/意大利/伊比利亚）
    if (forestBiome === 12 && tile !== 'pal' && tile !== 'des') {
        const isLebanon = lat >= 33.0 && lat <= 36.8 && lng >= 35.1 && lng <= 37.2;
        const isAtlas = lat >= 32.0 && lat <= 37.0 && lng >= -8.0 && lng <= 10.5;
        // 🔴 [2026-10-31 战略地图素材规划] 郁闭度 <22 的是开阔台地/农田/干草原（梅塞塔高原、希腊/意大利平原等），
        //    与通用林区口径一致，不长树；原 >=3 的宽门槛把整个地中海铺满了树。黎巴嫩雪松山、阿特拉斯山地的专条保留。
        const mediterraneanForest = canopyDensity >= 22 || isLebanon || (isAtlas && (elev === null || elev >= 500));
        if (mediterraneanForest) {
            const w = (0.34 + 0.44 * Math.min(1, canopyDensity / 28)) * clusterFactor;
            const effTile = isLebanon && (elev === null || elev >= 550)
                ? 'rck'
                : (tile === 'ds5' || tile === 'gravel_default' ? 'gr7' : tile);
            return { weight: w, effectiveTile: effTile };
        }
    }
    // 4b. 扎格罗斯山脉、厄尔布尔士山脉与小亚细亚山地栎林/阔叶林（30°~40°N, 30°~56°E）
    if (lat >= 30.0 && lat <= 40.0 && lng >= 30.0 && lng <= 56.0 && (forestBiome === 4 || forestBiome === 5) && tile !== 'pal' && tile !== 'des') {
        // 🔴 [2026-10-31] 原「郁闭度 >=1 或海拔 850~2650m」把整个安纳托利亚/伊朗高原铺满；改为真林区（>=22），
        //    或山地林带海拔内且确有疏林（>=8，扎格罗斯栎疏林）。
        if (canopyDensity >= 22 || (canopyDensity >= 8 && elev !== null && elev >= 850 && elev <= 2650)) {
            const w = (0.35 + 0.42 * Math.min(1, canopyDensity / 28)) * clusterFactor;
            const effTile = tile === 'ds5' || tile === 'gravel_default' ? 'gr7' : tile;
            return { weight: w, effectiveTile: effTile };
        }
    }

    // ⑤ 热带/亚热带稀树草原疏林（Savanna：萨赫勒/东非金合欢 ACACIA & 猴面包树 BAOBAB、也门/索科特拉龙血树 DRAGON_TREE、德干高原）
    const isYemenSocotra = lat >= 12.0 && lat <= 17.8 && lng >= 42.5 && lng <= 55.0;
    if (isYemenSocotra && (tile === 'gr5' || tile === 'rck' || tile === 'ds5') && noiseVal >= 0.44) {
        const w = 0.22 + (noiseVal - 0.44) * 0.35;
        return { weight: w, effectiveTile: 'gr5' };
    }
    const isAfricaSavanna = lat >= -24.0 && lat <= 15.8 && lng >= -17.5 && lng <= 51.0;
    const isDeccanSavanna = lat >= 9.5 && lat <= 23.5 && lng >= 72.5 && lng <= 82.5;
    if (
        (isAfricaSavanna || isDeccanSavanna) &&
        (tile === 'gr5' || tile === 'gr7' || tile === 'gr3' || tile === 'ds4' || tile === 'ds2') &&
        noiseVal >= 0.55
    ) {
        // 稀树草原只取噪声峰顶（约 18% 格点）生成 2 棵装疏林簇，82% 面积保持开阔萨凡纳草地
        // 德干高原传 'gr3' 以精确命中 REGION_TREES 的德干金合欢（ACACIA）规则
        const w = 0.16 + (noiseVal - 0.55) * 0.28;
        return { weight: w, effectiveTile: isDeccanSavanna ? 'gr3' : 'gr5' };
    }

    // ⑥ 喜马拉雅与山前冲积扇山麓过渡带（南亚特莱林缘 Terai / Piedmont Transition：26.0°~34.5°N, 71.0°~94.0°E）
    //    连接喜马拉雅高山深林与旁遮普/恒河农耕平原，海拔 150m~420m 的冲积山麓扇带，以疏林散树簇呈现自然生态过渡，消除一刀切断崖秃光感
    if (lat >= 26.0 && lat <= 34.5 && lng >= 71.0 && lng <= 94.0 && tile !== 'pal' && tile !== 'des' && tile !== 'qs') {
        if (elev !== null && elev >= 150 && elev <= 420 && noiseVal >= 0.46) {
            const w = (0.20 + (noiseVal - 0.46) * 0.32) * clusterFactor;
            return { weight: w, effectiveTile: lng < 78 ? 'gr2' : 'gr3' };
        }
    }

    return { weight: 0, effectiveTile: tile };
}

function isStrategicForestArea(biome: number, tile: string, elevation: number, lat: number): boolean {
    // 荒漠、流沙、盐壳、高山裸岩与冰雪一票否决
    if (NON_VEGETATION_TILES.has(tile)) return false;
    if (biome === 13) return false;
    // 真实森林群系（RESOLVE 2017: 1, 2, 3, 4, 5, 6, 12, 14）
    if (RESOLVE_FOREST_BIOMES.has(biome)) return true;
    // 地表材质标注森林
    if (BASE_FOREST_TILES.has(tile)) return true;
    return false;
}

function forestClusterWeight(
    biome: number,
    tile: string,
    canopyDensity: number,
    noiseVal: number,
    /** 森林模型给的实际森林程度（潜在植被 × 史实开垦）；null = 掩膜未载入，走旧的卫星树冠逻辑 */
    forestCover: number | null = null,
    elev: number | null = null,
): number {
    if (NON_VEGETATION_TILES.has(tile) || biome === 13) return 0;

    const isForestTile = BASE_FOREST_TILES.has(tile);
    // 黄土高原（tile === 'ds2'）天然海拔 900~1800m：只有真正具有树冠郁闭（canopy >= 22）或陇山/六盘山/吕梁山高脊（elev >= 1750m）才算山林；
    // 其余黄土梁峁塬面完全留白（不撒零碎小树丛，仅靠河岸护岸林带点缀）。
    const isLoessTableland = tile === 'ds2' && canopyDensity < 22 && (elev === null || elev < 1750);
    const isMountainOrHill = !isLoessTableland && elev !== null && elev >= 165;
    const hasRealCanopy = canopyDensity >= 20 || isForestTile || (forestCover !== null && forestCover >= 0.68 && canopyDensity >= 12);

    // 🔴 2026-11-01 ~ 2026-11-02 专业战略地图「大片深林连冠成海 + 河流道路劈开林海 + 林缘几棵散树成簇 + 亮出高山脊骨」口径：
    //    1. 森林模型 < 0.40 的历史农垦区、黄土高原梁峁塬面（isLoessTableland）、无郁闭度的开阔平川全部留白；
    //    2. 著名大片原始森林（亚马孙雨林、刚果雨林、东南亚雨林、西伯利亚/北欧泰加林、东北大小兴安岭、黑森林/比亚沃维耶扎等：
    //       canopy >= 65 且 forestCover >= 0.68，或热带雨林/泰加林 forestCover >= 0.72 且 canopy >= 42）放宽 noiseGate 至 0.20，
    //       铺出连绵壮阔的林海，再由矢量河流网与战略道路自然切分成块；
    //    3. 高陡山脊线（elev >= 1950m 且非高郁闭深林）自动留白露石，让秦岭、太行、陇山等主脊线的岩石褶皱与阴阳坡光影完整亮出；
    //    4. 林缘外圈（noiseGate - 0.07 <= noiseVal < noiseGate）保留 1~2 株零星树簇，形成「几棵树聚在一起」的自然林缘过渡。
    if (forestCover !== null) {
        if (forestCover < FOREST_COVER_THRESHOLD) return 0;
        if (isLoessTableland) return 0;
        if (!isMountainOrHill && !hasRealCanopy) return 0;

        // 高山裸岩主脊线留白：海拔 >= 1950m 且无强卫星树冠（canopy < 32）的陡脊直接露石
        if (elev !== null && elev >= 1950 && canopyDensity < 32) return 0;

        const isPrimevalMegaForest =
            (canopyDensity >= 65 && forestCover >= 0.68) ||
            ((biome === 1 || biome === 6) && forestCover >= 0.72 && canopyDensity >= 42);
        const isLargeContinuousForest =
            isPrimevalMegaForest ||
            (canopyDensity >= 45 && forestCover >= 0.58) ||
            isForestTile;

        const ridgePenalty = elev !== null && elev > 1300
            ? Math.min(0.16, ((elev - 1300) / 800) * 0.14)
            : 0;
        const baseNoiseGate = isPrimevalMegaForest
            ? 0.20
            : isLargeContinuousForest
                ? 0.30
                : canopyDensity >= 28
                    ? 0.42
                    : 0.50;
        const noiseGate = Math.min(0.68, baseNoiseGate + ridgePenalty);
        // 林缘外圈 0.07 带宽：生成 1~2 棵抱团的散树簇（几棵树在一起），避免大片森林边缘像刀切一样齐整
        const fringeGate = Math.max(0.12, noiseGate - 0.07);
        if (noiseVal < fringeGate) return 0;
        if (noiseVal < noiseGate) {
            const fringeT = (noiseVal - fringeGate) / Math.max(0.01, noiseGate - fringeGate);
            return 0.19 + 0.10 * fringeT;
        }

        const norm = Math.min(1, (forestCover - FOREST_COVER_THRESHOLD) / (1 - FOREST_COVER_THRESHOLD));
        const canopyBoost = Math.min(0.24, canopyDensity / 200);
        const clusterSpan = (noiseVal - noiseGate) / Math.max(0.15, 1 - noiseGate);
        const coreFloor = isPrimevalMegaForest ? 0.42 : (isLargeContinuousForest ? 0.34 : 0.28);
        return Math.min(1, (coreFloor + 0.44 * norm + canopyBoost) * (0.58 + 0.42 * clusterSpan));
    }

    const isForestBiome = RESOLVE_FOREST_BIOMES.has(biome);
    if (!isForestBiome && !isForestTile) return 0;
    if (isLoessTableland) return 0;

    let baseWeight = 0;
    if (isForestTile) {
        const canopy = Math.max(0, Math.min(1, canopyDensity / 100));
        baseWeight = Math.max(0.35, canopy);
    } else if (isForestBiome) {
        if (canopyDensity < 20 && !isMountainOrHill) return 0;
        const norm = Math.min(1.0, Math.max(0.15, (canopyDensity - 15) / 55));
        baseWeight = 0.26 + 0.54 * norm;
    }

    const fallbackGate = canopyDensity >= 65 ? 0.22 : (canopyDensity >= 45 ? 0.32 : 0.46);
    if (noiseVal < fallbackGate) return 0;
    const clusterFactor = 0.55 + 0.45 * ((noiseVal - fallbackGate) / (1 - fallbackGate));

    return baseWeight * clusterFactor;
}

function currentGameYear(): number | null {
    const g = (window as any).game;
    if (getGameMode() === 'melee' || g?.cityManager?.getIsEditorMode?.() === true) return null;
    const y = g?.timeSystem?.getYear?.();
    return typeof y === 'number' && Number.isFinite(y) ? y : 0;
}

function displaySeason(): number {
    const season = (window as any).game?.timeSystem?.getDisplaySeason?.();
    return typeof season === 'number' && season >= 0 && season <= 3 ? season : 0;
}

/** 换季键＝画面当季×4＋渐变目标季：跳季渐变开始／结束时都会变，触发按新的「当季→目标季」重采样树种 */
function currentGameSeason(): number {
    return displaySeason() * 4 + nextTreeSeason(displaySeason() as TreeSeason);
}

/** 🔴 [2026-09-11 主人定「4 季节，每个季节一张图」] 树种与游戏四季 **1:1**：春0 夏1 秋2 冬3。
 *  改前是"春夏共用一态"的三态映射 → 樱花/桃花整个夏天都开着（日本更是全年樱花）。 */
function currentTreeSeason(): TreeSeason {
    return displaySeason() as TreeSeason;
}

/** 渐变目标季：平时＝下一季（春→夏→秋→冬→春），跳季渐变中＝新季 */
function nextTreeSeason(s: TreeSeason): TreeSeason {
    const n = (window as any).game?.timeSystem?.getDisplayNextSeason?.();
    return (typeof n === 'number' && n >= 0 && n <= 3 ? n : (s + 1) % 4) as TreeSeason;
}

/** 0 = 不混合；>0 = 下一季占的全局基准权重 */
/**
 * 季末交叉淡出窗口：**按秒算，不按季长比例算**。
 *
 * 🔴 [2026-09-11 主人报「植被渐变不对，变着变着就消失了。游戏中是有季节的 15 秒一个季节，你对应了吗」]
 *   原实现 `SEASON_BLEND_WINDOW = 0.45`（**季长的 45%**）→ 按 `GameConfig.TIME.SEASON_DURATION = 15`
 *   （15 游戏秒/季）折算就是 **6.75 秒**都在渐变 —— 将近一半时间树都是半透明的，
 *   再叠加交叉淡出自身的透明度塌陷，视觉上就是"淡着淡着没了"。
 *   改为读 `TimeSystem.getTimeToNextSeason()`（剩余**游戏秒**）：每季 15 秒，前 10 秒稳态展示当季风貌，
 *   季末最后 **5 秒**平滑渐变进入下一季（与 `HillshadeLayer` 地形覆雪、`CityLifeAmbientLayer` 据点民生层严格统一）。
 */
const SEASON_BLEND_SECONDS = 5.0;

/**
 * 淡出进度 0..1。
 * @param offsetSec 该树自己的错峰延迟（0~0.6 秒）：整片林依次换装，不是齐刷一变。
 */
function seasonBlend(offsetSec = 0): number {
    const remain = (window as any).game?.timeSystem?.getDisplayTimeToNextSeason?.();
    if (typeof remain !== 'number') return 0;
    const span = Math.max(0.25, SEASON_BLEND_SECONDS - offsetSec);
    const elapsed = SEASON_BLEND_SECONDS - Math.max(0, remain) - offsetSec;   // 已进入窗口多少秒
    if (elapsed <= 0) return 0;
    const t = Math.min(1, elapsed / span);
    // smoothstep：起手收尾都柔，换季那一刻恰好收敛到 1
    return Math.min(1, Math.max(0, t * t * (3 - 2 * t)));
}

function hueClass(asset: string): 'conifer' | 'broadleaf' | 'arid' | 'dead' {
    if (/PINE|CYPRESS|SPRUCE|SNOW_|BAMBOO|CEDAR/i.test(asset)) return 'conifer';
    if (/PALM|ACACIA|BAOBAB|OLIVE|DRAGON_TREE/i.test(asset)) return 'arid';
    if (/DEAD_TREE|BIRCH_WINTER|SCENARIO_TREE_I|SCENARIO_TREE_F/i.test(asset)) return 'dead';
    return 'broadleaf';
}

const PATCH_COLOR: Record<'conifer' | 'broadleaf' | 'arid' | 'dead', [number, number, number]> = {
    conifer:   [36, 86, 52],
    broadleaf: [72, 110, 52],
    arid:      [130, 128, 58],
    dead:      [112, 104, 90],
};
const PATCH_COLOR_AUTUMN: Record<'conifer' | 'broadleaf' | 'arid' | 'dead', [number, number, number]> = {
    conifer:   [88, 104, 52],
    broadleaf: [168, 108, 42],
    arid:      [150, 128, 58],
    dead:      [136, 116, 92],
};
const PATCH_COLOR_WINTER: Record<'conifer' | 'broadleaf' | 'arid' | 'dead', [number, number, number]> = {
    conifer:   [118, 138, 122],
    broadleaf: [176, 172, 160],
    arid:      [160, 154, 138],
    dead:      [150, 140, 124],
};

function colorFor(asset: string, season: TreeSeason): [number, number, number] {
    const c = hueClass(asset);
    if (season === 2) return PATCH_COLOR_AUTUMN[c];   // 秋
    if (season === 3) return PATCH_COLOR_WINTER[c];   // 冬
    return PATCH_COLOR[c];                            // 春 / 夏
}

/**
 * 真实自然地理林线（树木生长的高程上限，米）：
 * 超出林线为高寒草甸、流石滩、冰川与裸岩，树木无法成活。
 * - 青藏高原/喜马拉雅：4000m~4200m
 * - 阿尔卑斯山/中欧高地（纬度 44°~54°）：2150m
 * - 低纬度高山：3600m~3800m
 * - 高纬度寒温带：1200m~1500m
 */

const TREE_GRID_STEP = 46;
/** 采样窗对齐粒度（格距整数倍）：跟拍平移每走这么远才整层重采样一次 */
const RESAMPLE_CHUNK_PX = TREE_GRID_STEP * 4;
/** 换季渐变期 paint 的最短间隔（≈30fps）：原来每帧整层重画 5000 棵树×2 */
// 🔴 [2026-11-09 查掉帧] 33 → 66（≈15fps）：每季 15 秒里末 5 秒都在渐变（占全部时间 1/3），
//    期间整层 3000+ 棵树每秒重画 30 次、每次约 10ms（Edge 欧洲林区 30 秒内 248 次重画里 159 次来自这里）。
//    每帧算出的透明度不变，只是刷新密度减半：5 秒淡变每步约 2% 透明度。嫌不顺改回 33 即可（画面由主人判）。
const BLEND_PAINT_MIN_INTERVAL_MS = 66;
/** 镜头停稳多久后才允许换季渐变重画（ms）。移动中暂停淡化，避免跟拍时整层 paint 抢帧。 */
const BLEND_PAINT_SETTLE_MS = 200;
/** 单次重建最多保留的树数（兼顾密林连冠咬合与大视口 60FPS 拖动流畅度） */
const MAX_TREES_PER_RENDER = 5000;
/** 采样格缓存上限（格数）：一屏 2560×1440 约 3000~6000 格，留几屏余量 */
const CELL_CACHE_MAX = 30000;

/** 四季 DE 风格林下阴翳基底离屏缓存（春0 夏1 秋2 冬3） */
const UNDERBRUSH_CANVAS: (HTMLCanvasElement | null)[] = [null, null, null, null];

function getUnderbrushSprite(season: TreeSeason): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const s = season >= 0 && season <= 3 ? season : 0;
    if (UNDERBRUSH_CANVAS[s]) return UNDERBRUSH_CANVAS[s];
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 36;
    const cx = c.getContext('2d');
    if (cx) {
        // DE 林下柔光底色：仅在成团密林中心轻铺一层温润苔草/落叶底韵，视觉缝合相邻树冠间隙，绝不压脏浅色荒原/沙地地表
        const colors = [
            'rgba(36, 56, 26, 0.22)', // 春：温润草绿
            'rgba(28, 48, 22, 0.24)', // 夏：深翠林荫
            'rgba(60, 48, 24, 0.20)', // 秋：暖金落叶
            'rgba(44, 50, 40, 0.14)', // 冬：清透微影
        ];
        const color = colors[s];
        const grad = cx.createRadialGradient(32, 18, 2, 32, 18, 30);
        grad.addColorStop(0, color);
        grad.addColorStop(0.55, color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        cx.fillStyle = grad;
        cx.beginPath();
        cx.ellipse(32, 18, 30, 16, 0, 0, Math.PI * 2);
        cx.fill();
    }
    UNDERBRUSH_CANVAS[s] = c;
    return c;
}

export class VegetationLayer {
    private readonly map: L.Map;
    private readonly canvas: HTMLCanvasElement;
    private readonly ctx: CanvasRenderingContext2D;
    private visible = false;
    private renderTimer: number | null = null;
    private lastRenderKey = '';
    private lastRenderAt = 0;
    private retryKey = '';
    private retryCount = 0;
    private retryTimer: number | null = null;

    private terrainReadyTimer: number | null = null;
    private ctxBounds: L.LatLngBounds | null = null;
    private ctxYear: number | null = Number.NaN;
    private ctxEpoch = -1;
    private cachedVisibleCities: Array<{ lat: number; lng: number; wx: number; wy: number; isForestHunting: boolean; isOasisCity: boolean }> = [];
    private cachedRoadBuckets = new Map<string, Array<[number, number, number, number]>>();
    private cachedRiverBuckets = new Map<string, Array<[number, number, number, number]>>();
    /** 画布当前锚定的整数 Layer 坐标左上角，以及锚定时的整数 panePos */
    private canvasTopLeft: L.Point = L.point(0, 0);
    private paintedPaneX = Number.NaN;
    private paintedPaneY = Number.NaN;
    private paintedZoom = Number.NaN;

    private getMapPanePos(): L.Point {
        return (this.map as unknown as { _getMapPanePos(): L.Point })._getMapPanePos();
    }

    /** 将画布锚定在整数 Layer 像素坐标上，使每棵树的画布坐标 (dx, dy) 恒为整数，彻底消除亚像素重采样闪烁 */
    private syncCanvasPosition(): void {
        const panePos = this.getMapPanePos();
        const px = Math.round(panePos.x);
        const py = Math.round(panePos.y);
        this.paintedPaneX = px;
        this.paintedPaneY = py;
        this.paintedZoom = Math.floor(this.map.getZoom());
        this.canvasTopLeft = L.point(-px - CANVAS_PAD_PX, -py - CANVAS_PAD_PX);
        L.DomUtil.setPosition(this.canvas, this.canvasTopLeft);
    }

    private readonly onViewportChanged = () => { this.scheduleRender(); };
    private readonly onZoomChanged = () => { this.lastRenderKey = ''; this.paint(); this.scheduleRender(0); };
    private readonly onResize = () => { this.resize(); this.lastRenderKey = ''; this.scheduleRender(); };
    private readonly onCanvasFollow = () => {
        // 🔴 [2026-11-19] 记录最近一次镜头移动；换季渐变只在停稳后重画（见 rafLoop）。
        this.lastCameraMoveAt = performance.now();
        // 平移期间画布已在 mapPane 内随 GPU translate3d 与底图严丝合缝同步移动；
        // 仅当累计平移超出安全余量或缩放改变时才重锚定重绘，避免每帧 60FPS 重采样导致竹林/树木闪烁。
        const panePos = this.getMapPanePos();
        const zoom = Math.floor(this.map.getZoom());
        if (
            zoom !== this.paintedZoom ||
            !Number.isFinite(this.paintedPaneX) ||
            Math.abs(panePos.x - this.paintedPaneX) > CANVAS_REPAINT_DRIFT_PX ||
            Math.abs(panePos.y - this.paintedPaneY) > CANVAS_REPAINT_DRIFT_PX
        ) {
            this.paint();
        }
    };
    private readonly onTerrainReady = () => {
        // 🔴 [2026-11-02 主人报「玩家移动有点卡」] 跟拍行军时新瓦片一批批到，原来每批都把整层作废重采样
        //    （实测重采样里强制的占 16/19）。上一次采样若高程/水域全齐，新瓦片改变不了结果 → 不必重算。
        if (!this.lastRenderIncomplete) return;
        if (this.terrainReadyTimer !== null) return;
        // 合并窗 250 → 500ms：行军进新区时瓦片是一批批到的，合并成更少的几次重采样
        this.terrainReadyTimer = window.setTimeout(() => {
            this.terrainReadyTimer = null;
            this.lastRenderKey = '';
            this.scheduleRender(0);
        }, 500);
    };

    constructor(map: L.Map) {
        this.map = map;
        if (!map.getPane(PANE)) map.createPane(PANE);
        const pane = map.getPane(PANE)!;
        pane.style.zIndex = '565';
        pane.style.pointerEvents = 'none';

        this.canvas = document.createElement('canvas');
        this.canvas.className = 'strategic-vegetation leaflet-zoom-animated';
        this.canvas.style.pointerEvents = 'none';
        this.ctx = this.canvas.getContext('2d')!;
        pane.appendChild(this.canvas);

        map.on('moveend', this.onViewportChanged);
        map.on('zoomend', this.onZoomChanged);
        map.on('move', this.onCanvasFollow);
        map.on('resize', this.onResize);
        window.addEventListener('land-sea-tiles-updated', this.onTerrainReady);
        window.addEventListener('strategic-rivers-ready', () => {
            this.invalidateCells();
            this.scheduleRender();
        });
        // 道路编辑器开/关：道路可能被改过，林间走廊要按新路重算
        window.addEventListener('toggle-editor-road', () => {
            this.invalidateCells();
            this.scheduleRender();
        });
        this.resize();
        this.render();
        void loadStrategicForestMask().then((ready) => {
            if (!ready) return;
            this.invalidateCells();
            this.scheduleRender();
        });
        void loadLandUseMask().then((ready) => {
            if (!ready) return;
            this.invalidateCells();
            this.scheduleRender();
        });
        void loadWorldBaseData('/world/world-base.png').then((ready) => {
            if (!ready) return;
            this.invalidateCells();
            this.scheduleRender();
        });
        this.startSeasonBlendWatch();
    }

    /**
     * 写实山林地貌开着时，天然长林的地方由地面瓦片铺树（PaintedTerrain.ts），本层只管地面不画树的地方：
     * 绿洲、荒漠河岸、草原路边。画的也是同一套小树、同样大小（2026-12-28 主人「有的地方树大，有的地方树小」）。
     */
    private paintedForest = false;
    public setPaintedForest(enabled: boolean): void {
        if (this.paintedForest === enabled) return;
        this.paintedForest = enabled;
        this.invalidateCells();
        this.scheduleRender();
    }

    private atlasReady = false;
    private atlasPending = false;
    /** 小树图集没载到时去载，载到就补画；载失败的，下次重新采样时再试 */
    private ensureTreeAtlas(): void {
        if (this.atlasReady || this.atlasPending) return;
        this.atlasPending = true;
        void loadPaintedTreeAtlas().then((ok) => {
            this.atlasPending = false;
            this.atlasReady = ok;
            if (ok) this.paint();
        });
    }

    /** 每处树位画一小丛小树，大小、颜色与地面铺的树相同 */
    private paintSmallTrees(zoom: number, blend: number): void {
        if (!this.atlasReady) return;
        const ctx = this.ctx, { k } = treeStyle(zoom);
        const W = this.canvas.width, H = this.canvas.height;
        const zoomScale = this.map.getZoomScale(this.map.getZoom(), SAMPLE_ZOOM);
        const origin = this.map.getPixelOrigin();
        const left = origin.x + this.canvasTopLeft.x, top = origin.y + this.canvasTopLeft.y;
        const items: { x: number; y: number; h: number; fr: number; c: TreeDrawCommand; blend: number }[] = [];
        for (const c of this.trees) {
            const x = Math.round(c.wx * zoomScale) - left, y = Math.round(c.wy * zoomScale) - top;
            if (x < -60 || x > W + 60 || y < -60 || y > H + 60) continue;
            const b = blend > 0 && (c.small.asset !== c.smallNext.asset || c.small.tone !== c.smallNext.tone || c.small.snow !== c.smallNext.snow)
                ? seasonBlend(hash(c.lat, c.lng, 99) * 0.60) : 0;
            const n = SMALL_CLUMP_MIN + Math.floor(hash(c.wx, c.wy, 101) * (SMALL_CLUMP_MAX - SMALL_CLUMP_MIN + 1));
            for (let i = 0; i < n; i++) {
                const ang = hash(c.wx, c.wy, 110 + i) * Math.PI * 2, r = Math.sqrt(hash(c.wx, c.wy, 120 + i)) * k;
                items.push({
                    x: x + Math.round(Math.cos(ang) * r * SMALL_CLUMP_RX), y: y + Math.round(Math.sin(ang) * r * SMALL_CLUMP_RY),
                    h: paintedTreeHeight(hash(c.wx, c.wy, 130 + i), k), fr: Math.floor(hash(c.wx, c.wy, 140 + i) * 4), c, blend: b,
                });
            }
        }
        items.sort((a, b) => a.y - b.y || a.x - b.x);
        const draw = (t: SmallTree, it: { x: number; y: number; h: number; fr: number }, alpha: number): void => {
            if (alpha <= 0.002) return;
            const img = paintedTreeImage(t.asset, it.fr, it.h, t.tone, t.snow);
            if (!img) return;
            ctx.globalAlpha = alpha;
            ctx.drawImage(img, it.x - (img.width >> 1), it.y - img.height + 2);
        };
        for (const it of items) {
            if (it.blend <= 0) { draw(it.c.small, it, TREE_OPACITY); continue; }
            // 先画淡出的老树，再叠新树，两层合起来始终是 TREE_OPACITY
            const a1 = (1 - it.blend) * TREE_OPACITY;
            draw(it.c.small, it, a1);
            draw(it.c.smallNext, it, 1 - (1 - TREE_OPACITY) / (1 - a1));
        }
        ctx.globalAlpha = 1;
    }

    public setVisible(visible: boolean): void {
        this.visible = visible;
        this.canvas.style.display = visible ? 'block' : 'none';
        this.lastRenderKey = '';
        if (visible) this.scheduleRender();
        else this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    private resize(): void {
        const size = this.map.getSize();
        this.canvas.width = size.x + CANVAS_PAD_PX * 2;
        this.canvas.height = size.y + CANVAS_PAD_PX * 2;
        this.syncCanvasPosition();
    }

    /**
     * 季节渐变驱动：
     * - 低频轮询（200ms）检测换季与进入渐变窗口；
     * - 渐变期用 rAF 按 BLEND_PAINT_MIN_INTERVAL_MS 重画；
     * - 🔴 [2026-11-19] 镜头移动中不重画换季淡化，停稳 BLEND_PAINT_SETTLE_MS 后再淡；
     * - 渐变结束或非过渡期自动休眠。
     */
    private startSeasonBlendWatch(): void {
        if (this.seasonTimer !== null || this.rafId !== null) return;

        let isRafActive = false;
        let lastBlendPaintAt = 0;

        const rafLoop = () => {
            if (!this.visible) {
                isRafActive = false;
                this.rafId = null;
                return;
            }
            const gameSeason = currentGameSeason();
            if (this.sampledGameSeason !== gameSeason) {
                this.lastRenderKey = '';
                this.render(); // 换季翻转瞬间立即同步重绘，零延迟无缝接盘新季
                isRafActive = false;
                this.rafId = null;
                return;
            }
            const blend = seasonBlend();
            if (blend > 0) {
                const now = performance.now();
                const cameraSettled = now - this.lastCameraMoveAt >= BLEND_PAINT_SETTLE_MS;
                // 移动中暂停换季整层重画；停稳后按间隔补画当前淡化进度
                if (
                    cameraSettled
                    && now - lastBlendPaintAt >= BLEND_PAINT_MIN_INTERVAL_MS
                ) {
                    lastBlendPaintAt = now;
                    // 视野里没有一棵树这次换季会换样（如全是常绿针叶林）→ 渐变画出来与上一帧逐像素相同，不必重画
                    if (this.treesHaveSeasonalChange()) this.paint();
                }
                this.rafId = requestAnimationFrame(rafLoop);
            } else {
                isRafActive = false;
                this.rafId = null;
            }
        };

        this.seasonTimer = window.setInterval(() => {
            if (!this.visible) return;
            if (this.isCoveredByTactical()) return;
            if (this.paintDeferred) this.paint();
            const gameSeason = currentGameSeason();
            const unlimitedYear = currentGameYear() === null;
            if (this.sampledGameSeason !== gameSeason || this.sampledUnlimitedYear !== unlimitedYear) {
                this.lastRenderKey = '';
                this.render(); // 换季或切换乱斗年代闸门立即同步重绘
                return;
            }
            if (seasonBlend() > 0 && !isRafActive) {
                isRafActive = true;
                this.rafId = requestAnimationFrame(rafLoop);
            }
        }, 200);
    }
    private seasonTimer: number | null = null;
    private rafId: number | null = null;
    private sampledGameSeason = -1;
    private sampledUnlimitedYear: boolean | null = null;
    private paintDeferred = false;
    /** 最近一次镜头 move 的时刻；换季渐变据此判断是否已停稳 */
    private lastCameraMoveAt = 0;

    private isCoveredByTactical(): boolean {
        return (
            this.map.getContainer().style.visibility === 'hidden'
            || (window as any).game?.scene13War?.isActive?.() === true
            || (window as any).game?.battleScene?.isLingering?.() === true
        );
    }

    private trees: TreeDrawCommand[] = [];
    /** 当前 trees 里是否有树本季→下季会换贴图（按 trees 数组身份缓存，重新采样后重算） */
    private seasonalCheckedFor: TreeDrawCommand[] | null = null;
    private seasonalChange = true;
    private treesHaveSeasonalChange(): boolean {
        if (this.seasonalCheckedFor !== this.trees) {
            this.seasonalCheckedFor = this.trees;
            this.seasonalChange = this.trees.some((c) => c.assetNext !== c.asset
                || (this.paintedForest && (c.small.tone !== c.smallNext.tone || c.small.snow !== c.smallNext.snow)));
        }
        return this.seasonalChange;
    }

    /**
     * 绘制树木：
     * - 采用 60 FPS 连续插值；
     * - 引入单树经纬度微错峰（Per-Tree Organic Phase）；
     * - 对称 Cross-Fade 交叉淡出，彻底消除换季跳闪与树木消失。
     */
    private paint(): void {
        if (!import.meta.env.DEV) { this.paintInner(); return; }
        const t0 = performance.now();
        this.paintInner();
        // [2026-11-09 查掉帧] 与 VegetationLayer.render（采样+重画）分开看：重画单独占多少
        perfDoctor.note('VegetationLayer.paint(整层重画)', performance.now() - t0, 'src/map/VegetationLayer.ts:paint', this.trees.length);
    }

    private paintInner(): void {
        // 战略地图被独立战场覆盖时，换季渐变不再反复重画屏下的整层树木。
        if (this.isCoveredByTactical()) { this.paintDeferred = true; return; }
        this.paintDeferred = false;
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        if (!this.visible || this.trees.length === 0) return;
        const zoom = Math.floor(this.map.getZoom());
        if (zoom < MIN_ZOOM || zoom > STRATEGIC_MAX_ZOOM) return;

        const gameSeason = currentGameSeason();
        // 换季翻转瞬间若 paint 先于 seasonTimer 触发，立即同步执行 renderInner 刷新四季树种，杜绝闪回上一季旧树
        if (this.sampledGameSeason !== -1 && this.sampledGameSeason !== gameSeason) {
            this.lastRenderKey = '';
            this.renderInner();
            return;
        }
        this.syncCanvasPosition();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        const baseBlend = this.sampledGameSeason === gameSeason
            ? Math.min(1, Math.max(0, seasonBlend()))
            : 0;
        if (this.paintedForest) { this.paintSmallTrees(zoom, baseBlend); return; }
        const treeBaseScale = STRATEGIC_TREE_SCALE;
        const W = this.canvas.width, H = this.canvas.height;
        const topLeftX = this.canvasTopLeft.x;
        const topLeftY = this.canvasTopLeft.y;

        const items: { x: number; y: number; s: number; c: TreeDrawCommand }[] = [];
        if (LAST_DRAWN_ASSET.size > LAST_DRAWN_MAX) LAST_DRAWN_ASSET.clear();   // 防无限增长
        // 🔴 [2026-11-02 主人报「玩家移动有点卡」] 不再逐树 latLngToLayerPoint（每棵新建 LatLng/Point）：
        //    采样时已存 SAMPLE_ZOOM 世界像素，按缩放比换算后同样取整（与 latLngToLayerPoint 的 _round 一致）。
        const zoomScale = this.map.getZoomScale(this.map.getZoom(), SAMPLE_ZOOM);
        const origin = this.map.getPixelOrigin();
        for (const c of this.trees) {
            // 使用整数 Layer 像素坐标减去整数 canvasTopLeft，保证每棵树在画布上的根部坐标恒为整数，平移重绘零亚像素跳变
            const x = Math.round(c.wx * zoomScale) - origin.x - topLeftX;
            const y = Math.round(c.wy * zoomScale) - origin.y - topLeftY;
            const s = treeBaseScale * c.jitter;
            const pad = 380 * s;
            if (x < -pad || x > W + pad || y < -pad || y > H + pad) continue;
            items.push({ x, y, s, c });
        }
        items.sort((a, b) => a.y - b.y || a.x - b.x);

        const drawTreeAsset = (
            asset: string,
            variant: number,
            it: { x: number; y: number; s: number },
            alpha: number,
        ): string | null => {
            if (alpha <= 0.002) return null;
            const meta = TREE_METAS[asset];
            ctx.globalAlpha = alpha * TREE_OPACITY;

            if (meta) {
                const framesImg = treeFramesImage(asset, this.onTreeImageReady);
                // 🔴 若该树种第 0 帧被剔除（如 PINE / SNOW_PINE 的 preview.png 是第 0 帧枯木棍），绝不回退画 preview.png
                const prevImg = meta.frames.includes(0) ? treeImage(asset, this.onTreeImageReady) : null;

                // 🔴 2026-11-01 主人令「让素材的显示大小都和 DE 一致，所有素材显示大小比例一致」：
                //    直接按 DE 原生 boxW × boxH 乘统一缩放系数 it.s，保留乔木、竹林、灌木、仙人掌各自的 DE 原生高矮胖瘦比例。
                const w = Math.round(meta.boxW * it.s);
                const h = Math.round(meta.boxH * it.s);
                const dx = it.x - Math.round(meta.anchorX * it.s);
                const dy = it.y - Math.round(meta.anchorY * it.s);

                if (framesImg) {
                    const frameIdx = meta.frames[variant % meta.frames.length];
                    const sx = frameIdx * meta.boxW;
                    ctx.drawImage(drawableOf(framesImg), sx, 0, meta.boxW, meta.boxH, dx, dy, w, h);
                    return asset;
                }
                if (prevImg) {
                    ctx.drawImage(drawableOf(prevImg), 0, 0, prevImg.naturalWidth, prevImg.naturalHeight, dx, dy, w, h);
                    return asset;
                }
                return null;   // 两张都没就绪：由调用方用「上一次画成的图」兜底，绝不留空
            }
            // 兜底：未配置元数据的资产按原生尺寸等比缩放、底部居中对齐
            const im = treeImage(asset, this.onTreeImageReady);
            if (im) {
                const w = Math.round(im.naturalWidth * it.s);
                const h = Math.round(im.naturalHeight * it.s);
                ctx.drawImage(drawableOf(im), it.x - Math.round(w / 2), it.y - h, w, h);
                return asset;
            }
            return null;
        };

        // 🔴 DE 原生树木精灵（frames.png）自身已内置柔化好的左下角等轴测地面阴影；
        //    不再叠加额外黑椭圆底荫（截图中会外露成黑圆斑/膏药印），靠 40px DE 饱满树冠自身层叠咬合，保持树根与地表干净通透融合。
        for (const it of items) {
            /** 树位键（经纬度 5 位小数）：给「上一帧画成的贴图」备忘用，四季之间坐标绝对不变 */
            const posKey = it.c.posKey;

            // 每棵树基于经纬度哈希做秒级错峰（0~0.60 秒）：整片林在 5 秒窗口内依次换装覆雪/融雪
            let treeBlend = baseBlend;
            if (baseBlend > 0 && it.c.assetNext !== it.c.asset) {
                treeBlend = seasonBlend(hash(it.c.lat, it.c.lng, 99) * 0.60);
            }

            // 🔴 零消失铁律：只有当下一季新树贴图完全解码就绪时，才允许进入交叉淡出；
            // 若下一季新树尚未就绪，100% 满额绘制当前老树，绝不让画面中出现任何一帧无树或消失！
            const currentReady = isTreeAssetReady(it.c.asset);
            const nextReady = it.c.assetNext !== it.c.asset && isTreeAssetReady(it.c.assetNext);

            if (currentReady && nextReady && treeBlend > 0) {
                const a1 = (1 - treeBlend) * TREE_OPACITY;
                const a2 = 1 - (1 - TREE_OPACITY) / (1 - a1);
                drawTreeAsset(it.c.asset, it.c.variant, it, 1 - treeBlend);
                drawTreeAsset(it.c.assetNext, it.c.variant, it, a2 / TREE_OPACITY);
                LAST_DRAWN_ASSET.set(posKey, it.c.assetNext);
            } else if (!currentReady && nextReady) {
                // 本季贴图还没解码完、下一季却已就绪 → 先按新季满额画，绝不空着
                if (drawTreeAsset(it.c.assetNext, it.c.variant, it, 1)) LAST_DRAWN_ASSET.set(posKey, it.c.assetNext);
            } else {
                // 其余一律满额画本季老树（下一季没就绪就不淡化，杜绝"老树淡没了、新树没来"）
                const drawn = drawTreeAsset(it.c.asset, it.c.variant, it, 1);
                if (drawn) LAST_DRAWN_ASSET.set(posKey, drawn);
                else {
                    // 🔴 [2026-09-19] 本季与下一季两张都还没就绪（换季那一瞬最易发生）→
                    //   用这棵树上一次真正画成的贴图顶上：宁可晚一帧换季，也绝不留一棵空树。
                    const last = LAST_DRAWN_ASSET.get(posKey);
                    if (last && last !== it.c.asset && last !== it.c.assetNext) {
                        drawTreeAsset(last, it.c.variant, it, 1);
                    }
                }
            }
            ctx.globalAlpha = 1;
        }
    }

    /**
     * 🔴 [2026-11-09 查掉帧] 树贴图到了要补画，但**每张图到一次就整层重画一次**（实测一次约 10ms）：
     *    进入新地区时一批树种的 frames.png / preview.png 接连到达，Edge 欧洲林区实测 paint 次数比采样多出四成。
     *    合并到下一帧只画一次——画面结果相同，最多晚一帧出现。
     */
    private treeReadyPaintPending = false;
    private onTreeImageReady = (): void => {
        if (this.treeReadyPaintPending) return;
        this.treeReadyPaintPending = true;
        requestAnimationFrame(() => {
            this.treeReadyPaintPending = false;
            this.paint();
        });
    };

    private scheduleRender(delay = 0): void {
        if (!this.visible) return;
        const since = performance.now() - this.lastRenderAt;
        const wait = Math.max(delay, since >= MIN_RENDER_INTERVAL_MS ? 0 : MIN_RENDER_INTERVAL_MS - since);
        if (this.renderTimer !== null) {
            if (delay === 0 && wait === 0) {
                window.clearTimeout(this.renderTimer);
            } else {
                return;
            }
        }
        this.renderTimer = window.setTimeout(() => {
            this.renderTimer = null;
            this.render();
        }, wait);
    }

    private render(): void {
        if (!import.meta.env.DEV) { this.renderInner(); return; }
        const t0 = performance.now();
        this.renderInner();
        perfDoctor.note('VegetationLayer.render', performance.now() - t0,
            'src/map/VegetationLayer.ts:render', this.lastTreeCount);
    }

    private lastTreeCount = 0;
    /**
     * 🔴 [2026-11-06 修「玩家在战略地图上移动卡顿」] 按采样格缓存的采样结果（键=格坐标，值=这一格长出的树）。
     *   实测（主人实机 perf_doctor）：跟拍行军时 renderInner 单次 18ms、峰值 34ms、约 5 次/秒——
     *   每次都把整窗几千格从头算一遍（环境区/森林/高程/水/道路河流吸附……），其实上一次大多算过了。
     *   每格结果只取决于「格坐标 + 年 + 季 + 已加载的数据」，与镜头在哪无关（城市/道路/河流的
     *   视口筛选窗 bounds.pad(0.48) 比采样窗大好几度，格子落在窗内时筛选结果不变）。
     *   所以：缓存命中的格直接复用，只算新露出来的那一条边；年/季/数据变化时整表作废。
     *   **任何一处判据拿到 null（瓦片未到）的格不入缓存**，下次照常重算，瓦片到了自然补上。
     */
    private cellCache = new Map<number, TreeDrawCommand[]>();
    private cellCacheSig = '';
    /** 数据版本号：森林/土地利用/世界底图/河流数据加载完成、道路编辑器开关时 +1，使格缓存作废 */
    private cellDataEpoch = 0;
    private invalidateCells(): void { this.cellDataEpoch++; this.lastRenderKey = ''; }
    /** 上一次采样有高程/水域瓦片没到（true = 新瓦片到了要重采样；开局为 true） */
    private lastRenderIncomplete = true;

    private renderInner(): void {
        if (!this.visible) { this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); return; }

        const zoom = Math.floor(this.map.getZoom());
        const inRange = zoom >= MIN_ZOOM && zoom <= STRATEGIC_MAX_ZOOM;
        this.canvas.style.display = inRange ? 'block' : 'none';
        if (!inRange) { this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); this.lastRenderKey = ''; return; }
        if (this.paintedForest) this.ensureTreeAtlas();
        // 森林模型按史实开垦随年份变化：一次渲染取一次年份（换季重绘时自然跟上新年份）
        const gameYear = currentGameYear();

        const size = this.map.getSize();
        const targetW = size.x + CANVAS_PAD_PX * 2;
        const targetH = size.y + CANVAS_PAD_PX * 2;
        if (size.x > 0 && (this.canvas.width !== targetW || this.canvas.height !== targetH)) this.resize();

        const bounds = this.map.getBounds();
        const nw = this.map.project(bounds.getNorthWest(), SAMPLE_ZOOM);
        const se = this.map.project(bounds.getSouthEast(), SAMPLE_ZOOM);
        // 🔴 [2026-11-02 主人报「玩家移动有点卡」] 采样窗按 RESAMPLE_CHUNK_PX（=4 格）外扩对齐，
        //    原来按 1 格（46px）对齐 → 跟拍每走 46px 就整层重采样一次（实测 4.6 次/秒、单次最长 75ms）。
        //    CHUNK 是格距整数倍，树位网格不变，同一棵树位置/树种完全不变，只是重采样频率降到约 1/4。
        const xMin = Math.floor((nw.x - CANVAS_PAD_PX) / RESAMPLE_CHUNK_PX) * RESAMPLE_CHUNK_PX;
        const xMax = Math.ceil((se.x + CANVAS_PAD_PX) / RESAMPLE_CHUNK_PX) * RESAMPLE_CHUNK_PX;
        const yMin = Math.floor((nw.y - CANVAS_PAD_PX) / RESAMPLE_CHUNK_PX) * RESAMPLE_CHUNK_PX;
        const yMax = Math.ceil((se.y + CANVAS_PAD_PX) / RESAMPLE_CHUNK_PX) * RESAMPLE_CHUNK_PX;
        // 抽稀比例只按原窗口（视口 + 余量）内的树算，外扩那圈不挤占配额，也不随外扩宽窄让屏内树忽多忽少
        const coreXMin = nw.x - CANVAS_PAD_PX, coreXMax = se.x + CANVAS_PAD_PX;
        const coreYMin = nw.y - CANVAS_PAD_PX, coreYMax = se.y + CANVAS_PAD_PX;

        const gameSeason = currentGameSeason();
        const season = currentTreeSeason();
        const nextSeason = nextTreeSeason(season);

        const key = `${zoom}|${xMin}|${xMax}|${yMin}|${yMax}|${gameSeason}|${gameYear === null ? 'all' : 'hist'}`;
        if (key === this.lastRenderKey) return;
        this.lastRenderKey = key;
        this.sampledUnlimitedYear = gameYear === null;
        this.lastRenderAt = performance.now();
        if (this.retryTimer !== null) {
            window.clearTimeout(this.retryTimer);
            this.retryTimer = null;
        }
        // 🔴 [2026-09-18 修消失] 禁止在此处提前 clearRect：旧树必须持续显示在画布上，直到 paint() 原子绘制新树！

        let missingTiles = 0;
        let waterNulls = 0;
        let incompleteCells = 0;
        let pendingImages = 0;
        let drawnTrees = 0;
        const drawCommands: TreeDrawCommand[] = [];
        const waterSampler = LandSeaSystem.getWaterSampler();
        const elevSampler = LandSeaSystem.getSampler();

        const FOREST_HUNTING_STYLES = new Set([
            'NORTHEAST', 'VARANGIANS', 'DIANQIAN', 'MAPUCHE',
            'TUPI', 'AMERICA', 'MAYANS', 'GEORGIANS',
        ]);
        // 🔴 [2026-11-06] 格缓存签名：年/季/数据版本任一变化 → 整表作废（见 cellCache 注释）
        const cellSig = `${gameYear}|${gameSeason}|${this.cellDataEpoch}`;
        if (cellSig !== this.cellCacheSig) { this.cellCache.clear(); this.cellCacheSig = cellSig; }

        const paddedBounds = bounds.pad(0.48);
        let visibleCities = this.cachedVisibleCities;
        let roadBuckets = this.cachedRoadBuckets;
        let riverBuckets = this.cachedRiverBuckets;
        // 🔴 [2026-11-06] 城市筛选与道路/河流分桶只在「本次真有没缓存的格要算」时才做，且按扩圈视口（pad 0.90）复用缓存，
        //    避免玩家连续行军跨 CHUNK 或瓦片到达补算时反复投影全图道路与河流折线。
        let ctxReady = false;
        const ensureCtx = (): void => {
            if (ctxReady) return;
            ctxReady = true;
            if (
                this.ctxBounds &&
                this.ctxYear === gameYear &&
                this.ctxEpoch === this.cellDataEpoch &&
                this.ctxBounds.contains(paddedBounds)
            ) {
                return;
            }
            const buildBounds = bounds.pad(0.90);
            this.ctxBounds = buildBounds;
            this.ctxYear = gameYear;
            this.ctxEpoch = this.cellDataEpoch;
            visibleCities = [];
            roadBuckets = new Map<string, Array<[number, number, number, number]>>();
            riverBuckets = new Map<string, Array<[number, number, number, number]>>();
            this.cachedVisibleCities = visibleCities;
            this.cachedRoadBuckets = roadBuckets;
            this.cachedRiverBuckets = riverBuckets;
            const rLatMin = buildBounds.getSouth();
            const rLatMax = buildBounds.getNorth();
            const rLngMin = buildBounds.getWest();
            const rLngMax = buildBounds.getEast();
            for (const city of CITIES_V2) {
                if (!buildBounds.contains([city.lat, city.lng])) continue;
                const wpt = this.map.project([city.lat, city.lng], SAMPLE_ZOOM);
                const style = city.buildingStyle ?? '';
                visibleCities.push({
                    lat: city.lat,
                    lng: city.lng,
                    wx: wpt.x,
                    wy: wpt.y,
                    isForestHunting: FOREST_HUNTING_STYLES.has(style),
                    isOasisCity: OASIS_STYLES.has(style) || (style === 'HEXI' && city.lng <= 107.0),
                });
            }
            for (const feat of VECTOR_ROAD_DATA.features) {
                const coords = feat.geometry?.coordinates;
                if (!coords || coords.length < 2) continue;
                if (gameYear !== null) {
                    const sy = feat.properties?.startYear;
                    const ey = feat.properties?.endYear;
                    if (sy !== undefined && gameYear < sy) continue;
                    if (ey !== undefined && gameYear > ey) continue;
                }
                let prevWpt: { x: number; y: number } | null = null;
                let prevIn = false;
                for (let k = 0; k < coords.length; k++) {
                    const [lng, lat] = coords[k];
                    const curIn = lat >= rLatMin && lat <= rLatMax && lng >= rLngMin && lng <= rLngMax;
                    if (!curIn && !prevIn) {
                        prevWpt = null;
                        prevIn = false;
                        continue;
                    }
                    const wpt = this.map.project([lat, lng], SAMPLE_ZOOM);
                    if (prevWpt === null && k > 0) {
                        const [pLng, pLat] = coords[k - 1];
                        prevWpt = this.map.project([pLat, pLng], SAMPLE_ZOOM);
                    }
                    if (prevWpt !== null) {
                        const bx0 = Math.floor((Math.min(prevWpt.x, wpt.x) - CORRIDOR_DETECT_PX) / ROAD_BUCKET_PX);
                        const bx1 = Math.floor((Math.max(prevWpt.x, wpt.x) + CORRIDOR_DETECT_PX) / ROAD_BUCKET_PX);
                        const by0 = Math.floor((Math.min(prevWpt.y, wpt.y) - CORRIDOR_DETECT_PX) / ROAD_BUCKET_PX);
                        const by1 = Math.floor((Math.max(prevWpt.y, wpt.y) + CORRIDOR_DETECT_PX) / ROAD_BUCKET_PX);
                        const seg: [number, number, number, number] = [prevWpt.x, prevWpt.y, wpt.x, wpt.y];
                        for (let by = by0; by <= by1; by++) {
                            for (let bx = bx0; bx <= bx1; bx++) {
                                const key = `${bx},${by}`;
                                let arr = roadBuckets.get(key);
                                if (!arr) {
                                    arr = [];
                                    roadBuckets.set(key, arr);
                                }
                                arr.push(seg);
                            }
                        }
                    }
                    prevWpt = wpt;
                    prevIn = curIn;
                }
            }
            for (const entry of getStrategicRiverFeatures()) {
                const [minLng, minLat, maxLng, maxLat] = entry.bbox;
                if (maxLng < rLngMin || minLng > rLngMax || maxLat < rLatMin || minLat > rLatMax) continue;
                for (const line of entry.lines) {
                    if (line.length < 2) continue;
                    let prevWpt: { x: number; y: number } | null = null;
                    let prevIn = false;
                    for (let k = 0; k < line.length; k++) {
                        const [lng, lat] = line[k];
                        const curIn = lat >= rLatMin && lat <= rLatMax && lng >= rLngMin && lng <= rLngMax;
                        if (!curIn && !prevIn) {
                            prevWpt = null;
                            prevIn = false;
                            continue;
                        }
                        const wpt = this.map.project([lat, lng], SAMPLE_ZOOM);
                        if (prevWpt === null && k > 0) {
                            const [pLng, pLat] = line[k - 1];
                            prevWpt = this.map.project([pLat, pLng], SAMPLE_ZOOM);
                        }
                        if (prevWpt !== null) {
                            const bx0 = Math.floor((Math.min(prevWpt.x, wpt.x) - CORRIDOR_DETECT_PX) / ROAD_BUCKET_PX);
                            const bx1 = Math.floor((Math.max(prevWpt.x, wpt.x) + CORRIDOR_DETECT_PX) / ROAD_BUCKET_PX);
                            const by0 = Math.floor((Math.min(prevWpt.y, wpt.y) - CORRIDOR_DETECT_PX) / ROAD_BUCKET_PX);
                            const by1 = Math.floor((Math.max(prevWpt.y, wpt.y) + CORRIDOR_DETECT_PX) / ROAD_BUCKET_PX);
                            const seg: [number, number, number, number] = [prevWpt.x, prevWpt.y, wpt.x, wpt.y];
                            for (let by = by0; by <= by1; by++) {
                                for (let bx = bx0; bx <= bx1; bx++) {
                                    const key = `${bx},${by}`;
                                    let arr = riverBuckets.get(key);
                                    if (!arr) {
                                        arr = [];
                                        riverBuckets.set(key, arr);
                                    }
                                    arr.push(seg);
                                }
                            }
                        }
                        prevWpt = wpt;
                        prevIn = curIn;
                    }
                }
            }
        };
        const nearestRoadHit = (tx: number, ty: number): { dSq: number; qx: number; qy: number } => {
            const segs = roadBuckets.get(`${Math.floor(tx / ROAD_BUCKET_PX)},${Math.floor(ty / ROAD_BUCKET_PX)}`);
            if (!segs) return { dSq: Infinity, qx: tx, qy: ty };
            let best = Infinity;
            let bestQx = tx;
            let bestQy = ty;
            for (const [x1, y1, x2, y2] of segs) {
                const dx = x2 - x1;
                const dy = y2 - y1;
                const lenSq = dx * dx + dy * dy;
                let t = lenSq > 1e-6 ? ((tx - x1) * dx + (ty - y1) * dy) / lenSq : 0;
                if (t < 0) t = 0;
                else if (t > 1) t = 1;
                const qx = x1 + t * dx;
                const qy = y1 + t * dy;
                const ddx = tx - qx;
                const ddy = ty - qy;
                const dSq = ddx * ddx + ddy * ddy;
                if (dSq < best) {
                    best = dSq;
                    bestQx = qx;
                    bestQy = qy;
                }
            }
            return { dSq: best, qx: bestQx, qy: bestQy };
        };
        const distSqToRoad = (tx: number, ty: number): number => nearestRoadHit(tx, ty).dSq;

        // 🔴 [2026-11-02 ~ 2026-11-03 主人令「有森林的地方不需要放河边树，净空20px分开森林；没有森林的区域在道路或河道旁贴岸添加少量植被；沙漠少量或无，植被和地域对应」]
        const nearestRiverHit = (tx: number, ty: number): { dSq: number; qx: number; qy: number } => {
            const segs = riverBuckets.get(`${Math.floor(tx / ROAD_BUCKET_PX)},${Math.floor(ty / ROAD_BUCKET_PX)}`);
            if (!segs) return { dSq: Infinity, qx: tx, qy: ty };
            let best = Infinity;
            let bestQx = tx;
            let bestQy = ty;
            for (const [x1, y1, x2, y2] of segs) {
                const dx = x2 - x1;
                const dy = y2 - y1;
                const lenSq = dx * dx + dy * dy;
                let t = lenSq > 1e-6 ? ((tx - x1) * dx + (ty - y1) * dy) / lenSq : 0;
                if (t < 0) t = 0;
                else if (t > 1) t = 1;
                const qx = x1 + t * dx;
                const qy = y1 + t * dy;
                const ddx = tx - qx;
                const ddy = ty - qy;
                const dSq = ddx * ddx + ddy * ddy;
                if (dSq < best) {
                    best = dSq;
                    bestQx = qx;
                    bestQy = qy;
                }
            }
            return { dSq: best, qx: bestQx, qy: bestQy };
        };
        const distSqToRiver = (tx: number, ty: number): number => nearestRiverHit(tx, ty).dSq;

        /** SAMPLE_ZOOM=9 下指定像素半径圆周上是否触及水域掩膜（用于宽阔大河、湖泊、水路岸线净空与无林区河岸判定） */
        /** 判水（null=瓦片未到：按「不是水」放行，但标记本格不入缓存，瓦片到了再重算） */
        const waterAt = (lat: number, lng: number): boolean => {
            const w = waterSampler.sampleWaterSync(lat, lng);
            if (w === undefined) cellIncomplete = true;
            return w === true;
        };
        const hasWaterWithinPx = (lat: number, lng: number, radiusPx: number): boolean => {
            const dLng = radiusPx * 0.002746582;
            const dLat = dLng * Math.max(0.15, Math.cos(lat * Math.PI / 180));
            const dLngD = dLng * 0.7071;
            const dLatD = dLat * 0.7071;
            return (
                waterAt(lat + dLat, lng) ||
                waterAt(lat - dLat, lng) ||
                waterAt(lat, lng + dLng) ||
                waterAt(lat, lng - dLng) ||
                waterAt(lat + dLatD, lng + dLngD) ||
                waterAt(lat + dLatD, lng - dLngD) ||
                waterAt(lat - dLatD, lng + dLngD) ||
                waterAt(lat - dLatD, lng - dLngD)
            );
        };
        /** 本格是否用到了未就绪的瓦片（null 判据）——是则不入缓存 */
        let cellIncomplete = false;

        const isWithinCityClearance = (x: number, y: number, huntingRadius: number, cityRadius: number): boolean => {
            for (const city of visibleCities) {
                const radius = city.isForestHunting ? huntingRadius : cityRadius;
                const dx = city.wx - x;
                const dy = city.wy - y;
                if (Math.abs(dx) < radius && Math.abs(dy) < radius && Math.hypot(dx, dy) < radius) return true;
            }
            return false;
        };

        const sampleCell = (gx: number, gy: number, out: TreeDrawCommand[]): void => {
                // 有机微抖动：打破网格机械感
                const px = gx + TREE_GRID_STEP * 0.5 + (hash(gx, gy, 11) - 0.5) * (TREE_GRID_STEP * 0.65);
                const py = gy + TREE_GRID_STEP * 0.5 + (hash(gx, gy, 12) - 0.5) * (TREE_GRID_STEP * 0.65);
                const ptLatLng = this.map.unproject([px, py], SAMPLE_ZOOM);
                if (ptLatLng.lat < -58 || ptLatLng.lat > 75) return;
                if (this.paintedForest && ((forestPotentialAt(ptLatLng.lat, ptLatLng.lng) ?? 0) > 0.3 || isForestSteppeAt(ptLatLng.lat, ptLatLng.lng))) return;

                // 据点避让统一在 SAMPLE_ZOOM 世界像素坐标系下计算，彻底杜绝因平移/缩放亚像素取整导致的城周树木闪现
                if (isWithinCityClearance(px, py, 34, CITY_CLEAR_PX)) return;

                const water = waterSampler.sampleWaterSync(ptLatLng.lat, ptLatLng.lng);
                if (water === true || LandSeaSystem.isSeaAt(ptLatLng)) return;
                if (water == null) {
                    waterNulls++;
                    if (water === undefined) cellIncomplete = true;
                }

                // 自然地理林线与高寒冻土门控：
                // 1. 阿尔卑斯山（44°~54°N）林线 2150m，青藏高原 4100m，高纬度 1400m；
                // 2. 超出林线或裸岩、高山雪原一律不长树，刃脊与雪峰自然裸露。
                const treeLine = treeLineAt(ptLatLng.lat, ptLatLng.lng);
                const elev = LandSeaSystem.getElevationAtMapPixel(
                    px, py, SAMPLE_ZOOM, ptLatLng.lat, ptLatLng.lng,
                );
                // 🔴 高程瓦片未就绪时：极高海拔区（青藏高原/喜马拉雅）严格等待真瓦片剔除超林线树，
                //    平原与已知低地丘陵先放行渲染，避免外网瓦片慢时整层树木被饿死/全图秃光。
                const isHighPlateau = ptLatLng.lng >= 75 && ptLatLng.lng <= 105 && Math.abs(ptLatLng.lat) >= 26 && Math.abs(ptLatLng.lat) <= 40;
                if (elev === null) {
                    if (elevSampler.isPendingSync(ptLatLng.lat, ptLatLng.lng, SAMPLE_ZOOM)) {
                        missingTiles++;
                        cellIncomplete = true;
                    }
                    if (isHighPlateau) return;
                } else if (elev > treeLine || elev <= 0) {
                    return;
                }

                // 检查是否处于渔猎民族据点周围 0.36°（约 40km）林带内，或干旱区绿洲重镇周围 0.10°~0.28° 绿洲林带内
                let huntingCityBoost = 0;
                let oasisCityBoost = 0;
                for (const c of visibleCities) {
                    if (c.isForestHunting && (elev === null || elev >= 145)) {
                        const d = Math.hypot(ptLatLng.lat - c.lat, ptLatLng.lng - c.lng);
                        if (d < 0.32) {
                            huntingCityBoost = Math.max(huntingCityBoost, 0.48 * (1 - d / 0.36));
                        }
                    } else if (c.isOasisCity && (elev === null || elev < 1850)) {
                        const d = Math.hypot(ptLatLng.lat - c.lat, ptLatLng.lng - c.lng);
                        if (d >= 0.10 && d <= 0.28) {
                            oasisCityBoost = Math.max(oasisCityBoost, 0.30 * (1 - (d - 0.10) / 0.22));
                        }
                    }
                }

                // 地表材质与生物群系判定
                const tile = queryBaseTile({ lat: ptLatLng.lat, lng: ptLatLng.lng, isSiege: false, isWinter: false })
                    ?? resolveTerrainTile(ptLatLng.lat, ptLatLng.lng, 0);
                const forestBiome = queryStrategicForestBiome(ptLatLng.lat, ptLatLng.lng);
                const canopyDensity = queryStrategicCanopyDensity(ptLatLng.lat, ptLatLng.lng);
                // 连续世界坐标密度场：消除椭圆规则感，呈现犬牙交错与山谷林隙
                const noiseVal = forestNoise(ptLatLng.lat, ptLatLng.lng);

                // 四大特殊历史与生态林带补齐判定（西北/漠北高山林岛、藏东南河谷柏林、古典地中海/黎巴嫩/扎格罗斯山地林、热带稀树草原与丝路/两河/尼罗河绿洲林）
                const specialEco = resolveSpecialEcoVegetation(
                    ptLatLng.lat,
                    ptLatLng.lng,
                    elev,
                    tile,
                    forestBiome,
                    canopyDensity,
                    noiseVal,
                    oasisCityBoost,
                );

                const naturalForestWeight = forestClusterWeight(
                    forestBiome,
                    tile,
                    canopyDensity,
                    noiseVal,
                    forestCoverAt(ptLatLng.lat, ptLatLng.lng, gameYear ?? 9999, elev),
                    elev,
                );

                const hasForestHere = naturalForestWeight >= 0.18 || specialEco.weight >= 0.18 || huntingCityBoost >= 0.18;

                // 🔴 [2026-11-03 主人令「26有点宽了，可以窄一点；有森林的地方就不需要放河边树了；没有森林的区域在道路或河道旁贴岸添加少量植被；沙漠少量或无，植被和地域对应」]
                //    1. 有森林的地方：只做 20px 半幅道路/河道净空（见下方单株检查），绝对不再额外放河边树/路边树；
                //    2. 没有森林的地方：当采样格邻近道路或河道（<=34px 或紧邻宽阔水道岸边 12~26px）时，
                //       将生成的单株植被吸附到紧贴河岸/路边（距河/路中心线 13~18px），避免散落到远离河道的山坡上；
                //    3. 沙漠少量或无，树种 100% 取自本区域 ZONE_PLANTS（plantTreeAt），不再强行塞垂柳。
                let corridorBoost = 0;
                let snappedCorridorPx: number | null = null;
                let snappedCorridorPy: number | null = null;
                if (!hasForestHere) {
                    const isBareUnvegetated =
                        tile === 'qs' || tile === 'pal1' || tile === 'sno' || tile === 'sn2' ||
                        tile === 'snd' || tile === 'ice' || tile === 'ic3' || tile === 'rck' || tile === 'gravel_default';
                    if (!isBareUnvegetated && (elev === null || (elev > 2 && elev < treeLine))) {
                        const roadHit = nearestRoadHit(px, py);
                        const riverHit = nearestRiverHit(px, py);
                        const nearVectorRiver = riverHit.dSq <= CORRIDOR_DETECT_PX * CORRIDOR_DETECT_PX;
                        const nearVectorRoad = roadHit.dSq <= CORRIDOR_DETECT_PX * CORRIDOR_DETECT_PX;
                        const nearWaterMaskBank =
                            !hasWaterWithinPx(ptLatLng.lat, ptLatLng.lng, WATER_CLEAR_PX) &&
                            hasWaterWithinPx(ptLatLng.lat, ptLatLng.lng, 24);
                        const nearAnyRiver = nearVectorRiver || nearWaterMaskBank;

                        if (nearAnyRiver || nearVectorRoad) {
                            const envZone = envZoneAt(ptLatLng.lat, ptLatLng.lng);
                            const isHardDesert = tile === 'pal' || tile === 'des' || forestBiome === 13;
                            const isSemiDesert = !isHardDesert && (tile === 'ds5' || envZone === 'HDS' || envZone === 'CAD');

                            let keepProb = 0;
                            if (isHardDesert) {
                                // 沙漠腹地：道路旁无（0），河道旁少量（14%）
                                keepProb = nearAnyRiver ? 0.14 : 0;
                            } else if (isSemiDesert) {
                                // 半干旱戈壁/冷荒漠：道路旁极少量（8%），河道旁少量（16%）
                                keepProb = nearAnyRiver ? 0.16 : 0.08;
                            } else {
                                // 无林平原/草原/农耕区：道路旁 18%、河道旁 24% 贴岸点缀少量单株本区植被
                                keepProb = nearAnyRiver ? 0.24 : 0.18;
                            }

                            if (keepProb > 0 && hash(gx, gy, 84) < keepProb) {
                                corridorBoost = 0.34;
                                // 将树根吸附到紧贴河岸或路边（距河/路中心线 13~18px），杜绝河边树跑到远离河道的坡地上
                                const hit = nearVectorRiver && (!nearVectorRoad || riverHit.dSq <= roadHit.dSq)
                                    ? riverHit
                                    : (nearVectorRoad ? roadHit : null);
                                if (hit && hit.dSq < Infinity) {
                                    let vx = px - hit.qx;
                                    let vy = py - hit.qy;
                                    let vLen = Math.hypot(vx, vy);
                                    if (vLen < 1e-3) {
                                        const ang = hash(gx, gy, 86) * Math.PI * 2;
                                        vx = Math.cos(ang);
                                        vy = Math.sin(ang);
                                        vLen = 1;
                                    }
                                    const bankOffset = 13 + hash(gx, gy, 87) * 5; // 13~18px 紧贴岸边/路边
                                    snappedCorridorPx = hit.qx + (vx / vLen) * bankOffset;
                                    snappedCorridorPy = hit.qy + (vy / vLen) * bankOffset;
                                }
                            }
                        }
                    }
                }

                if (specialEco.weight <= 0 && corridorBoost <= 0) {
                    if (NON_VEGETATION_TILES.has(tile)) return;
                    if (forestBiome === 13) return; // 荒漠生态群系坚决不长树
                    // elev 可能为 null（上面「低地先放行」那条分支），按低地兜底取值，与该分支意图一致
                    if (huntingCityBoost <= 0 && !isStrategicForestArea(forestBiome, tile, elev ?? 250, ptLatLng.lat)) return;
                }

                let treeTile = specialEco.weight > 0 ? specialEco.effectiveTile : tile;
                if (corridorBoost > 0 && specialEco.weight <= 0 && (ptLatLng.lat >= 20 && ptLatLng.lat <= 35 && ptLatLng.lng >= 68 && ptLatLng.lng <= 95)) {
                    // 南亚河道/道路旁散树
                    treeTile = ptLatLng.lng < 78 ? 'gr2' : 'gr3';
                }

                const clusterWeight = Math.max(
                    huntingCityBoost,
                    specialEco.weight,
                    corridorBoost,
                    naturalForestWeight,
                );
                // 🔴 [2026-10-21 ~ 2026-11-01 主人令「密林连冠成海 + 疏林/绿洲保持成簇 + 战略道路自动留出林间走廊，分布摆放学习 DE」]
                if (clusterWeight < 0.18) return;
                if (corridorBoost <= 0 && clusterWeight < 0.32 && hash(gx, gy, 46) > (clusterWeight - 0.18) / 0.14) return;   // 林缘软过渡
                if (corridorBoost <= 0 && clusterWeight >= 0.32 && clusterWeight < 0.44 && hash(gx, gy, 47) > 0.85) return;   // 林缘浅带偶有小林隙

                // 区分「郁闭密林」与「稀树草原/绿洲/无林区路边河边单株/山麓林缘」
                const isSparseEco =
                    corridorBoost > 0 ||
                    (specialEco.weight > 0 && naturalForestWeight < 0.34 && (treeTile === 'sv1' || treeTile === 'sv2' || treeTile === 'du1' || treeTile === 'des' || treeTile === 'gr2' || treeTile === 'gr3'));
                const isDenseCanopy = !isSparseEco && clusterWeight >= 0.36;

                const count = corridorBoost > 0
                    ? 1
                    : isDenseCanopy
                        ? (clusterWeight >= 0.56 ? 3 : 2)
                        : (clusterWeight >= 0.28 ? 2 : 1);

                // DE 同团树种内聚：2×2 格共享主树种抽签（使竹林成片、松林成带、桦林成林），伴生树 25% 概率混入本区次要树种
                const clumpCellX = Math.floor(gx / (TREE_GRID_STEP * 2));
                const clumpCellY = Math.floor(gy / (TREE_GRID_STEP * 2));
                const clumpRoll = hash(clumpCellX, clumpCellY, 67);
                const quadRot = Math.floor(hash(gx, gy, 59) * 4);

                let placedInCell = 0;
                for (let i = 0; i < count; i++) {
                    let curPx = snappedCorridorPx ?? px;
                    let curPy = snappedCorridorPy ?? py;
                    if (isDenseCanopy) {
                        // 密林按 2×2 子象限（每象限 23×23px）旋转抽样 2~3 株 + 随机抖动，既成团连冠又留出山脊透气感
                        const qIdx = (i + quadRot) & 3;
                        const qx = qIdx & 1;
                        const qy = (qIdx >> 1) & 1;
                        const halfStep = TREE_GRID_STEP * 0.5;
                        curPx = gx + (qx + 0.5) * halfStep + (hash(gx, gy, i * 17 + 31) - 0.5) * (halfStep * 0.72);
                        curPy = gy + (qy + 0.5) * halfStep + (hash(gx, gy, i * 19 + 32) - 0.5) * (halfStep * 0.72);
                    } else if (i > 0) {
                        const baseAng = hash(gx, gy, 31) * Math.PI * 2 + (i - 1) * ((Math.PI * 2) / Math.max(1, count - 1));
                        const ang = baseAng + (hash(gx, gy, i * 17 + 31) - 0.5) * 0.52;
                        const dist = 6.0 + hash(gx, gy, i * 19 + 32) * 4.5;
                        curPx += Math.cos(ang) * dist;
                        curPy += Math.sin(ang) * dist * 0.74;
                    }

                    // 单株树干级城郊避让、战略官道退让与矢量河流退让：
                    // 森林区用 20px 半幅净空切开林海；无林区贴岸单株树用 11px 净空（使其能紧贴在距河/路 13~18px 处）
                    if (isWithinCityClearance(curPx, curPy, 32, CITY_CLEAR_PX - 4)) continue;
                    const minRoadClear = corridorBoost > 0 ? 11 : ROAD_CLEAR_PX;
                    const minRiverClear = corridorBoost > 0 ? 11 : RIVER_CLEAR_PX;
                    if (distSqToRoad(curPx, curPy) < minRoadClear * minRoadClear) continue;
                    if (distSqToRiver(curPx, curPy) < minRiverClear * minRiverClear) continue;

                    const curLatLng = this.map.unproject([curPx, curPy], SAMPLE_ZOOM);

                    // 🔴 [2026-11-02 修「有的树进海了」]
                    //    1. 单株树偏移后重新校验落点水体、水道岸线净空与海洋：严禁密林子树抖动或象限抽样甩进海水/湖泊/河道
                    //    2. 校验树根接地处（curPx, curPy）的海拔，<= 0m 直接剔除
                    //    3. 岸线安全边距检测（低海拔/近海区 8px 退让）：杜绝岸边悬崖林木半身探入海湾
                    const curWater = waterSampler.sampleWaterSync(curLatLng.lat, curLatLng.lng);
                    if (curWater === undefined) cellIncomplete = true;
                    if (
                        curWater === true ||
                        LandSeaSystem.isSeaAt(curLatLng) ||
                        hasWaterWithinPx(curLatLng.lat, curLatLng.lng, WATER_CLEAR_PX)
                    ) {
                        continue;
                    }

                    const curElev = LandSeaSystem.getElevationAtMapPixel(
                        curPx, curPy, SAMPLE_ZOOM, curLatLng.lat, curLatLng.lng,
                    );
                    if (curElev === null) {
                        if (elevSampler.isPendingSync(curLatLng.lat, curLatLng.lng, SAMPLE_ZOOM)) {
                            missingTiles++;
                            cellIncomplete = true;
                        }
                    } else if (curElev <= 0) continue;

                    if (curElev === null || curElev < 80) {
                        const COAST_MARGIN_PX = 8;
                        const dLng = COAST_MARGIN_PX * 0.002746582;
                        const dLat = dLng * Math.max(0.15, Math.cos(curLatLng.lat * Math.PI / 180));
                        if (
                            LandSeaSystem.isSeaAt({ lat: curLatLng.lat, lng: curLatLng.lng + dLng }) ||
                            LandSeaSystem.isSeaAt({ lat: curLatLng.lat, lng: curLatLng.lng - dLng }) ||
                            LandSeaSystem.isSeaAt({ lat: curLatLng.lat - dLat, lng: curLatLng.lng }) ||
                            LandSeaSystem.isSeaAt({ lat: curLatLng.lat + dLat, lng: curLatLng.lng })
                        ) {
                            continue;
                        }
                    }

                    // 🔴 2026-10-31 ~ 2026-11-03 主人令「植被符合区域，战略和战术保持一致」：
                    //    树种严格从植物总表（ZONE_PLANTS[envZoneAt]）按本区主树种权重抽取，绝不跨区塞入外域树种；
                    //    仅在中亚冷荒漠（CAD）低海拔沙地抽中天山高山云杉（SPRUCE）时改取同区主表内的旱生/河谷树种。
                    const isPermSnowTile = tile === 'sno' || tile === 'sn2' || tile === 'snf' || tile === 'snd' || tile === 'ic3' || tile === 'ice';
                    const wf = queryWinterSnow(curLatLng.lat, curLatLng.lng);
                    const isAlpineWinterSnow = elev !== null && Math.abs(curLatLng.lat) >= 26 && elev >= treeLine - 350;
                    const hasWinterSnowGround = wf === 1 || wf === 2 || wf === 3 || isAlpineWinterSnow;

                    // 主树与 75% 伴生树沿用本树团主导树种抽签（clumpRoll），25% 伴生树独立抽签作为混交林点缀
                    const speciesRoll = (i === 0 || hash(gx, gy, i * 29 + 61) < 0.75)
                        ? clumpRoll
                        : hash(gx, gy, i * 13 + 71);
                    let baseSpecies = plantTreeAt(curLatLng.lat, curLatLng.lng, speciesRoll);
                    if (
                        (baseSpecies === 'SPRUCE' || baseSpecies === 'PINE') &&
                        (tile === 'pal' || tile === 'des' || tile === 'ds5' || forestBiome === 13) &&
                        (elev === null || elev < 1200)
                    ) {
                        // 仍从本区域 ZONE_PLANTS 主表内重取非针叶项（如 CAD 的 WILLOW / BUSH_TREE_A，WAH 的 BUSH_TREE_A）
                        baseSpecies = plantTreeAt(curLatLng.lat, curLatLng.lng, 0.78);
                    }
                    const resolveStrategicTreeForSeason = (s: TreeSeason): string => {
                        const localS = localSeasonAtLat(s, curLatLng.lat);
                        const isSnow = isPermSnowTile || (localS === 3 && hasWinterSnowGround);
                        return seasonalDeTree(baseSpecies, localS, isSnow);
                    };
                    const smallTree = (s: TreeSeason): SmallTree => {
                        const localS = localSeasonAtLat(s, curLatLng.lat);
                        const a = seasonalDeTree(baseSpecies, localS, false);
                        return {
                            asset: a === 'BAMBOO' ? 'LUSH_BAMBOO' : a,
                            tone: paintedTreeTone(curLatLng.lat, curLatLng.lng, localS),
                            snow: isPermSnowTile || (localS === 3 && hasWinterSnowGround),
                        };
                    };
                    const asset = resolveStrategicTreeForSeason(season);
                    const assetNext = resolveStrategicTreeForSeason(nextSeason);

                    // 预热多变体精灵图（对于第 0 帧可用者兼顾 preview.png）
                    const preloadAsset = (targetAsset: string): boolean => {
                        const m = TREE_METAS[targetAsset];
                        if (m && !m.frames.includes(0)) {
                            return !!treeFramesImage(targetAsset, this.onTreeImageReady);
                        }
                        return !!(treeFramesImage(targetAsset, this.onTreeImageReady) || treeImage(targetAsset, this.onTreeImageReady));
                    };
                    if (!this.paintedForest) {   // 小树从图集取，用不着大图
                        if (!preloadAsset(asset)) pendingImages++;
                        if (assetNext !== asset && !preloadAsset(assetNext)) pendingImages++;
                    }

                    // DE 原生精灵帧内已自带不同高矮树形变体，严格保持 jitter = 1，不额外缩放破坏 DE 比例
                    const jitter = 1;
                    const variant = Math.floor(hash(gx, gy, i * 37 + 89) * 100);
                    out.push({
                        lat: curLatLng.lat,
                        lng: curLatLng.lng,
                        jitter,
                        asset,
                        assetNext,
                        small: smallTree(season),
                        smallNext: smallTree(nextSeason),
                        variant,
                        inGrove: isDenseCanopy && placedInCell === 0,
                        wx: curPx,
                        wy: curPy,
                        posKey: `${Math.round(curLatLng.lat * 1e5)},${Math.round(curLatLng.lng * 1e5)}`,
                    });
                    placedInCell++;
                }
        };

        const gStepKey = (v: number): number => Math.round(v / TREE_GRID_STEP);
        for (let gy = yMin; gy <= yMax; gy += TREE_GRID_STEP) {
            for (let gx = xMin; gx <= xMax; gx += TREE_GRID_STEP) {
                const ck = (gStepKey(gx) + 50000) * 200000 + (gStepKey(gy) + 50000);   // 偏移防负坐标（反子午线外扩）
                const cached = this.cellCache.get(ck);
                if (cached) {
                    for (const c of cached) drawCommands.push(c);
                    continue;
                }
                ensureCtx();
                cellIncomplete = false;
                const out: TreeDrawCommand[] = [];
                sampleCell(gx, gy, out);
                for (const c of out) drawCommands.push(c);
                if (!cellIncomplete) this.cellCache.set(ck, out);
                else incompleteCells++;
            }
        }
        // 缓存封顶：超出时丢掉离当前窗一个窗宽以外的格（跨大区移动后旧区不再占内存）
        if (this.cellCache.size > CELL_CACHE_MAX) {
            const spanX = xMax - xMin, spanY = yMax - yMin;
            const kx0 = gStepKey(xMin - spanX), kx1 = gStepKey(xMax + spanX);
            const ky0 = gStepKey(yMin - spanY), ky1 = gStepKey(yMax + spanY);
            for (const ck of this.cellCache.keys()) {
                const kx = Math.floor(ck / 200000) - 50000, ky = (ck % 200000) - 50000;
                if (kx < kx0 || kx > kx1 || ky < ky0 || ky > ky1) this.cellCache.delete(ck);
            }
        }

        // 🔴 [2026-09-11 主人报「植被在渐变的过程中有一段消失的状态」]
        //   实测成因：视口的地形/水域掩膜尚未就绪时，采样会**整片跳过**（missingTiles>0），
        //   于是 drawCommands 为空 → this.trees = [] → paint() 清完画布就 return（`trees.length===0` 早退）
        //   → **整层植被空白**，要等掩膜到齐（下面的 15 次重试）才回来；换季要重算整层，正好撞上这个空窗。
        //   因此：**新采样为空 + 旧列表非空 + 确有瓦片未就绪** → 保留旧列表继续显示（跟拍移动时旧树大多仍在屏内，不会闪白），
        //   并沿用下面的重试逻辑，等掩膜到了再换成新列表。
        // 🔴 [2026-09-19 主人令「全面修复」] 上一版把判据放宽成「新采样不足旧列表 60% 也保留旧树」——
        //   那会让镜头移到另一片区域时整批留下旧树、新视口该长的树反而不画（旧树又多在屏外＝等于少画树），
        //   故收窄回上面这条原判据：只在「新采样为空」时兜底。
        // 🔴 [2026-10-31] 单次重建树数封顶：超出时按树位哈希等比抽稀（保留林区形状），防大视口拖动时 paint 过重
        let coreCount = 0;
        for (const c of drawCommands) {
            if (c.wx >= coreXMin && c.wx <= coreXMax && c.wy >= coreYMin && c.wy <= coreYMax) coreCount++;
        }
        if (coreCount > MAX_TREES_PER_RENDER) {
            const keep = MAX_TREES_PER_RENDER / coreCount;
            const thinned = drawCommands.filter((c) => hash(Math.round(c.lat * 1e4), Math.round(c.lng * 1e4), 77) < keep);
            drawCommands.length = 0;
            drawCommands.push(...thinned);
        }
        const keepOldTrees = drawCommands.length === 0 && this.trees.length > 0 && missingTiles > 0;
        if (!keepOldTrees) this.trees = drawCommands;
        this.sampledGameSeason = gameSeason;
        this.paint();
        drawnTrees = this.trees.length;

        this.lastTreeCount = drawnTrees;
        void waterNulls;
        this.lastRenderIncomplete = incompleteCells > 0;
        // 🔴 [2026-11-02] 贴图未解码不再作废采样键：这些树已在 drawCommands 里，贴图一到 onTreeImageReady 会 paint 补画；
        //    原来只要有一张没到，下一次 moveend 就整层重采样一次（跟拍时 ≈ 每秒数次）。
        void pendingImages;

        // 🔴 [2026-11-07 修「玩家移动时植被重采样被 100ms moveend 连续打断重跑」]
        //    不能在 renderInner 末尾同步把 lastRenderKey 清空并用 renderTimer 排延迟重试：
        //    跟拍期间 panByThrottledMoveEnd 每 100ms 触发一次 moveend -> scheduleRender(0)，
        //    会直接 cancel 掉延迟定时器并因 lastRenderKey==="" 立即重跑整层 renderInner（实测 20s 内跑 120 次、峰值 88.4ms）。
        //    改为独立 retryTimer，且只在定时器到期时才清 lastRenderKey 重试。
        if (incompleteCells > 0) {
            if (this.retryKey !== key) { this.retryKey = key; this.retryCount = 0; }
            if (this.retryCount < 15 && this.retryTimer === null) {
                this.retryCount++;
                const retryDelay = 600 + this.retryCount * 300;
                this.retryTimer = window.setTimeout(() => {
                    this.retryTimer = null;
                    if (!this.lastRenderIncomplete) return;
                    this.lastRenderKey = '';
                    this.scheduleRender(0);
                }, retryDelay);
            }
        } else {
            this.retryCount = 0;
        }
    }

    private drawPatch(x: number, y: number, radius: number, r: number, g: number, b: number, alpha: number): void {
        const ctx = this.ctx;
        const grad = ctx.createRadialGradient(x, y, radius * 0.15, x, y, radius);
        grad.addColorStop(0, `rgba(${r},${g},${b},${alpha})`);
        grad.addColorStop(0.7, `rgba(${r},${g},${b},${alpha * 0.7})`);
        grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
    }
}
