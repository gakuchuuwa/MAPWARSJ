/**
 * Scene13GroundLayerGL — M3 战术模式 WebGL 地面渲染层（重构版）
 *
 * 依据：CC 裁定与主人最高口径：
 *   1. 彻底消除方格阶梯与像素锯齿：基于连续距离势场 (Smooth Distance Field) 与 GLSL Simplex Noise，
 *      岸线与地形交界呈现完全平滑、有机蜿蜒的自然曲线，彻底杜绝 64x32 菱形马赛克；
 *   2. 告别单一平整色块：多尺度大范围明暗起伏 (Mottling)、暖阳高光与阴凉青翠色温变化、
 *      干湿土壤/黄褐泥土斑块与沙土交织，呈现丰富、温润、具层次感的真实地貌；
 *   3. 丰富水体表现：清澈见底的近岸浅水（透出河床沙泥）到蔚蓝深水河心的自然渐变；
 *      双层反向流动水纹动态；动态潮汐拍岸的岸边浪花/白色泡沫带 (Shoreline Wave Foam)；
 *   4. 单一连续三角网格满铺渲染，无多余 overdraw，性能平稳流畅；
 *   5. 支持镜头缩放 (uZoom/uCam)；
 *   6. 提供高精度双线性插值高程抬升与水体判定接口。
 */

import { DE_TERRAIN_MANIFEST, DE_TERRAIN_BLEND, type DeTerrainManifestItem } from '../../data/battlefield/deTerrainData';
import type { Scene13GroundTiles } from './Scene13EnvironmentGenerator';
import type { PassRingHalfExtents } from '../../systems/cityWallShared';
import { passValleyDirAngle, type PassValleyDir } from './Scene13Types';
import { CLOUD_DRIFT, CLOUD_SIZE, cloudSunMap } from './Scene13BattleLook';
import { resolveTacticalSeasonalGroundUniforms, type CalendarSeason4, type TacticalSeasonalGroundUniforms } from '../../world/environment/seasonalGround';

export const DE_TILE_W = 96, DE_TILE_H = 48, DE_ELEV_H = 24;
export const MAX_TAC_ELEV = 16;
// 🔴 [2026-10-12 主人令「地面放大到 96×48」「保留长方形」] 原 64×32：建筑/城墙/兵模按 DE 原生像素画（1.0），
//    DE 原生素材对应的一格是 96×48（墙段原生宽 107 ≈ 1 格、城堡 468 ≈ 4×4 格），地面用 64×32 ⇒ 建筑相对地图大 1.5 倍。
const TW = DE_TILE_W, TH = DE_TILE_H;
const dx = TW / 2, dy = TH / 2;
/** 地图（120×120）半幅（世界 px）＝ 地面网格原点偏移 offX / centerY。全文件与 Scene13WarLayer 只认这一处。 */
export const TAC_MAP_N = 120;
export const TAC_MAP_HALF_W = (TAC_MAP_N - 1) * dx;   // 5712
export const TAC_MAP_HALF_H = (TAC_MAP_N - 1) * dy;   // 2856
export const TAC_TILE_W = TW, TAC_TILE_H = TH;

const NATURE_ALIAS: Record<string, [string, string]> = {
  FDRA: ['NATURE', 'DRAGON_TREE'], FPAL: ['NATURE', 'PALM'], FBAM: ['NATURE', 'BAMBOO'], BIRCH: ['NATURE', 'BIRCH_GREEN'],
  // 🔴 [2026-10-21] DE dat 里这些地形默认单位此前没有别名，烘焙图里长出来也画不出（静默丢弃）：
  //    49 Baobab Forest→FBAO、55 Mangrove Forest→FMANGRO、131/132 Forest Spruce→SPRUCE/SPRUCESNOW
  //    （FACA 50 Acacia Forest 原本已登记，见下方 FACA 行）
  FBAO: ['NATURE', 'BAOBAB'], FMANGRO: ['NATURE', 'MANGROVE'],
  // 🔴 [2026-10-30] 云杉素材已提取（n_tree_spruce / n_tree_spruce_snow），不再借用松树
  SPRUCE: ['NATURE', 'SPRUCE'], SPRUCESNOW: ['NATURE', 'SPRUCE_SNOW'],
  FJUN: ['NATURE', 'JUNGLE'], FSNO: ['NATURE', 'SNOW_PINE'], FOAK: ['NATURE', 'OAK'], FPIN: ['NATURE', 'PINE'],
  ITPINE: ['NATURE', 'ITALIAN_PINE'], OLIVE: ['NATURE', 'OLIVE'], CYPRESS: ['NATURE', 'CYPRESS'],
  GREENOAK: ['NATURE', 'GREEN_OAK'], BUSH: ['NATURE', 'BUSH_GREEN'], BUSH2: ['NATURE', 'BUSH_TREE_A'], BUSH3: ['NATURE', 'BUSH_TREE_B'],
  // 🔴 [2026-10-11 主人「AA又添加了地图，请检查」＋分工「模型分布归我」] RMS 里这种树叫 `MONKEYPUZZLE`（猴谜树），
  //    素材目录叫 `MONKEY_PUZZLE` —— 原名三条解析路（别名表／目录名／去 TREE_ 前缀）都不中，
  //    实测 4 张图（新热带温带及其 lake/river/sea）共 92 棵**在游戏里画不出来**，补这一行别名。
  MONKEYPUZZLE: ['NATURE', 'MONKEY_PUZZLE'],
  PLANT: ['NATURE', 'PLANT'], PLANTS: ['NATURE', 'PLANT'], PLANT_DEAD: ['NATURE', 'PLANT_DEAD'], PLANT_JUNGLE: ['NATURE', 'PLANT_JUNGLE'],
  PLAN_SHRUB_GREEN: ['NATURE', 'SHRUB_GREEN'], PLANT_SHRUB_DRY: ['NATURE', 'SHRUB_GREEN'],
  GRASS_GREEN: ['NATURE', 'GRASS_GREEN'], GRASS_DRY: ['NATURE', 'GRASS_DRY'], PLANT_FLOWER: ['NATURE', 'FLOWER'],
  ROCKX: ['NATURE', 'ROCK1'], ROCKSX: ['NATURE', 'ROCK2'], ROCKGX: ['NATURE', 'ROCK3'],
  ROCKF1: ['NATURE', 'ROCK_FORMATION1'], ROCKF2: ['NATURE', 'ROCK_FORMATION2'], ROCKF3: ['NATURE', 'ROCK_FORMATION3'],
  TREEA: ['NATURE', 'OAK'], TREEB: ['NATURE', 'OAK'], TREEC: ['NATURE', 'OAK'], FORTR: ['NATURE', 'OAK'],
  FAUTUM: ['NATURE', 'AUTUMN_OAK'], FAUTUMS: ['NATURE', 'SNOW_AUTUMN_OAK'],
  FDEAD: ['NATURE', 'DEAD_TREE'], FLBAM: ['NATURE', 'LUSH_BAMBOO'], FRAIN: ['NATURE', 'RAINFOREST'], FACA: ['NATURE', 'ACACIA'],
  PLAN_WEED_GREEN: ['NATURE', 'WEED'], PLAN_BUSH_GREEN: ['NATURE', 'BUSH_GREEN'],
  PLANT_UNDERBRUSH_JUNGLE: ['NATURE', 'UNDERBRUSH_JUNGLE'], PLANT_UNDERBRUSH_RAINFOREST: ['NATURE', 'UNDERBRUSH_RAINFOREST'],
  PLANT_RAINFOREST: ['NATURE', 'PLANT_RAINFOREST'], FLWRB: ['NATURE', 'FLOWERBED'], STUMP2: ['NATURE', 'DEAD_TREE'],
  FWILLOW: ['NATURE', 'WILLOW'],
  STONM: ['NATURE', 'MINE_STONE'], PSTM: ['NATURE', 'MINE_STONE'],
  FORAGM: ['NATURE', 'FORAGE_BUSH'], FORAG: ['NATURE', 'FORAGE_BUSH'], FORAGPINEAPPLE: ['NATURE', 'FORAGE_PINEAPPLE'], PAPAYA: ['NATURE', 'FORAGE_PAPAYA'],
  // 🔴 [2026-10-12 第四阶段：战略资源与动物生态] 映射 72 套官方烘焙地图中的全部 DE 原生动物与家畜代号
  GOOSE: ['ANIMAL', 'GOOSE'], WCHICKENA: ['ANIMAL', 'CHICKEN'], WCHICKENB: ['ANIMAL', 'CHICKEN'], WCHICKENC: ['ANIMAL', 'CHICKEN'],
  GAZELLE: ['ANIMAL', 'GAZELLE'], WELEF: ['ANIMAL', 'ELEPHANT'], REDFOX: ['ANIMAL', 'FOX_RED'], ARCTICFOX: ['ANIMAL', 'FOX_ARCTIC'],
  GJAGR: ['ANIMAL', 'JAGUAR'], SNAKE: ['ANIMAL', 'SNAKE_GROUND'], STORK: ['ANIMAL', 'STORK'], FALCO: ['ANIMAL', 'FALCON'],
  HORSW: ['ANIMAL', 'HORSE'], HORSWC: ['ANIMAL', 'HORSE'], HORSWD: ['ANIMAL', 'HORSE'], HORSWE: ['ANIMAL', 'HORSE'], HORSWF: ['ANIMAL', 'HORSE'],
  PIG: ['ANIMAL', 'PIG'], RHEA: ['ANIMAL', 'RHEA'], BOARX: ['ANIMAL', 'BOAR'], BOARJ: ['ANIMAL', 'JAVELINA'], AWOLF: ['ANIMAL', 'WOLF_ARABIAN'], WOLFX: ['ANIMAL', 'WOLF'],
  CROCO: ['ANIMAL', 'CROCODILE'], OWL: ['ANIMAL', 'OWL'], OLD_ACADEMY: ['ANIMAL', 'FALCON'], GOAT: ['ANIMAL', 'GOAT'], SHEEPG: ['ANIMAL', 'SHEEP'],
  HAREA: ['ANIMAL', 'HARE_BROWN'], HAREB: ['ANIMAL', 'HARE_GREY'], ARCTICHARE: ['ANIMAL', 'HARE_ARCTIC'], DEERX: ['ANIMAL', 'DEER'], TAPIR: ['ANIMAL', 'TAPIR'],
  PANTHER: ['ANIMAL', 'BLACK_PANTHER'], FLAMINGO: ['ANIMAL', 'FLAMINGO'], WMONKEY: ['ANIMAL', 'MONKEY'], PHEASANT: ['ANIMAL', 'PHEASANT'], TURKYG: ['ANIMAL', 'TURKEY'],
  ELK: ['ANIMAL', 'ELK'], BLACKBEAR: ['ANIMAL', 'BEAR_BLACK'], BROWNBEAR: ['ANIMAL', 'BEAR'], CAPYBARA: ['ANIMAL', 'CAPYBARA'],
  CAIMAN: ['ANIMAL', 'CAIMAN'], MACAW: ['ANIMAL', 'MACAW'], WALPACA: ['ANIMAL', 'ALPACA'], LLAMAA: ['ANIMAL', 'LLAMA'], LLAMAB: ['ANIMAL', 'LLAMA'], GUANACO: ['ANIMAL', 'GUANACO'], ARGALI: ['ANIMAL', 'ARGALI'],
  VULTURE: ['ANIMAL', 'VULTURE'], HAWKX: ['ANIMAL', 'HAWK'], CRANE: ['ANIMAL', 'CRANE'], IBEX: ['ANIMAL', 'IBEX'],
  DEER: ['ANIMAL', 'DEER'], BOAR: ['ANIMAL', 'BOAR'], WOLF: ['ANIMAL', 'WOLF'], HAWK: ['ANIMAL', 'FALCON'],
  MOUFLON: ['ANIMAL', 'MOUFLON'], LION: ['ANIMAL', 'LION'], TIGER: ['ANIMAL', 'TIGER'], RHINO: ['ANIMAL', 'RHINO'], KOMODO: ['ANIMAL', 'KOMODO'], ZEBRA: ['ANIMAL', 'ZEBRA'],
  COW_BROWN: ['ANIMAL', 'COW_BROWN'], COW_BLACK: ['ANIMAL', 'COW_BLACK'], COW_BROWN_AND_WHITE: ['ANIMAL', 'COW_BW'], COW_BLACK_AND_WHITE: ['ANIMAL', 'COW_BW'], BUFFALO: ['ANIMAL', 'BUFFALO'],
  // 🔴 [2026-10-13 动物核对抓出·已补] 鸵鸟素材就在库里，但 RMS 名 `OSTRICH` 一直没进别名表
  //    ⇒ 全图 26 只鸵鸟**一只都画不出来**（resolveNatureSprite 返 null，物件被静默丢掉）。
  OSTRICH: ['ANIMAL', 'OSTRICH'],
  // 🔴 [2026-10-13 第五阶段：气候专属点缀物] 枯骨残骸、墓冢碎石与杂物
  SKELA: ['NATURE', 'SKELETON'], GRAVES: ['NATURE', 'GRAVES'], BARRELS: ['NATURE', 'BARRELS'], CONDOR: ['ANIMAL', 'CONDOR'], RAVEN: ['ANIMAL', 'RAVEN'],
  // 🔴 [2026-10-30 审计 scratch/audit_unresolved_objects_20261030.py] 烘焙战场图里这些物件此前解析不出、被静默丢弃：
  //    FISHS 8810 个 / 634 张图、TURTLES 3113 个 / 216 张图；北极狼 / 海象 / 海豹 / 猞猁各若干。
  FISHS: ['RESOURCE', 'SHORE_FISH'], TURTLES: ['RESOURCE', 'BOX_TURTLES'],
  PERCH_FISH: ['RESOURCE', 'PERCH_FISH'], SALMON_FISH: ['RESOURCE', 'SALMON_FISH'], SNAPPER_FISH: ['RESOURCE', 'SNAPPER_FISH'], DORADO_FISH: ['RESOURCE', 'DORADO_FISH'],
  TUNA_FISH: ['RESOURCE', 'TUNA_FISH'], MARLIN_FISH: ['RESOURCE', 'MARLIN_FISH'], DOLPHIN: ['RESOURCE', 'DOLPHIN'],
  ARCTICWOLF: ['ANIMAL', 'WOLF_ARCTIC'], WALRUS: ['ANIMAL', 'WALRUS'], SEAL: ['ANIMAL', 'SEAL'], LYNX: ['ANIMAL', 'LYNX']
};

const NATURE_DIRS = new Set(`ACACIA ASIAN_MAPLE_AUTUMN ASIAN_MAPLE_GREEN ASIAN_PINE AUTUMN_OAK BAMBOO BAOBAB BARRELS BIRCH_AUTUMN BIRCH_GREEN BIRCH_WINTER BRAZILWOOD BUSH_GREEN BUSH_TREE_A BUSH_TREE_B BUSH_TREE_C CACTUS CHERRY_BLOSSOM CYPRESS CYPRESS_DEC DEAD_TREE DECAL_CRACK DECAL_CRATER DECAL_PATH_1 DECAL_PATH_2 DECAL_PATH_3 DECAL_PATH_4 DRAGON_TREE EUCALYPTUS FALLEN_LEAVES_MAPLE_AUTUMN FALLEN_LEAVES_MAPLE_RED FALLEN_LEAVES_PEACH FELLED_BAMBOO FELLED_BAOBAB FELLED_GENERIC FELLED_LUSH_BAMBOO FERNPATCH FLOWER FLOWERBED FLOWER_1 FLOWER_2 FLOWER_3 FLOWER_4 FORAGE_BUSH FORAGE_FRUIT FORAGE_PAPAYA FORAGE_PINEAPPLE GINKGO GRASS_DRY GRASS_DRY_PATCH GRASS_GREEN GRASS_GREEN_PATCH GRAVES GREEN_OAK ITALIAN_PINE JUNGLE LUSH_BAMBOO MANGROVE MINE_STONE MONKEY_PUZZLE OAK OLIVE OYSTERS PALM PEACH_BLOSSOM PINE PLANT PLANT_DEAD PLANT_JUNGLE PLANT_RAINFOREST RAINFOREST REEDS ROCK1 ROCK2 ROCK3 ROCK_BEACH ROCK_FORMATION1 ROCK_FORMATION2 ROCK_FORMATION3 ROCK_JUNGLE ROCK_LIMESTONE ROCK_PILLAR ROCK_SEA1 ROCK_SEA2 ROCK_MOSSY ROCK_SNOW RUGS SCENARIO_TREE_A SCENARIO_TREE_B SCENARIO_TREE_C SCENARIO_TREE_D SCENARIO_TREE_E SCENARIO_TREE_F SCENARIO_TREE_G SCENARIO_TREE_H SCENARIO_TREE_I SCENARIO_TREE_J SCENARIO_TREE_K SCENARIO_TREE_L SPRUCE SPRUCE_SNOW STUMP_BAMBOO STUMP_BAOBAB STUMP_GENERIC STUMP_LUSH_BAMBOO HEATHER KELP_SEAWEEDS SHRUB_GREEN SKELETON SNOW_AUTUMN_OAK SNOW_BIRCH SNOW_DEAD_TREE SNOW_PINE UNDERBRUSH UNDERBRUSH_JUNGLE UNDERBRUSH_RAINFOREST WATER_LILY WAX_PALM WEED WILLOW`.split(' '));

export function resolveNatureSprite(name: string): [string, string] | null {
  if (!name) return null;
  // 🔴 [2026-10-11 主人令] 先把这个悬崖删除，摆放不对 ⇒ 一律不解析悬崖
  // 🔴 [2026-10-19 主人令] 删除所有金矿元素（自动战斗无经济系统，不需要金矿）
  if (name.includes('CLIFF') || name === 'GOLDM' || name === 'MINE_GOLD' || name === 'GOLD_MINE') return null;
  // 🔴 [2026-11-23 主人令「删除战场中的羊」] 绵羊（SHEEPG）与山羊（GOAT）不进战术地图；
  //    烘焙图里这两个代号共 11271 个物件（SHEEPG 5250 / GOAT 6021，364＋419 张图有），这里一律返回 null 静默丢掉，
  //    与上面 CLIFF／金矿同一删法，不改烘焙数据、不动战略地图的家畜生态。
  if (name === 'SHEEPG' || name === 'GOAT') return null;
  if (NATURE_ALIAS[name]) return NATURE_ALIAS[name];
  if (NATURE_DIRS.has(name)) return ['NATURE', name];
  for (const t of [name, name.replace(/^TREE_/, ''), name.replace(/^TREE/, '')]) {
    if (NATURE_DIRS.has(t)) return ['NATURE', t];
  }
  return null;
}

const VS = `attribute vec2 aPos;
attribute vec2 aGUV;
attribute float aLight;
attribute float aElev;
attribute float aSlope;
uniform vec2 uRes;
uniform vec2 uCam;
uniform float uZoom;
varying vec2 vGUV;
varying vec2 vWorldPos;
varying float vLight;
varying float vElev;
varying float vSlope;

void main() {
  vGUV = aGUV;
  vWorldPos = aPos;
  vLight = aLight;
  vElev = aElev;
  vSlope = aSlope;
  vec2 p = (aPos + uCam) * uZoom;
  vec2 c = vec2(uRes.x * 0.5, uRes.y * 0.5);
  gl_Position = vec4((p.x - c.x) / c.x, -(p.y - c.y) / c.y, 0.0, 1.0);
}`;

const FS = `precision mediump float;
varying vec2 vGUV;
varying vec2 vWorldPos;
varying float vLight;
varying float vElev;
varying float vSlope;

uniform sampler2D uFieldTex;
uniform sampler2D uGrassTex;
uniform sampler2D uSandTex;
uniform sampler2D uForestTex;
uniform sampler2D uWaterTex;
uniform sampler2D uMoatWaterTex;
uniform sampler2D uDirtTex;
uniform sampler2D uDryTex;
// uPaintTex 每格 R＝图集槽号、G＝水地形、B＝渡口、A＝覆盖度；uPaintAtlas 4×4 张 DE 地形 512px 贴图
uniform sampler2D uPaintTex;
uniform sampler2D uPaintAtlas;
uniform float uMapSize;
uniform float uTime;
uniform float uIsIce;
uniform float uIsNaval;
uniform float uWetShoreStrength;
uniform float uMoatTintStrength;
uniform vec2 uNoiseOff;
uniform vec3 uSeasonTint;
uniform vec4 uSeasonGold;
uniform float uSeasonDryBias;
uniform vec3 uNightMultiply;
uniform vec4 uNightScreen;
uniform vec4 uLook; // 战场美化：x=力度（0＝关，夜战减半），yz=1/画布宽高，w=阴天程度（1＝没有阳光光斑）
uniform vec2 uFort; // 竞赛图要塞：x=中心离地图中线几格（0＝没有要塞），y=山脚离中心几格
uniform float uWet; // 地面湿到几成：0＝干，1＝湿透积水
uniform sampler2D uMudTex;   // 每格踩成泥的程度
uniform sampler2D uCloudTex; // 云影图，见 Scene13BattleLook.cloudSunMap

// 2D Simplex Noise (Ashima Arts)
vec3 permute(vec3 x) { return mod(((x*34.0)+1.0)*x, 289.0); }
float snoise(vec2 v){
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy) );
  vec2 x0 = v -   i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0 )) + i.x + vec3(0.0, i1.x, 1.0 ));
  vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
  m = m*m; m = m*m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );
  vec3 g;
  g.x  = a0.x  * x0.x  + h.x  * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

vec3 paintAtlasAt(float slot, vec2 uv) {
  vec2 cr = vec2(mod(slot, 4.0), floor(slot / 4.0));
  return texture2D(uPaintAtlas, (cr + clamp(uv, 0.002, 0.998)) / 4.0).rgb;
}

// ── 地面多材质交界平滑渐变算子（平滑渐变为主 + 轻度蒙版肌理过渡，消除生硬切边与512格线） ──
float deBlendMask(float s, float maskVal, float feather) {
  if (s <= 0.001) return 0.0;
  if (s >= 0.999) return 1.0;
  float softS = smoothstep(0.0, 1.0, s);
  float f = max(0.34, feather);
  float thresh = mix(f, 1.0 - f, maskVal);
  float masked = smoothstep(thresh - f, thresh + f, softS);
  return mix(softS, masked, 0.30);
}

void main() {
  vec2 fieldUV = clamp(vGUV / uMapSize, 0.001, 0.999);
  vec4 field = texture2D(uFieldTex, fieldUV);
  
  // 有机扰动：低频大尺度舒缓曲线打破方格阶梯，彻底消除高频毛刺锯齿，呈现圆润蜿蜒河岸
  float n1 = snoise(vGUV * 0.22 + uNoiseOff * 0.35);
  float n2 = snoise(vGUV * 0.50 - uNoiseOff * 0.25);
  // 格边高频颗粒微噪（水体波浪高光、碎浪泡沫与斜坡明暗保留用）
  float nMicro1 = snoise(vGUV * 2.4 + vec2(19.7, 43.1) + uNoiseOff);
  float nMicro2 = snoise(vGUV * 5.2 + vec2(67.3, 11.9) - uNoiseOff);
  float microGrain = nMicro1 * 0.65 + nMicro2 * 0.35;

  float wPerturb = field.r + n1 * 0.038 + n2 * 0.014;
  
  // 水体判定：清晰而蜿蜒的自然水际线（DE 风格，消除软喷枪涂抹感）
  float isWater = smoothstep(0.42, 0.48, wPerturb);
  float isDeepWater = smoothstep(0.56, 0.82, wPerturb);
  
  // 沙滩判定（近岸浅滩与干沙）
  float isSandRaw = clamp(field.g * 1.45 + smoothstep(0.22, 0.46, wPerturb) * 0.95, 0.0, 1.0) * (1.0 - isWater * 0.85);
  // 森林有机扰动：轻幅连续低频噪声让林缘自然蜿蜒、消除整格直边
  float fn1 = snoise(vGUV * 0.35 + vec2(27.4, 61.8) + uNoiseOff);
  float fn2 = snoise(vGUV * 0.75 + vec2(73.1, 14.5) - uNoiseOff);
  float fPerturb = field.b + fn1 * 0.045 + fn2 * 0.018;
  
  // 纹理与 DE overlay_mask 采样（RGB 为地面贴图、Alpha 通道无损打包 masks/*.png，1:1 无缝 512px 平铺）
  vec2 texUV = fract((vGUV * vec2(96.0, 48.0)) / 512.0);
  vec4 sGrass  = texture2D(uGrassTex, texUV);
  vec4 sSand   = texture2D(uSandTex, texUV);
  vec4 sForest = texture2D(uForestTex, texUV);
  vec4 sDirt   = texture2D(uDirtTex, texUV);
  vec4 sDry    = texture2D(uDryTex, texUV);
  vec3 colGrass  = sGrass.rgb;
  vec3 colSand   = sSand.rgb;
  vec3 colForest = sForest.rgb;
  vec3 colDirt   = sDirt.rgb;
  vec3 colDry    = sDry.rgb;
  float maskGrass  = sGrass.a;
  float maskSand   = sSand.a;
  float maskForest = sForest.a;
  float maskDirt   = sDirt.a;
  float maskDry    = sDry.a;
  
  // ── DE 原版多底图碎块交织与 blendomatic 边缘咬合机制（参照 F_seasons.inc LAYER_A/B/C） ──
  // 1. 多尺度地貌碎块（低频原野起伏 + 中频 DE 1000-clumps 碎块交织，随据点种子 uNoiseOff 变化）
  float tn1 = snoise(vGUV * 0.09 + vec2(11.3, 47.9) + uNoiseOff);
  float tn2 = snoise(vGUV * 0.24 + vec2(83.1, 29.5) - uNoiseOff * 1.37);
  float tn3 = snoise(vGUV * 0.58 + vec2(41.7, 92.3) + uNoiseOff * 0.73);
  float terrainPatch = tn1 * 0.50 + tn2 * 0.32 + tn3 * 0.18;
  
  // 2. 副地表二层泥斑与城基/官道（宽幅连续势场 + 域扭曲平滑渐变过渡）
  vec2 dirtWarp = vec2(n1 * 0.42 + n2 * 0.16, n2 * 0.38 - n1 * 0.14) / uMapSize;
  vec2 dirtUV = clamp(fieldUV + dirtWarp, 0.005, 0.995);
  float dirtFieldVal = texture2D(uFieldTex, dirtUV).a;
  float sDirtAmt = smoothstep(0.06, 0.72, dirtFieldVal);
  float grassOverDirt = deBlendMask(1.0 - sDirtAmt, maskGrass, 0.36);
  float dirtPeak = mix(0.72, 0.92, smoothstep(0.45, 0.85, dirtFieldVal));
  float dirtMix = (1.0 - grassOverDirt) * dirtPeak;
  
  // 3. 副地表一层宽幅柔和渐变过渡
  float sDryAmt = smoothstep(-0.08, 0.44, terrainPatch + uSeasonDryBias * 0.42);
  float dryEdge = deBlendMask(sDryAmt, maskDry, 0.38);
  float dryMix  = clamp(dryEdge * 0.88 + max(0.0, uSeasonDryBias - 0.18) * 0.28, 0.0, 1.0);
  
  // 4. 基底主地形与副地表一层咬合 + 全球气候带四季色彩调制（与战略地图 100% 同步）
  vec3 baseLand = mix(colGrass, colDry, dryMix);
  float baseLuma = dot(baseLand, vec3(0.299, 0.587, 0.114));
  vec3 goldTarget = uSeasonGold.rgb * clamp(baseLuma * 2.15, 0.55, 1.38);
  baseLand = mix(baseLand * uSeasonTint, goldTarget, uSeasonGold.a);
  
  // 5. 混入副地表二层与道路/城基裸土斑块
  vec3 landCol = mix(baseLand, colDirt, dirtMix);
  
  // 6. 森林底土与落叶垫底（宽幅平滑渐变过渡）
  float sForestAmt = smoothstep(0.12, 0.74, fPerturb);
  float forestOverGrass = 1.0 - deBlendMask(1.0 - sForestAmt, maskGrass, 0.36);
  float forestOverDirt  = deBlendMask(sForestAmt, maskForest, 0.36);
  float isForest = mix(forestOverGrass, forestOverDirt, dirtMix) * (1.0 - smoothstep(0.28, 0.45, wPerturb));
  vec3 forTinted = mix(colForest, colForest * uSeasonTint, 0.45);
  landCol = mix(landCol, forTinted, isForest);
  
  // 7. 水际沙滩与退潮湿沙带平滑渐变过渡
  float sSandAmt = smoothstep(0.08, 0.76, isSandRaw);
  float grassOverSand = deBlendMask(1.0 - sSandAmt, maskGrass, 0.38);
  float sandBlend = 1.0 - grassOverSand;
  landCol = mix(landCol, colSand, sandBlend);
  // 退潮湿沙带：近水际沙土受潮汐润泽，颜色加深呈润泽暗黄色
  float wetShore = smoothstep(0.32, 0.46, wPerturb);
  vec3 wetSandCol = colSand * vec3(0.76, 0.70, 0.60);
  vec3 riverbedCol = colSand * vec3(0.85, 0.81, 0.72);
  landCol = mix(landCol, wetSandCol, wetShore * uWetShoreStrength);

  // 8. 地图编辑器手绘 DE 地形：相邻四格按距离加权混合，边缘加低频扰动咬合
  vec2 pc = vGUV - 0.5;
  vec2 pi0 = floor(pc), pf = pc - pi0;
  vec3 paintSum = vec3(0.0);
  float paintCov = 0.0, paintWet = 0.0, paintFord = 0.0, paintTrack = 0.0;
  for (int k = 0; k < 4; k++) {
    vec2 o = vec2(mod(float(k), 2.0), floor(float(k) / 2.0));
    vec4 ps = texture2D(uPaintTex, (pi0 + o + 0.5) / uMapSize);
    float w = mix(1.0 - pf.x, pf.x, o.x) * mix(1.0 - pf.y, pf.y, o.y) * ps.a;
    if (w > 0.0) {
      paintSum += w * paintAtlasAt(floor(ps.r * 255.0 + 0.5), texUV);
      paintCov += w;
      paintWet += w * ps.g;
      paintFord += w * ps.g * ps.b;
      paintTrack += w * (1.0 - ps.g) * ps.b;
    }
  }
  vec3 paintCol = paintSum / max(paintCov, 0.0001);
  float paintWetMix = paintWet / max(paintCov, 0.0001);
  float paintTrackMix = paintTrack / max(paintCov, 0.0001);
  float paintAmt = smoothstep(0.22, 0.78, paintCov + (n1 * 0.12 + n2 * 0.08 + microGrain * 0.05) * step(0.001, paintCov) * step(paintCov, 0.999));
  vec3 trackCol = mix(paintCol * vec3(0.62, 0.56, 0.44), colDirt * 0.76, 0.38);
  vec3 landPaintCol = mix(paintCol, trackCol, paintTrackMix * 0.92);
  landCol = mix(landCol, landPaintCol, paintAmt * (1.0 - paintWetMix));
  
  // ── 水体与冬季冰面渲染（保留气候水体贴图本色 + 深浅渐变 + 冰面静止质感） ──
  vec3 waterCol;
  float fordAmount = smoothstep(0.14, 0.80, paintFord);
  float waterDepthMix = smoothstep(0.42, 0.72, wPerturb) * (1.0 - fordAmount * 0.32);
  isDeepWater *= 1.0 - fordAmount * 0.65;
  if (uIsIce > 0.5) {
    // 冬季封冻冰面：静止无流动波浪，保留 ic2/ice 冰层纹理与岸边霜雪柔和过渡
    vec3 iceTex1 = texture2D(uWaterTex, texUV).rgb;
    vec3 iceTex2 = texture2D(uWaterTex, fract(vGUV * 0.18 + vec2(0.13, 0.29))).rgb;
    vec3 iceBody = mix(iceTex1, iceTex2, 0.35) * (1.02 + 0.06 * n1);
    waterCol = mix(riverbedCol, iceBody, 0.35 + waterDepthMix * 0.65);
    float frostBand = smoothstep(0.38, 0.48, wPerturb) * (1.0 - smoothstep(0.48, 0.58, wPerturb));
    waterCol = mix(waterCol, vec3(0.92, 0.96, 1.0), frostBand * 0.40);
  } else {
    // 液态水体：借鉴 AoE2 DE water_def.json 水体着色管线
    // 1. 严格按等轴测 2:1 像素比例 (96×48 / 512) 采样水体贴图，彻底消除横向 2× 拉伸与放大模糊
    vec2 baseWaterUV = (vGUV * vec2(96.0, 48.0)) / 512.0;
    vec2 isoP = vGUV * vec2(1.0, 0.5);
    // 🔴 [2026-10-21 主人令「淡水一种，海水一种」] 护城河格（field.b 标记）改采淡水色贴图 uMoatWaterTex；其余水格用本图主水色 uWaterTex
    float moatMark = smoothstep(0.02, 0.09, field.b);

    // 2. DE 三层法线波浪扰动（normal0 主涌 + normal1 交叉次波 + normal_detail 微波，统一顺风向从左向右推进）
    float phaseWarp = n1 * 0.90 + n2 * 0.48;
    float p0 = dot(isoP, vec2(3.1, 5.2)) + phaseWarp - uTime * 1.25;
    float p1 = dot(isoP, vec2(4.4, -3.9)) - phaseWarp * 0.82 - uTime * 0.95;
    float p2 = dot(isoP, vec2(-6.2, 7.4)) + nMicro1 * 0.85 + uTime * 1.75;
    vec2 waveGrad = vec2(3.1, 5.2) * cos(p0) * 0.46
                  + vec2(4.4, -3.9) * cos(p1) * 0.34
                  + vec2(-6.2, 7.4) * cos(p2) * 0.20
                  + vec2(nMicro1, nMicro2) * 1.25;
    float waveAmp = mix(0.030, 0.052, isDeepWater) * (1.0 - moatMark * 0.35);
    vec3 waterNormal = normalize(vec3(-waveGrad.x * waveAmp, -waveGrad.y * waveAmp, 1.0));

    // 3. 双层顺风同向（从左向右）微差交叉流动水纹采样，叠加法线微扰动呈现自然细密水波
    vec2 navalWarp = uIsNaval > 0.5 ? vec2(n1 * 0.32 + n2 * 0.16, n2 * 0.26 - n1 * 0.14) : vec2(0.0);
    vec2 wuv1 = fract(baseWaterUV * 0.96 + vec2(-uTime * 0.016, -uTime * 0.005) + waterNormal.xy * 0.055 + navalWarp);
    vec2 wuv2 = fract(baseWaterUV * 1.24 + vec2(-uTime * 0.011, uTime * 0.006) - waterNormal.xy * 0.045 - navalWarp * 0.7);
    vec3 wave1 = mix(texture2D(uWaterTex, wuv1).rgb, texture2D(uMoatWaterTex, wuv1).rgb, moatMark);
    vec3 wave2 = mix(texture2D(uWaterTex, wuv2).rgb, texture2D(uMoatWaterTex, wuv2).rgb, moatMark);
    vec3 rawWater = (wave1 + wave2) * 0.5;
    if (uIsNaval > 0.5) {
      // 海战外海：混入旋转错开的大尺度远景波纹打破 512px 平铺重复感，并沉降为深邃海蓝与大洋深浅明暗起伏
      vec2 wuvFar = fract(vec2(baseWaterUV.x * 0.41 - baseWaterUV.y * 0.19, baseWaterUV.x * 0.19 + baseWaterUV.y * 0.41) + vec2(-uTime * 0.006, -uTime * 0.003) - navalWarp * 0.55);
      vec3 waveFar = texture2D(uWaterTex, wuvFar).rgb;
      rawWater = mix(rawWater, waveFar, 0.42);
    }
    float luma = dot(rawWater, vec3(0.299, 0.587, 0.114));
    float liftScale = uIsNaval > 0.5 ? 0.92 : (luma < 0.26 ? 1.44 : 1.10);
    vec3 shallowBody = clamp(rawWater * (liftScale * 1.10) + vec3(0.03, 0.07, 0.07), 0.0, 1.0);
    vec3 deepBody = clamp(rawWater * (liftScale * 0.90), 0.0, 1.0);
    if (uIsNaval > 0.5) {
      float oceanMottle = 0.84 + 0.32 * (n1 * 0.65 + n2 * 0.35);
      vec3 oceanTint = mix(vec3(0.06, 0.21, 0.35), vec3(0.11, 0.31, 0.45), clamp(n1 * 0.7 + n2 * 0.3 + 0.35, 0.0, 1.0));
      shallowBody = mix(shallowBody * vec3(0.76, 0.94, 1.08), oceanTint * 1.18, 0.32);
      deepBody = mix(deepBody * vec3(0.58, 0.80, 1.05), oceanTint * oceanMottle, 0.58);
    }
    vec3 waterBody = mix(shallowBody, deepBody, isDeepWater);

    // 4. 浅滩水下河床折射与通透度层次（DE 风格：近岸浅滩清澈见底并随水波微折射沙床，向外海逐渐深沉）
    vec2 refractUV = fract(texUV + waterNormal.xy * (0.042 * (1.0 - waterDepthMix)));
    vec3 refractedBed = texture2D(uSandTex, refractUV).rgb * vec3(0.85, 0.81, 0.72);
    refractedBed = mix(refractedBed, paintCol * vec3(0.74, 0.78, 0.76), fordAmount * 0.72);
    vec3 shallowTintedBed = mix(refractedBed, shallowBody, mix(0.36, 0.52, fordAmount));
    waterCol = mix(shallowTintedBed, waterBody, waterDepthMix);

    // 5. DE water_def.json 阳光漫反射明暗、天光菲涅尔反射与狭长波峰高光（sun_direction = [0.7, -0.68, 0.45]）
    vec3 sunDir = normalize(vec3(0.70, -0.68, 0.45));
    vec3 viewDir = normalize(vec3(0.0, -0.50, 0.866));
    vec3 halfVec = normalize(sunDir + viewDir);
    float ndotl = clamp(dot(waterNormal, sunDir), 0.0, 1.0);
    waterCol *= (0.91 + 0.18 * ndotl);

    float fresnel = pow(1.0 - clamp(dot(waterNormal, viewDir), 0.0, 1.0), 3.0);
    waterCol = mix(waterCol, vec3(0.65, 0.79, 0.87), fresnel * 0.18);

    float ndoth = clamp(dot(waterNormal, halfVec), 0.0, 1.0);
    float specSheen = pow(ndoth, 28.0) * 0.10;
    float specGlint = pow(ndoth, 92.0) * smoothstep(0.08, 0.62, nMicro2) * 0.32;
    float shimmer = (specSheen + specGlint) * (1.0 - isDeepWater * 0.30);
    waterCol += vec3(0.95, 0.97, 1.0) * shimmer;

    // 战术近景可读性：用沿顺风流向（从左向右，-uTime）拉伸的噪声形成断续细波，与风向、旗帜、漂尸严格一致。
    // 波峰只取较窄的一段并限制亮度；浅水更柔和，避免大块亮斑或水面发光。
    vec2 rippleUV = isoP * vec2(2.2, 8.6) + vec2(-uTime * 0.14, -uTime * 0.03);
    float rippleNoise = snoise(rippleUV + vec2(phaseWarp * 0.35, phaseWarp * 0.18));
    float rippleCrest = smoothstep(0.38, 0.76, rippleNoise);
    float rippleTrough = smoothstep(0.38, 0.76, -rippleNoise);
    float rippleVisibility = mix(0.62, 1.0, isDeepWater);
    waterCol *= 1.0 + (rippleCrest * 0.06 - rippleTrough * 0.025) * rippleVisibility;
    waterCol += vec3(0.55, 0.75, 0.82) * rippleCrest * 0.055 * rippleVisibility;

    // 🔴 [2026-10-21 主人报「护城河水有点蓝，有浅色的水吗」] 护城河格在 field.b 里写了个很小的标记（0.12，远低于森林阈值，水格本无森林），
    //    只在护城河上把水色往浅青绿（DE 浅滩 Shallows 的清透感）调淡；河、湖、海不带标记，不受影响。
    waterCol = mix(waterCol, vec3(0.58, 0.76, 0.72) + vec3(0.90, 0.95, 1.0) * shimmer, moatMark * uMoatTintStrength);

    // 6. 岸边动态拍岸涌浪与碎浪泡沫（DE 标志性动态浪花，随潮汐向沙滩推涌，带颗粒泡沫消散）
    float waveTide = sin(-uTime * 1.45 + (isoP.x * 0.8 + isoP.y * 1.4) * 0.35 + n1 * 0.8) * 0.020;
    float waveFront = 0.435 + waveTide;
    float surgeDist = abs(wPerturb - waveFront);
    float waveSurge = 1.0 - smoothstep(0.004, 0.030, surgeDist);
    float foamNoise = snoise(isoP * 3.6 + vec2(-uTime * 0.25, -uTime * 0.06)) * 0.65 + nMicro2 * 0.35;
    float shoreFoam = waveSurge * smoothstep(-0.15, 0.55, foamNoise);
    float shoreLine = smoothstep(0.42, 0.45, wPerturb) * (1.0 - smoothstep(0.45, 0.48, wPerturb)) * clamp(0.32 + 0.30 * foamNoise, 0.0, 0.75);
    float totalFoam = clamp(shoreFoam + shoreLine, 0.0, 1.0);
    waterCol = mix(waterCol, vec3(0.95, 0.98, 1.0), totalFoam * 0.68);
    waterCol = mix(waterCol, paintCol * (0.91 + 0.18 * ndotl) + vec3(0.95, 0.97, 1.0) * shimmer, paintAmt * paintWetMix * 0.65 * (1.0 - fordAmount));
  }
  
  // 🔴 [2026-12-23 主人「最上内层的高地不明显」「改，就按这三条做」] 竞赛图要塞的坡只有一格宽，照山丘那套明暗会晕开到整座台面。
  //    要塞的 vLight、vSlope 由 fortShade 单独算好：vSlope 台面 0、坡腰 1；这里只把坡面换成土石，草皮在坡沿参差盖下来。
  float fortIn = 0.0;
  if (uFort.x > 0.0) {
    vec2 fd = abs(vec2(abs(vGUV.x - uMapSize * 0.5) - uFort.x, vGUV.y - uMapSize * 0.5));
    fortIn = 1.0 - smoothstep(uFort.y, uFort.y + 1.5, fd.x + fd.y);
    if (fortIn > 0.0) {
      float fortFace = smoothstep(0.10, 0.90, vSlope + (n2 * 0.9 + nMicro1 * 0.5) * vSlope * (1.0 - vSlope));
      float fortGully = snoise(vec2((fd.x - fd.y) * 1.7, vSlope * 0.35));   // 顺坡往下的冲沟
      vec3 fortEarth = mix(colDirt, colDry, 0.20) * vec3(0.94, 0.87, 0.79) * (1.0 + microGrain * 0.10 + fortGully * 0.10);
      landCol = mix(landCol, fortEarth, fortFace * 0.88 * fortIn);
    }
  }

  // ── DE 高地斜坡立体边坡土石肌理与坡脚体积暗部（台地长草、斜坡透出裸土碎石肌理） ──
  if ((vSlope > 0.012 || vElev > 0.02) && isWater < 0.25 && fortIn < 1.0) {
    float flatBaseLight = 1.0 + min(0.07, vElev * 0.022);
    float slopeDiff = abs(vLight - flatBaseLight);
    // 🔴 [2026-10-31 主人报「有的贴图之间出现直线，直角，应该是圆滑、渐变的边缘」]
    //    原来 aSlope 传的是「单格四角最大落差」（每格一个常数）⇒ 土石肌理整格翻色，格边就是一条直线、格角就是直角。
    //    现在 aSlope 是**逐角平滑坡势场**（见 cornerSlope），经顶点插值后是连续渐变，再叠低频噪声让坡脚蜿蜒咬合，
    //    与 DE blendomatic 的边缘观感一致：只有平滑过渡，没有整格色块。
    float slopeField = vSlope + n2 * 0.016 + n1 * 0.010;
    float slopeFromGeom = smoothstep(0.030, 0.160, slopeField);
    float isSlopeFace = clamp(max(smoothstep(0.02, 0.12, slopeDiff), slopeFromGeom * 0.88), 0.0, 1.0);
    float slopeEdge = 1.0 - deBlendMask(1.0 - smoothstep(0.08, 0.76, isSlopeFace), maskGrass, 0.38);
    // 斜坡面自然透出粗粝边坡土石肌理（泥土与旱草碎石交织），使高地四周坡面拥有坚实立体感
    vec3 slopeEarth = mix(colDirt, colDry, 0.35) * (0.95 + microGrain * 0.07);
    landCol = mix(landCol, slopeEarth, slopeEdge * 0.58 * (1.0 - fortIn));

    // 坡脚柔和体积暗部（衬托高地从平原拔地而起，无等高线细圈）
    float footAO = smoothstep(0.02, 0.22, vElev) * (1.0 - smoothstep(0.22, 0.62, vElev));
    landCol *= (1.0 - footAO * 0.13 * (1.0 - fortIn));
  }

  // 最终合成与高程坡度光照（原版 DE 自然地形光照）
  vec3 finalCol = mix(landCol, waterCol, isWater) * vLight;
  finalCol = finalCol * uNightMultiply;
  vec3 screenCol = uNightScreen.rgb * uNightScreen.a;
  finalCol = finalCol + screenCol - finalCol * screenCol;
  // 战场美化：云影与阳光的明暗光斑、踩出来的泥地、雨天的积水、四角收暗；关着时逐像素原样
  if (uLook.x > 0.0) {
    float lookLum = dot(finalCol, vec3(0.299, 0.587, 0.114));
    // 明暗两色：暗处一律偏冷的灰绿、亮处偏暖，好跟暖色的兵拉开。暗处不许压过七成：兵模本身就暗，地再暗就分不出来
    float lookWarm = smoothstep(-0.02, 0.12, (finalCol.r + finalCol.g) * 0.5 - finalCol.b);
    float lookGreen = smoothstep(-0.03, 0.04, finalCol.g - finalCol.r);
    vec3 lookShade = mix(vec3(0.70, 0.76, 0.84), mix(vec3(0.68, 0.72, 0.68), vec3(0.64, 0.74, 0.66), lookGreen), lookWarm);
    vec3 lookLit = mix(vec3(1.02, 1.00, 0.96), mix(vec3(1.08, 1.01, 0.86), vec3(1.10, 1.03, 0.78), lookGreen), lookWarm);
    float lookSun = texture2D(uCloudTex, fract(vGUV / uMapSize - vec2(uTime * ${(CLOUD_DRIFT / TW).toFixed(4)} / uMapSize, 0.0))).r;
    lookSun = mix(lookSun, 0.45, uLook.w);
    vec3 lookCol = mix(finalCol, vec3(lookLum), 0.14) * mix(lookShade, lookLit, lookSun);
    // 泥地：噪声打散边缘，没踩过的格子恒为 0；沙地本就是土色，只浅浅压一层
    float lookMud = texture2D(uMudTex, fieldUV).r * (1.0 + 0.32 * n2 + 0.22 * nMicro1);
    lookMud = smoothstep(0.22, 0.70, lookMud) * (1.0 - isWater) * mix(0.66, 0.42, lookWarm * (1.0 - lookGreen));
    lookCol = mix(lookCol, min(lookLum, 0.5) * vec3(0.98, 0.82, 0.62) * mix(0.78, 1.00, lookSun), lookMud);
    // 雨天：地面湿透发深；平地的低洼处、路上、踩烂的地方积水，水面映着灰白的天，雨点落下起一圈圈细纹
    if (uWet > 0.0) {
      float wetLand = uWet * (1.0 - isWater);
      float wetLow = tn3 * 0.42 + n2 * 0.38 + nMicro1 * 0.10 + dirtMix * 0.24 + lookMud * 0.40;
      float puddle = smoothstep(0.32, 0.43, wetLow) * (1.0 - smoothstep(0.02, 0.10, vSlope)) * wetLand;
      lookCol *= 1.0 - 0.17 * wetLand;
      vec2 dropP = vGUV * 4.5;
      vec2 dropCell = floor(dropP);
      float dropSeed = fract(sin(dot(dropCell, vec2(12.9898, 78.233))) * 437.585);
      float dropAge = fract(uTime * 0.8 + dropSeed);
      float dropDist = length(dropP - dropCell - 0.5);
      float dropRing = (1.0 - smoothstep(0.0, 0.07, abs(dropDist - dropAge * 0.42))) * (1.0 - dropAge);
      vec3 puddleCol = mix(lookCol * 0.62, vec3(0.50, 0.55, 0.59), 0.50 + 0.12 * nMicro2) + vec3(0.13) * dropRing;
      lookCol = mix(lookCol, puddleCol, puddle * 0.80);
    }
    vec2 lookEdge = gl_FragCoord.xy * uLook.yz * 2.0 - 1.0;
    lookCol *= 1.0 - 0.28 * smoothstep(0.62, 1.25, length(lookEdge));
    finalCol = mix(finalCol, lookCol, uLook.x);
  }
  gl_FragColor = vec4(clamp(finalCol, 0.0, 1.0), 1.0);
}`;

/**
 * 🔴 [2026-11-09 主人报进战术卡] 着色器程序按 GL 上下文缓存：战术地面画布只建一次（Scene13WarLayer.attach 幂等），
 *    原来每场 new 图层都 mkProgram 重编（实测 ~300ms 主线程 + 更多驱动侧）、destroy 时删掉。VS/FS 是常量，复用结果相同；
 *    上下文丢失或程序失效时自动重编。
 */
const PROGRAM_CACHE = new WeakMap<WebGLRenderingContext, WebGLProgram>();
function getProgram(gl: WebGLRenderingContext): WebGLProgram {
  const hit = PROGRAM_CACHE.get(gl);
  if (hit && !gl.isContextLost() && gl.isProgram(hit)) return hit;
  const p = mkProgram(gl);
  PROGRAM_CACHE.set(gl, p);
  return p;
}

function mkProgram(gl: WebGLRenderingContext): WebGLProgram {
  const mk = (t: number, s: string) => {
    const sh = gl.createShader(t)!;
    gl.shaderSource(sh, s);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error(info || 'Shader compile error');
    }
    return sh;
  };
  const p = gl.createProgram()!;
  gl.attachShader(p, mk(gl.VERTEX_SHADER, VS));
  gl.attachShader(p, mk(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(p);
    gl.deleteProgram(p);
    throw new Error(info || 'Program link error');
  }
  return p;
}

export function transposeMapData(d: any): any {
  if (!d || !d.width || !d.height || d.noTranspose) return d;
  const w = d.width, h = d.height;
  const transposeArray = (arr: any) => {
    if (!arr || !arr.length) return arr;
    const out = new Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        out[x * h + y] = arr[y * w + x];
      }
    }
    return Array.isArray(arr) ? out : new (arr.constructor as any)(out);
  };
  const newObjs = (d.objects || []).map((o: any) => {
    const no = { ...o };
    no.x = o.y;
    no.y = o.x;
    no.cell = Math.floor(no.y) * h + Math.floor(no.x);
    return no;
  });
  return {
    ...d,
    width: h,
    height: w,
    terrain: transposeArray(d.terrain),
    layer: transposeArray(d.layer),
    elev: transposeArray(d.elev),
    passable: transposeArray(d.passable),
    speed: transposeArray(d.speed),
    objects: newObjs,
  };
}

const GROUND_TEXTURE_CACHE = new Map<string, Promise<HTMLImageElement | null>>();
const GROUND_TEXTURE_CACHE_MAX = 72;

export type GroundMaskSlot = 'grass' | 'sand' | 'forest' | 'dirt' | 'dry';

const DE_TILE_OVERLAY_MASK: Readonly<Record<string, string>> = {
  snf: 'snow_underbrush.png',
  snd: 'snow_light.png',
  sn2: 'snow_strong.png',
  sno: 'snow.png',
  ic2: 'ice.png',
  ic3: 'ice.png',
  ice: 'ice.png',
  ice_beach: 'ice.png',
  gr6: 'jungle.png',
  fo2: 'leaves_jungle.png',
  for: 'leaves.png',
  underbrush_leaves: 'leaves.png',
  o_fo2: 'leaves.png',
  grs: 'grass.png',
  gr2: 'grass.png',
  gr3: 'grass.png',
  gr5: 'grass.png',
  gr7: 'grass.png',
  gr8: 'grass.png',
  gr9: 'grass.png',
  o_gr4: 'grass.png',
  pc1: 'grass.png',
  pc2: 'grass.png',
  pc3: 'grass.png',
  rd1: 'road_broken.png',
  rd2: 'road_broken.png',
  rd5: 'road_broken.png',
  rd1_plaza: 'road_broken.png',
  rd2_plaza: 'road_broken.png',
  rck_plaza: 'road_broken.png',
  sr2_plaza: 'road_broken.png',
  pm1_plaza: 'road_broken.png',
  rck: 'gravel.png',
  ds5: 'gravel.png',
  gravel_default: 'gravel.png',
  gravel_wet: 'gravel.png',
  rock_wet: 'gravel.png',
  bch: 'beach.png',
  bc2: 'beach.png',
  bc3: 'beach.png',
  bc4: 'beach.png',
  beach_wet: 'beach.png',
};

/** 解析贴图对应的 DE 原生 512px overlay_mask 文件名（public/SUCAI_TERRAIN/masks/*.png）。 */
export function resolveDeOverlayMaskName(tile: string, slot: GroundMaskSlot): string {
  const mapped = DE_TILE_OVERLAY_MASK[tile];
  if (mapped) return mapped;
  if (slot === 'forest') return 'leaves.png';
  if (slot === 'sand') return 'beach.png';
  if (slot === 'grass') return 'grass.png';
  return 'dirt.png';
}

export interface PackedTileMaskPixels {
  width: number;
  height: number;
  pixels: Uint8Array;
}

const PACKED_TILE_MASK_CACHE = new Map<string, PackedTileMaskPixels>();
const PACKED_TILE_MASK_CACHE_MAX = 36;
let maskPackCanvas: HTMLCanvasElement | null = null;

function getMaskPackCtx(w: number, h: number): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!maskPackCanvas) maskPackCanvas = document.createElement('canvas');
  if (maskPackCanvas.width !== w) maskPackCanvas.width = w;
  if (maskPackCanvas.height !== h) maskPackCanvas.height = h;
  return maskPackCanvas.getContext('2d', { willReadFrequently: true });
}

/**
 * 将地面 RGB 贴图与 DE 原生 512px 蒙版 R 通道无损打包为 RGBA 字节数组；
 * 直接上传 Uint8Array 而不经 Canvas2D putImageData，彻底避免 alpha 预乘把草缘暗素 RGB 清零。
 */
export function packTileRgbaWithMask(
  tileImg: HTMLImageElement,
  maskImg: HTMLImageElement | null,
  cacheKey: string,
): PackedTileMaskPixels | null {
  const hit = PACKED_TILE_MASK_CACHE.get(cacheKey);
  if (hit) {
    PACKED_TILE_MASK_CACHE.delete(cacheKey);
    PACKED_TILE_MASK_CACHE.set(cacheKey, hit);
    return hit;
  }
  const w = Math.max(1, tileImg.width || tileImg.naturalWidth || 512);
  const h = Math.max(1, tileImg.height || tileImg.naturalHeight || 512);
  const ctx = getMaskPackCtx(w, h);
  if (!ctx) return null;
  try {
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(tileImg, 0, 0, w, h);
    const pixels = new Uint8Array(ctx.getImageData(0, 0, w, h).data);
    if (maskImg && (maskImg.width || maskImg.naturalWidth)) {
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(maskImg, 0, 0, w, h);
      const maskData = ctx.getImageData(0, 0, w, h).data;
      for (let i = 3; i < pixels.length; i += 4) pixels[i] = maskData[i - 3];
    } else {
      for (let i = 3; i < pixels.length; i += 4) pixels[i] = 128;
    }
    const packed: PackedTileMaskPixels = { width: w, height: h, pixels };
    PACKED_TILE_MASK_CACHE.set(cacheKey, packed);
    while (PACKED_TILE_MASK_CACHE.size > PACKED_TILE_MASK_CACHE_MAX) {
      const oldest = PACKED_TILE_MASK_CACHE.keys().next().value;
      if (oldest === undefined) break;
      PACKED_TILE_MASK_CACHE.delete(oldest);
    }
    return packed;
  } catch {
    return null;
  }
}

/** 地面贴图是只读素材：跨场复用已解码 Image；每场只重建自己的 WebGLTexture，不共享 GPU 状态。 */
function loadImg(u: string): Promise<HTMLImageElement | null> {
  const hit = GROUND_TEXTURE_CACHE.get(u);
  if (hit) {
    GROUND_TEXTURE_CACHE.delete(u);
    GROUND_TEXTURE_CACHE.set(u, hit);
    return hit;
  }
  const job = new Promise<HTMLImageElement | null>((res) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => res(null);
    i.src = u;
  });
  GROUND_TEXTURE_CACHE.set(u, job);
  void job.then((img) => {
    if (!img) GROUND_TEXTURE_CACHE.delete(u);
    while (GROUND_TEXTURE_CACHE.size > GROUND_TEXTURE_CACHE_MAX) {
      const oldest = GROUND_TEXTURE_CACHE.keys().next().value;
      if (oldest === undefined) break;
      GROUND_TEXTURE_CACHE.delete(oldest);
    }
  });
  return job;
}

/** 把源图与文件名挂在纹理上，供探针读「这一场到底用了哪张图」（无行为影响） */
export function attachTexImage(tex: WebGLTexture, img: any, tile?: string): WebGLTexture {
  (tex as any).__probeImg = img;
  if (tile) (tex as any).__probeTile = tile;
  return tex;
}

/** 0→1 的平滑插值（clamp + smoothstep），坡势场与坡面光照的连续权重都用它 */
function smooth01(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function separableBlur2D(src: Float32Array, N: number, weights: readonly number[], K: number): Float32Array {
  const tmp = new Float32Array(N * N);
  const dst = new Float32Array(N * N);

  for (let y = 0; y < N; y++) {
    const row = y * N;
    for (let x = 0; x < N; x++) {
      let sum = 0;
      for (let k = -K; k <= K; k++) {
        const sx = Math.min(N - 1, Math.max(0, x + k));
        sum += src[row + sx] * weights[k + K];
      }
      tmp[row + x] = sum;
    }
  }

  for (let x = 0; x < N; x++) {
    for (let y = 0; y < N; y++) {
      let sum = 0;
      for (let k = -K; k <= K; k++) {
        const sy = Math.min(N - 1, Math.max(0, y + k));
        sum += tmp[sy * N + x] * weights[k + K];
      }
      dst[y * N + x] = sum;
    }
  }

  return dst;
}

function blurGrid2D(src: Float32Array, N: number): Float32Array {
  return separableBlur2D(src, N, [0.061, 0.121, 0.198, 0.240, 0.198, 0.121, 0.061], 3);
}

/** 约 1 格宽的紧凑斜坡势场卷积（对应 DE blendomatic 单格边界过渡带）。 */
export function blurBevel1Tile(src: Float32Array, N: number): Float32Array {
  return separableBlur2D(src, N, [0.09, 0.24, 0.34, 0.24, 0.09], 2);
}

const FLOATS_PER_VERT = 7;
const STRIDE = FLOATS_PER_VERT * 4;

/**
 * 🔴 [2026-11-09 主人报进战术卡] 团块生长（growCohesiveClump）用的格子集合：行为与 Set<number> 完全相同
 * （插入序、迭代、size 全走父类），只是 has 读字节数组。原来 count5x5 每格 25 次 Set.has，
 * 加上每长完一团全图扫一遍，进战术实测 0.9~1.2 秒。
 */
class GridSet extends Set<number> {
  private readonly m: Uint8Array;
  constructor(n: number) { super(); this.m = new Uint8Array(n); }
  override add(v: number): this { if (v >= 0 && v < this.m.length) this.m[v] = 1; return super.add(v); }
  override delete(v: number): boolean { if (v >= 0 && v < this.m.length) this.m[v] = 0; return super.delete(v); }
  override clear(): void { this.m.fill(0); super.clear(); }
  override has(v: number): boolean { return (v >= 0 && v < this.m.length) ? this.m[v] === 1 : super.has(v); }
}

/** 网格上的纯判定函数按格记忆（同一组参数下结果不变；越界坐标照常现算） */
function memoGrid(N: number, fn: (gx: number, gy: number) => boolean): (gx: number, gy: number) => boolean {
  const memo = new Int8Array(N * N).fill(-1);
  return (gx, gy) => {
    if (gx >= 0 && gx < N && gy >= 0 && gy < N && Number.isInteger(gx) && Number.isInteger(gy)) {
      const i = gy * N + gx;
      const v = memo[i];
      if (v !== -1) return v === 1;
      const r = fn(gx, gy);
      memo[i] = r ? 1 : 0;
      return r;
    }
    return fn(gx, gy);
  };
}

export class Scene13GroundLayerGL {
  public readonly gl: WebGLRenderingContext;
  private readonly prog: WebGLProgram;
  private readonly loc: Record<string, number | WebGLUniformLocation>;
  private readonly canvas: HTMLCanvasElement;
  public readonly data: any;
  private readonly N: number;
  private readonly offX: number;

  private fieldTex: WebGLTexture | null = null;
  /** 地图编辑器手绘地形（见着色器第 8 步）；没画过也建全零贴图，保证采样器有图 */
  private paintPixels: Uint8Array | null = null;
  private paintTex: WebGLTexture | null = null;
  private paintDirty = false;
  private paintAtlasTex: WebGLTexture | null = null;
  private paintAtlasCanvas: HTMLCanvasElement | null = null;
  /** 槽号 → DE 地形 id（最多 16 种） */
  public readonly paintSlots: Array<number | string> = [];
  private paintSlotLoading = new Map<number | string, Promise<number>>();
  private fieldPixels: Uint8Array | null = null;
  private fieldDirty = false;
  private elevStale = false;
  private get elevDirty(): boolean { return this.elevStale; }
  /** 高程或水面一改，细分高程网格就作废，免得兵和树站在旧坡面上 */
  private set elevDirty(v: boolean) { this.elevStale = v; if (v) this.fineElev = this.softCorner = null; }
  /** 每格细分 FINE 段的圆滑高程（rebuildBuffers 建网时算好）；兵、树、建筑取的就是画出来的那个面 */
  private fineElev: Float32Array | null = null;
  /** 不许磨圆的角点（1＝照原高度直线连）：整平过的地基、竞赛图要塞的台阶；水面另外自动避开 */
  public hardCorner: Uint8Array | null = null;
  /** 竞赛图左右两座菱形要塞：center=中心离地图中线几格，foot=山脚离中心几格，step=每道坡高几级，elev=横竖离中心 dx、dy 格处的高度 */
  public fort: { center: number; foot: number; step: number; elev(dx: number, dy: number): number } | null = null;
  /** 每个角点磨圆几成：0＝照原样（hardCorner 或挨着水），1＝磨圆；用到时才算 */
  private softCorner: Float32Array | null = null;
  private indexBuf: WebGLBuffer | null = null;
  private grassTex: WebGLTexture | null = null;
  private sandTex: WebGLTexture | null = null;
  private forestTex: WebGLTexture | null = null;
  private waterTex: WebGLTexture | null = null;
  private moatWaterTex: WebGLTexture | null = null;
  private dirtTex: WebGLTexture | null = null;
  private dryTex: WebGLTexture | null = null;
  public isIce = false;
  private isNaval = false;
  private seasonProfile: { lat: number; lng: number; isSnowGround: boolean; calendarSeason?: CalendarSeason4 } | null = null;
  public setSeasonalGroundProfile(lat: number, lng: number, isSnowGround: boolean, calendarSeason?: CalendarSeason4): void {
    this.seasonProfile = { lat, lng, isSnowGround, calendarSeason };
  }
  /** 当前季节给地面染的色；没设季节档案返回 null */
  private seasonUniforms(): TacticalSeasonalGroundUniforms | null {
    if (!this.seasonProfile) return null;
    const ts = (window as any).game?.timeSystem;
    const fixedSeason = this.seasonProfile.calendarSeason;
    const calSeason = fixedSeason ?? (((ts?.getSeason?.() ?? 0) & 3) as CalendarSeason4);
    const ttr = fixedSeason === undefined && typeof ts?.getTimeToNextSeason === 'function' ? ts.getTimeToNextSeason() : 999;
    let seasonBlend = 0;
    if (ttr <= 5.0) {
      const p = Math.max(0, Math.min(1, (5.0 - ttr) / 5.0));
      seasonBlend = p * p * (3 - 2 * p);
    }
    const nextCalSeason = (((calSeason + 1) & 3) as CalendarSeason4);
    return resolveTacticalSeasonalGroundUniforms(
      this.seasonProfile.lat,
      this.seasonProfile.lng,
      calSeason,
      nextCalSeason,
      seasonBlend,
      this.seasonProfile.isSnowGround || this.isIce,
    );
  }

  /** 夜战压色（0~1 RGB）；与 2D 精灵 TimeOfDay multiply 同步，null = 不乘 */
  private nightMultiply01: [number, number, number] | null = null;
  /** 夜战月光冷色提亮（0~1 RGBA）；与 2D 精灵 TimeOfDay screen 同步，null = 不提亮 */
  private nightScreen01: [number, number, number, number] | null = null;
  public setNightMultiply(rgb01: [number, number, number] | null): void {
    this.nightMultiply01 = rgb01;
  }
  public setNightLighting(
    mul01: [number, number, number] | null,
    screen01: [number, number, number, number] | null,
  ): void {
    this.nightMultiply01 = mul01;
    this.nightScreen01 = screen01;
  }
  /** 战场美化的力度：0＝关（见 Scene13BattleLook） */
  public look = 0;
  /** 地面湿到几成 0～1，只在开着美化时用 */
  public wet = 0;
  /** 阴天程度 0～1：雨雪风沙天没有阳光光斑 */
  public overcast = 0;
  private mudPixels: Uint8Array | null = null;
  private mudDirty = false;
  private mudTex: WebGLTexture | null = null;
  private cloudTex: WebGLTexture | null = null;
  /** 有人在这里厮杀：所在格又烂了一点（255 踩满） */
  public trampleMud(screenX: number, screenY: number, W: number, H: number, amount: number): void {
    const c = this.screenToCell(screenX, screenY, W, H);
    if (!c) return;
    const px = this.mudPixels ??= new Uint8Array(this.N * this.N);
    const i = Math.floor(c.gy) * this.N + Math.floor(c.gx);
    px[i] = Math.min(255, px[i] + amount);
    this.mudDirty = true;
  }

  private bindLookTextures(): void {
    const gl = this.gl;
    // 没开时两个采样器指到恒有图的 8 号单元，免得浏览器报「单元没绑贴图」
    gl.uniform1i(this.loc.uMudTex as WebGLUniformLocation, this.look ? 10 : 8);
    gl.uniform1i(this.loc.uCloudTex as WebGLUniformLocation, this.look ? 11 : 8);
    if (!this.look) return;
    const bind = (unit: number, tex: WebGLTexture | null, size: number, px: Uint8Array | null): WebGLTexture | null => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      const t = tex ?? gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      if (!px) return t;
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, size, size, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, px);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, unit === 11 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, unit === 11 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      return t;
    };
    const mud = this.mudPixels ??= new Uint8Array(this.N * this.N);
    this.mudTex = bind(10, this.mudTex, this.N, !this.mudTex || this.mudDirty ? mud : null);
    this.mudDirty = false;
    this.cloudTex = bind(11, this.cloudTex, CLOUD_SIZE, this.cloudTex ? null : cloudSunMap());
  }
  /** 地面是雪或冰（战尘据此扬雪粉） */
  public get snowGround(): boolean { return this.isIce || !!this.seasonProfile?.isSnowGround; }
  public static civLightEnabled = false;
  public civLight = false;
  public setCivLight(_on: boolean): void {
    this.civLight = false;
    Scene13GroundLayerGL.civLightEnabled = false;
  }

  public readonly smoothWater: Float32Array;
  /** 护城河 / 引水渠格（addWaterCoverage 写入）：水生动物不进 */
  private readonly moatCells = new Set<number>();
  /** 跨河/护城河实体桥面格：保留下方 WebGL 连续水体且阻止长树，但士兵踩上去移速=1.0且不触发涉水涟漪/沉尸 */
  private readonly bridgeCells = new Set<number>();
  public readonly smoothForest: Float32Array;
  private readonly origElev: Uint8Array;
  private cornerElev: Float32Array;
  private cornerLight: Float32Array;
  /** 逐角平滑坡势场（着色器 aSlope 的来源）：角高程梯度算出后做一遍高斯模糊（横竖各一次），跨格连续、不再有整格色块 */
  private cornerSlope: Float32Array;
  private noiseOff: [number, number] = [0, 0];

  private cam = { x: 0, y: 0, zoom: 1 };
  private buf: WebGLBuffer | null = null;
  private indexCount = 0;

  constructor(
    canvas: HTMLCanvasElement,
    data: any,
    imgGrass: any,
    imgSand: any,
    imgForest: any,
    imgWater: any,
    imgDirt?: any,
    imgDry?: any,
    grassTileName?: string,
    opts?: {
      isSiege?: boolean;
      masks?: Partial<Record<GroundMaskSlot, HTMLImageElement | null>>;
      tileNames?: Partial<Record<GroundMaskSlot, string>>;
    }
  ) {
    this.canvas = canvas;
    this.data = data;
    this.N = data.width;
    this.offX = TAC_MAP_HALF_W;
    this.origElev = new Uint8Array(this.N * this.N);

    // 🔴 [2026-10-12 REA逆向 + 真实地理 DEM 耦合：DE 原版有机山丘扩散算法 (_base_elevation_generate_14135e990)]
    // 保留战略地图 z13 真实 DEM 山脉/河谷方位骨架，将 DE 多团波前并发扩散山丘锚定在真实高地走势上，
    // 实现「平原开阔、山地循脉、背山面水」的真实历史地理放大效果，同时兼具 DE 原版平顶斜坡美感。
    if (data.elev && data.elev.length === this.N * this.N) {
      const N = this.N;
      const elev = data.elev;
      const origElev = this.origElev;
      let seed = 2166136261;
      for (let i = 0; i < N * N; i++) {
        const v = Math.max(0, Math.min(MAX_TAC_ELEV, elev[i] ?? 0));
        origElev[i] = v;
        if (i < 256) {
          seed = Math.imul(seed ^ (v + i), 16777619) >>> 0;
        }
      }
      const rnd = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      this.noiseOff = [(rnd() - 0.5) * 60, (rnd() - 0.5) * 60];

      const isWetCell = (x: number, y: number): boolean => {
        if (!data.terrain) return false;
        const tid = data.terrain[y * N + x];
        if (tid === 1 || tid === 2 || tid === 23) return true;
        const m = DE_TERRAIN_MANIFEST[tid];
        return !!(m && ((m.is_water && (m.is_water & 7)) || m.overlay_mask_name === 'water.png'));
      };

      const cx = Math.floor(N / 2), cy = Math.floor(N / 2);

      // 统计战略地图 z13 真实 DEM 的山脊种子点与起伏度（区分大平原 vs 丘陵/关隘）
      const ridgeSeeds: Array<[number, number]> = [];
      let elevatedCells = 0;
      for (let y = 8; y < N - 8; y += 2) {
        for (let x = 8; x < N - 8; x += 2) {
          if (isWetCell(x, y)) continue;
          const oe = origElev[y * N + x];
          if (oe >= 1) elevatedCells++;
          if (oe >= 2 && Math.hypot(x - cx, y - cy) >= 22) {
            ridgeSeeds.push([x, y]);
          }
        }
      }
      const sampledTotal = Math.max(1, Math.floor((N - 16) / 2) * Math.floor((N - 16) / 2));
      const reliefRatio = elevatedCells / sampledTotal;

      const preserveElev = !!(data.isDeCampaign || data.header?.preserveElev);
      // 1. 中央城池核心地基保持 0 级平地，交战区侧翼及外围（距离中心 >= 13 格）允许保留 DE SPAWN_ELEVATION 缓坡微丘
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          if (!preserveElev && Math.hypot(x - cx, y - cy) < 13) {
            elev[y * N + x] = 0;
          }
        }
      }

      // 2. 真实地理导向的 DE 原野有机山丘（平原少丘缓坡，山地沿真实 DEM 山脊波前扩散）
      const clumps = preserveElev ? 0 : (ridgeSeeds.length > 24
        ? 12
        : ridgeSeeds.length > 6
          ? 8
          : reliefRatio < 0.08
            ? 5
            : 7);
      const qClumps: Array<Array<[number, number]>> = [];
      const clumpTargetH: number[] = [];
      const clumpMaxTiles: number[] = [];
      for (let c = 0; c < clumps; c++) {
        let sx: number, sy: number;
        if (ridgeSeeds.length > 0 && rnd() < 0.82) {
          // 优先锚定在战略地图真实 DEM 山脊/高地坐标上
          const pick = ridgeSeeds[Math.floor(rnd() * ridgeSeeds.length)];
          sx = pick[0];
          sy = pick[1];
        } else {
          sx = 8 + Math.floor(rnd() * (N - 16));
          sy = 8 + Math.floor(rnd() * (N - 16));
        }
        if (Math.hypot(sx - cx, sy - cy) < 15 || isWetCell(sx, sy)) continue;
        const baseOe = origElev[sy * N + sx];
        // 平原低地仅起 1 级微丘；真实山地/丘陵按原 DEM 高度延伸 1~3 级 DE 平顶山脊
        const maxAdd = baseOe >= 3 ? 3 : baseOe >= 1 ? 2 : 1;
        const targetH = 1 + Math.floor(rnd() * maxAdd);
        const maxT = (baseOe >= 2 ? 75 : 40) + Math.floor(rnd() * 85);
        qClumps.push([[sx, sy]]);
        clumpTargetH.push(targetH);
        clumpMaxTiles.push(maxT);
      }

      for (let c = 0; c < qClumps.length; c++) {
        const q = qClumps[c];
        const hAdd = clumpTargetH[c];
        const maxT = clumpMaxTiles[c];
        let placed = 0;
        const visitedClump = new Uint8Array(N * N);
        if (q.length > 0) visitedClump[q[0][1] * N + q[0][0]] = 1;

        while (q.length > 0 && placed < maxT) {
          const idx = Math.floor(rnd() * q.length);
          const [x, y] = q.splice(idx, 1)[0];
          if (isWetCell(x, y) || Math.hypot(x - cx, y - cy) < 13) continue;
          placed++;
          const distC = Math.hypot(x - cx, y - cy);
          const capH = distC < 20 ? 1 : (origElev[y * N + x] >= 3 ? 4 : origElev[y * N + x] >= 1 ? 3 : 2);
          elev[y * N + x] = Math.min(capH, Math.max(elev[y * N + x] ?? 0, origElev[y * N + x] + hAdd));

          const neighbors: Array<[number, number]> = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
          for (const [nx, ny] of neighbors) {
            if (nx >= 2 && nx < N - 2 && ny >= 2 && ny < N - 2 && !visitedClump[ny * N + nx] && !isWetCell(nx, ny) && Math.hypot(nx - cx, ny - cy) >= 13) {
              // 顺应真实 DEM 走势扩散：真实高地方向满概率延伸，低平方向适度收敛
              if (origElev[ny * N + nx] >= origElev[y * N + x] || rnd() < 0.68) {
                visitedClump[ny * N + nx] = 1;
                q.push([nx, ny]);
              }
            }
          }
        }
      }

      // 3. DE 原版平滑梯级约束：保证相邻格落差平滑（preserveElev 高程图放宽至 1.25 级/格、16 遍松弛以承载最高 16 级山岭且无破面）
      const maxElevStep = preserveElev ? 1.25 : 1;
      const relaxPasses = preserveElev ? MAX_TAC_ELEV : 4;
      for (let pass = 0; pass < relaxPasses; pass++) {
        for (let y = 1; y < N - 1; y++) {
          for (let x = 1; x < N - 1; x++) {
            if (!preserveElev && Math.hypot(x - cx, y - cy) < 11) {
              elev[y * N + x] = 0;
              continue;
            }
            const cur = elev[y * N + x];
            const minNbr = Math.min(elev[y * N + (x - 1)], elev[y * N + (x + 1)], elev[(y - 1) * N + x], elev[(y + 1) * N + x]);
            if (cur > minNbr + maxElevStep) {
              elev[y * N + x] = minNbr + maxElevStep;
            }
          }
        }
      }
    }

    const gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: false });
    if (!gl) throw new Error('WebGL 不可用');
    this.gl = gl;

    this.prog = getProgram(gl);
    gl.useProgram(this.prog);

    const A = (n: string) => gl.getAttribLocation(this.prog, n);
    const U = (n: string) => gl.getUniformLocation(this.prog, n)!;
    this.loc = {
      aPos: A('aPos'),
      aGUV: A('aGUV'),
      aLight: A('aLight'),
      aElev: A('aElev'),
      aSlope: A('aSlope'),
      uRes: U('uRes'),
      uCam: U('uCam'),
      uZoom: U('uZoom'),
      uMapSize: U('uMapSize'),
      uTime: U('uTime'),
      uIsIce: U('uIsIce'),
      uIsNaval: U('uIsNaval'),
      uWetShoreStrength: U('uWetShoreStrength'),
      uMoatTintStrength: U('uMoatTintStrength'),
      uNoiseOff: U('uNoiseOff'),
      uSeasonTint: U('uSeasonTint'),
      uSeasonGold: U('uSeasonGold'),
      uSeasonDryBias: U('uSeasonDryBias'),
      uNightMultiply: U('uNightMultiply'),
      uNightScreen: U('uNightScreen'),
      uLook: U('uLook'),
      uWet: U('uWet'),
      uFort: U('uFort'),
      uMudTex: U('uMudTex'),
      uCloudTex: U('uCloudTex'),
      uFieldTex: U('uFieldTex'),
      uGrassTex: U('uGrassTex'),
      uSandTex: U('uSandTex'),
      uForestTex: U('uForestTex'),
      uWaterTex: U('uWaterTex'),
      uMoatWaterTex: U('uMoatWaterTex'),
      uDirtTex: U('uDirtTex'),
      uDryTex: U('uDryTex'),
      uPaintTex: U('uPaintTex'),
      uPaintAtlas: U('uPaintAtlas'),
    };

    // 1. 构建高精度势能场纹理（水体 / 沙滩 / 森林底土 / 泥土斑块）
    const N = this.N;
    const rawWater = new Float32Array(N * N);
    const rawBeach = new Float32Array(N * N);
    const rawForest = new Float32Array(N * N);
    const rawDirt = new Float32Array(N * N);

    const isWaterId = (id: number) => {
      const m = DE_TERRAIN_MANIFEST[id];
      return !!(m && ((m.is_water && (m.is_water & 7)) || m.overlay_mask_name === 'water.png'));
    };

    const baseGrass = grassTileName ?? 'gr2';
    const isSparseTreelessBiome = baseGrass === 'pal' || baseGrass === 'des' || baseGrass === 'ds5'
      || baseGrass === 'qs' || baseGrass === 'pal1'
      || baseGrass === 'gr5' || baseGrass === 'gravel_default' || baseGrass === 'rck';

    const isForestTerrainId = (id: number, fname: string, tname: string): boolean => (
      fname === 'g_for' || fname === 'g_fo2' || fname === 'g_snf' || id === 71 || id === 13 || id === 48
      || /Forest|Jungle|Leaves|Palm|Pine|Oak|Birch|Bamboo|Mediterranean|Acacia|Baobab|Mangrove|Dragon|Willow|Cypress|Bush/i.test(tname)
    );

    // 统计非水、非森林陆地地形频次：占比 >= 35% 视作主基底，修复全图以 Dirt 为基底时整张被染成泥斑的问题
    const landTidCount = new Map<number, number>();
    let totalNonWater = 0;
    for (let i = 0; i < N * N; i++) {
      const id = data.terrain[i];
      if (id === 1 || id === 23 || isWaterId(id)) continue;
      totalNonWater++;
      if (id === 2 || id === 108) continue;
      const m = DE_TERRAIN_MANIFEST[id];
      if (isForestTerrainId(id, m?.name_2 ?? '', m?.name ?? '')) continue;
      landTidCount.set(id, (landTidCount.get(id) ?? 0) + 1);
    }
    let dominantLandTid = -1;
    let dominantLandCount = 0;
    for (const [tid, cnt] of landTidCount) {
      if (cnt > dominantLandCount) {
        dominantLandCount = cnt;
        dominantLandTid = tid;
      }
    }
    if (totalNonWater === 0 || dominantLandCount < totalNonWater * 0.35) {
      dominantLandTid = -1;
    }

    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const idx = y * N + x;
        const id = data.terrain[idx];
        const lid = data.layer?.[idx] ?? -1;
        if (id === 1 || id === 23 || isWaterId(id)) rawWater[idx] = 1.0;
        if (id === 2 || id === 108) rawBeach[idx] = 1.0;
        const m = DE_TERRAIN_MANIFEST[id];
        const fname = m?.name_2 ?? '';
        const tname = m?.name ?? '';
        // 泥土/荒土/烘焙叠层判定（同时读 layer[]，跳过全图主基底地形）
        if (lid >= 0 && lid !== dominantLandTid && !isWaterId(lid)) {
          rawDirt[idx] = 0.88;
        } else if (id !== dominantLandTid && (
          id === 3 || id === 6 || id === 11 || id === 42 || id === 76 || id === 102 ||
          /dirt|mud/i.test(tname) || /^(g_ds|g_des|g_rd)/.test(fname)
        )) {
          rawDirt[idx] = 0.88;
        }
        // 🔴 [2026-10-12 主人令「按顺序执行，只负责地图设计」「森林地下是铺满整块 forestFloorTile 的」]
        // 彻底按 DE dat 的所有森林/林地地形类型判定林地；荒漠/戈壁/高寒砾石不铺大块深色森林底斑
        if (!isSparseTreelessBiome && isForestTerrainId(id, fname, tname)) {
          rawForest[idx] = 1.0;
        }
      }
    }

    // 照 DE Arabia.rms BASE_BLEND_B 机制：若地图自身泥斑稀少，按攻城/野战撒紧凑有机的外野副地表团块
    let dirtCount = 0;
    const halfN = Math.floor(N / 2);
    for (let i = 0; i < N * N; i++) {
      if (rawDirt[i] > 0.5) dirtCount++;
    }
    if (dirtCount < N * N * 0.05) {
      let dSeed = ((Math.round((this.noiseOff[0] + 50) * 1000) * 73856093) ^ (Math.round((this.noiseOff[1] + 50) * 1000) * 19349663)) >>> 0;
      const dRnd = () => {
        dSeed = (dSeed * 1664525 + 1013904223) >>> 0;
        return dSeed / 4294967296;
      };
      const isSiegeMode = !!opts?.isSiege;
      const patchClumps = isSiegeMode ? 8 : 14;
      const clumpValue = isSiegeMode ? 0.56 : 0.58;
      for (let c = 0; c < patchClumps; c++) {
        let sx = 0, sy = 0, picked = false;
        for (let tries = 0; tries < 8; tries++) {
          const cx = (!isSiegeMode && c < 7)
            ? (halfN - 22 + Math.floor(dRnd() * 45))
            : (6 + Math.floor(dRnd() * (N - 12)));
          const cy = (!isSiegeMode && c < 7)
            ? (halfN - 22 + Math.floor(dRnd() * 45))
            : (6 + Math.floor(dRnd() * (N - 12)));
          if (rawWater[cy * N + cx] > 0.1) continue;
          if (isSiegeMode && Math.hypot(cx - halfN, cy - halfN) < 22) continue;
          sx = cx;
          sy = cy;
          picked = true;
          break;
        }
        if (!picked) continue;
        const targetTiles = isSiegeMode
          ? (14 + Math.floor(dRnd() * 13))
          : (20 + Math.floor(dRnd() * 21));
        const q: Array<[number, number]> = [[sx, sy]];
        let placed = 0;
        while (q.length > 0 && placed < targetTiles) {
          const pickIdx = Math.floor(dRnd() * q.length);
          const [px, py] = q.splice(pickIdx, 1)[0];
          const cellIdx = py * N + px;
          if (rawWater[cellIdx] > 0.1 || rawDirt[cellIdx] > 0.5) continue;
          if (isSiegeMode && Math.hypot(px - halfN, py - halfN) < 20) continue;
          rawDirt[cellIdx] = clumpValue;
          placed++;
          const nbrs: Array<[number, number]> = [[px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]];
          for (const [nx, ny] of nbrs) {
            if (nx >= 2 && nx < N - 2 && ny >= 2 && ny < N - 2 && rawWater[ny * N + nx] < 0.1 && rawDirt[ny * N + nx] < 0.1 && dRnd() < 0.65) {
              q.push([nx, ny]);
            }
          }
        }
      }
    }

    const sw = blurGrid2D(blurGrid2D(rawWater, N), N);
    const sb = blurGrid2D(blurGrid2D(rawBeach, N), N);
    const sf = blurGrid2D(blurGrid2D(rawForest, N), N);
    const sd = blurGrid2D(blurGrid2D(rawDirt, N), N);
    this.smoothWater = sw;
    this.smoothForest = sf;

    // 长平、伊阙和易水使用烘焙图里的河滩。其余地图沿水陆交界保留默认沙带。
    const siteId = data.header?.skeleton?.siteId;
    const autoShoreSand = !data.header?.bakedRiverBanks && siteId !== 'bf_changping' && siteId !== 'evt_0273' && siteId !== 'evt_0342';
    for (let i = 0; i < N * N; i++) {
      const w = sw[i];
      if (autoShoreSand && w > 0.18 && w < 0.58) {
        const shoreSand = 1.0 - Math.abs(w - 0.38) / 0.20;
        sb[i] = Math.max(sb[i], shoreSand * 0.92);
      }
    }

    const fieldPixels = new Uint8Array(N * N * 4);
    const isHydaspes = data.header?.skeleton?.siteId === 'bf_haidasipaisihe';
    for (let i = 0; i < N * N; i++) {
      fieldPixels[i * 4 + 0] = Math.round(Math.min(1, Math.max(0, sw[i])) * 255);
      fieldPixels[i * 4 + 1] = Math.round(Math.min(1, Math.max(0, sb[i])) * 255);
      // 天然水体（sw > 0.20）屏蔽森林势场，防止岸边竹林/芦苇模糊溢入水面误触发护城河 moatMark 采样冰面或青色岸线。
      const dryForestMask = Math.max(0, Math.min(1, 1 - (sw[i] - 0.18) / 0.16));
      fieldPixels[i * 4 + 2] = isHydaspes ? 0 : Math.round(Math.min(1, Math.max(0, sf[i] * dryForestMask)) * 255);
      fieldPixels[i * 4 + 3] = Math.round(Math.min(1, Math.max(0, sd[i])) * 255);
    }

    this.fieldPixels = fieldPixels;
    this.fieldTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.fieldTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, fieldPixels);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    // 2. 加载基底平铺纹理（并将 DE 512px overlay_mask 无损打包到各槽位的 Alpha 通道，不占额外采样器）
    const makeRepeatTex = (img: any, slot?: GroundMaskSlot): WebGLTexture => {
      const tex = attachTexImage(gl.createTexture()!, img);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      const maskImg = slot ? (opts?.masks?.[slot] ?? null) : null;
      const tileName = slot ? (opts?.tileNames?.[slot] ?? '') : '';
      const maskName = slot ? resolveDeOverlayMaskName(tileName, slot) : '';
      const srcKey = tileName || img?.src || slot || '';
      const packed = slot ? packTileRgbaWithMask(img, maskImg, `${srcKey}|${maskName}`) : null;
      if (packed) {
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, packed.width, packed.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, packed.pixels);
      } else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return tex;
    };

    if (imgGrass) this.grassTex = makeRepeatTex(imgGrass, 'grass');
    if (imgSand) this.sandTex = makeRepeatTex(imgSand, 'sand');
    if (imgForest) this.forestTex = makeRepeatTex(imgForest, 'forest');
    if (imgWater) this.waterTex = makeRepeatTex(imgWater);
    if (imgDirt) this.dirtTex = makeRepeatTex(imgDirt, 'dirt');
    if (imgDry) this.dryTex = makeRepeatTex(imgDry, 'dry');

    // 3. 高程与法线打光
    const V_SIZE = this.N + 1;
    this.cornerElev = new Float32Array(V_SIZE * V_SIZE);
    this.cornerLight = new Float32Array(V_SIZE * V_SIZE);
    this.cornerSlope = new Float32Array(V_SIZE * V_SIZE);
    this.computeCornerElev();
  }

  private computeCornerElev(): void {
    const N = this.N;
    const V_SIZE = N + 1;
    const elev = this.data.elev;
    const elevAt = (x: number, y: number) => (x < 0 || y < 0 || x >= N || y >= N || !elev ? 0 : (elev[y * N + x] ?? 0));
    const waterAt = (x: number, y: number) => {
      const cx = Math.min(N - 1, Math.max(0, Math.floor(x)));
      const cy = Math.min(N - 1, Math.max(0, Math.floor(y)));
      return this.smoothWater ? (this.smoothWater[cy * N + cx] ?? 0) : 0;
    };

    for (let gy = 0; gy <= N; gy++) {
      for (let gx = 0; gx <= N; gx++) {
        let sum = 0, count = 0;
        if (gx > 0 && gy > 0) { sum += elevAt(gx - 1, gy - 1); count++; }
        if (gx < N && gy > 0) { sum += elevAt(gx, gy - 1); count++; }
        if (gx > 0 && gy < N) { sum += elevAt(gx - 1, gy); count++; }
        if (gx < N && gy < N) { sum += elevAt(gx, gy); count++; }
        const baseE = count > 0 ? sum / count : 0;

        // 水体及近岸湿滩自动压平高程，杜绝河面/湖面悬空
        const w = Math.max(
          waterAt(gx, gy),
          waterAt(gx - 1, gy),
          waterAt(gx + 1, gy),
          waterAt(gx, gy - 1),
          waterAt(gx, gy + 1)
        );
        const dryMask = 1.0 - Math.min(1.0, Math.max(0.0, (w - 0.12) / 0.26));
        this.cornerElev[gy * V_SIZE + gx] = baseE * dryMask;
      }
    }
    // 对有起伏的高地角点做轻量各向同性高斯平滑，消除四邻域扩散与梯级约束带来的棱角与折面
    this.smoothElevatedCorners(2);
    this.updateCornerLight();
  }

  /** 对高地角点高程做各向同性高斯平滑（跳过水体与纯平零高程区域），消除尖锐折棱。 */
  private smoothElevatedCorners(passes = 2, locked?: Uint8Array): void {
    const N = this.N;
    const V = N + 1;
    const waterAt = (x: number, y: number) => {
      const cx = Math.min(N - 1, Math.max(0, Math.floor(x)));
      const cy = Math.min(N - 1, Math.max(0, Math.floor(y)));
      return this.smoothWater ? (this.smoothWater[cy * N + cx] ?? 0) : 0;
    };
    const isWet = (gx: number, gy: number) =>
      Math.max(waterAt(gx, gy), waterAt(gx - 1, gy), waterAt(gx + 1, gy), waterAt(gx, gy - 1), waterAt(gx, gy + 1)) >= 0.12;

    const prev = new Float32Array(V * V);
    for (let pass = 0; pass < passes; pass++) {
      prev.set(this.cornerElev);
      for (let gy = 1; gy < N; gy++) {
        const row = gy * V;
        for (let gx = 1; gx < N; gx++) {
          const idx = row + gx;
          if (locked && locked[idx]) continue;
          if (isWet(gx, gy)) continue;
          const c = prev[idx];
          const n = prev[idx - V];
          const s = prev[idx + V];
          const w = prev[idx - 1];
          const e = prev[idx + 1];
          const nw = prev[idx - V - 1];
          const ne = prev[idx - V + 1];
          const sw = prev[idx + V - 1];
          const se = prev[idx + V + 1];
          // 纯平 0 级地面不向外扩散起伏
          if (c <= 0.001 && n <= 0.001 && s <= 0.001 && w <= 0.001 && e <= 0.001 && nw <= 0.001 && ne <= 0.001 && sw <= 0.001 && se <= 0.001) {
            continue;
          }
          this.cornerElev[idx] = (c * 4 + (n + s + w + e) * 2 + (nw + ne + sw + se)) / 16;
        }
      }
    }
  }

  private updateCornerLight(): void {
    const N = this.N;
    const V_SIZE = N + 1;
    this.updateCornerSlope();
    const rawLight = new Float32Array(V_SIZE * V_SIZE);

    for (let gy = 0; gy <= N; gy++) {
      for (let gx = 0; gx <= N; gx++) {
        const idx = gy * V_SIZE + gx;
        const hC = this.cornerElev[idx];
        const hL = gx > 0 ? this.cornerElev[gy * V_SIZE + (gx - 1)] : hC;
        const hR = gx < N ? this.cornerElev[gy * V_SIZE + (gx + 1)] : hC;
        const hU = gy > 0 ? this.cornerElev[(gy - 1) * V_SIZE + gx] : hC;
        const hD = gy < N ? this.cornerElev[(gy + 1) * V_SIZE + gx] : hC;
        const dhx = (hR - hL) / (gx > 0 && gx < N ? 2 : 1);
        const dhy = (hD - hU) / (gy > 0 && gy < N ? 2 : 1);
        const slopeMag = this.cornerSlope[idx];

        // 连续平滑坡面光照（右下方受光：东坡 dhx<0、南坡 dhy<0 提亮，与树、建筑、士兵自带的朝左上斜影同源）
        const slopeTowardSun = (-dhx - dhy) * 0.72 + (-dhx + dhy) * 0.24;
        const crossSlope = Math.abs(dhx - dhy);
        const crossFade = 1.0 - Math.min(1.0, Math.abs(slopeTowardSun) * 2.5);
        const slopeLight = 1.0 + 0.34 * Math.tanh(slopeTowardSun * 2.2) - Math.min(0.10, crossSlope * 0.18) * crossFade;
        const sw = smooth01((slopeMag - 0.015) / 0.075);
        const flatLight = 1.0;
        const light = flatLight + (slopeLight - flatLight) * sw;
        const elevBoost = Math.min(0.10, hC * 0.025);
        rawLight[idx] = Math.max(0.62, Math.min(1.35, light + elevBoost));
      }
    }

    // 坡面明暗做 2 遍连续加权柔和过渡，彻底消除高地脊线上的三角形明暗硬边
    const srcLight = new Float32Array(rawLight);
    for (let pass = 0; pass < 2; pass++) {
      if (pass > 0) srcLight.set(this.cornerLight);
      for (let gy = 0; gy <= N; gy++) {
        for (let gx = 0; gx <= N; gx++) {
          const idx = gy * V_SIZE + gx;
          const sw = smooth01((this.cornerSlope[idx] - 0.012) / 0.07);
          if (sw <= 0.001) {
            this.cornerLight[idx] = srcLight[idx];
            continue;
          }
          let sum = srcLight[idx] * 4, totalW = 4;
          for (let dy = -1; dy <= 1; dy++) {
            const ny = gy + dy;
            if (ny < 0 || ny > N) continue;
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              const nx = gx + dx;
              if (nx < 0 || nx > N) continue;
              const nIdx = ny * V_SIZE + nx;
              const w = (dx === 0 || dy === 0) ? 2.0 : 1.0;
              sum += srcLight[nIdx] * w;
              totalW += w;
            }
          }
          const blurred = sum / totalW;
          this.cornerLight[idx] = srcLight[idx] + (blurred - srcLight[idx]) * sw;
        }
      }
    }
  }

  /**
   * 🔴 [2026-10-31 主人报「战术地图有的贴图之间出现直线、直角，应该是圆滑、渐变的边缘」]
   * 逐角坡势场：由角高程中心差分求梯度，再做一遍高斯模糊（横竖各一次）。
   * 旧做法把「单格四角最大落差」当坡度传给着色器（每格一个常数）⇒ 土石肌理/坡面明暗整格翻色，
   * 格边是一条直线、格角是直角。改为逐角连续场后，同样的坡面在画面上是平滑渐变（DE blendomatic 观感）。
   */
  private updateCornerSlope(): void {
    const N = this.N;
    const V_SIZE = N + 1;
    const raw = new Float32Array(V_SIZE * V_SIZE);
    for (let gy = 0; gy <= N; gy++) {
      for (let gx = 0; gx <= N; gx++) {
        const idx = gy * V_SIZE + gx;
        const hC = this.cornerElev[idx];
        const hL = gx > 0 ? this.cornerElev[gy * V_SIZE + (gx - 1)] : hC;
        const hR = gx < N ? this.cornerElev[gy * V_SIZE + (gx + 1)] : hC;
        const hU = gy > 0 ? this.cornerElev[(gy - 1) * V_SIZE + gx] : hC;
        const hD = gy < N ? this.cornerElev[(gy + 1) * V_SIZE + gx] : hC;
        const dhx = (hR - hL) / (gx > 0 && gx < N ? 2 : 1);
        const dhy = (hD - hU) / (gy > 0 && gy < N ? 2 : 1);
        raw[idx] = Math.hypot(dhx, dhy);
      }
    }
    this.cornerSlope = blurGrid2D(raw, V_SIZE);
  }

  public setCamera(c: { x: number; y: number; zoom: number }): void {
    this.cam = { ...this.cam, ...c };
  }

  public resize(w: number, h: number): void {
    this.canvas.width = w;
    this.canvas.height = h;
  }

  private applySeedNoiseOffset(seedStr: string): void {
    let h1 = 2166136261;
    let h2 = 16777619;
    for (let i = 0; i < seedStr.length; i++) {
      const ch = seedStr.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 16777619) >>> 0;
      h2 = Math.imul(h2 ^ (ch + i * 31), 2166136261) >>> 0;
    }
    this.noiseOff = [
      ((h1 >>> 0) / 4294967296 - 0.5) * 80.0,
      ((h2 >>> 0) / 4294967296 - 0.5) * 80.0,
    ];
  }

  public render(): void {
    const gl = this.gl;
    const w = this.canvas.width, h = this.canvas.height;
    gl.viewport(0, 0, w, h);
    gl.clearColor(0.0, 0.0, 0.0, 0.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(this.prog);
    gl.uniform2f(this.loc.uRes as WebGLUniformLocation, w, h);
    gl.uniform2f(this.loc.uCam as WebGLUniformLocation, this.cam.x / this.cam.zoom, this.cam.y / this.cam.zoom);
    gl.uniform1f(this.loc.uZoom as WebGLUniformLocation, this.cam.zoom);
    gl.uniform1f(this.loc.uMapSize as WebGLUniformLocation, this.N);
    gl.uniform1f(this.loc.uTime as WebGLUniformLocation, performance.now() * 0.001);
    gl.uniform1f(this.loc.uIsIce as WebGLUniformLocation, this.isIce ? 1.0 : 0.0);
    gl.uniform1f(this.loc.uIsNaval as WebGLUniformLocation, this.isNaval ? 1.0 : 0.0);
    const siteId = this.data.header?.skeleton?.siteId;
    gl.uniform1f(this.loc.uWetShoreStrength as WebGLUniformLocation,
      this.data.header?.bakedRiverBanks || siteId === 'bf_changping' || siteId === 'evt_0273' || siteId === 'evt_0342' ? 0.12 : 0.72);
    gl.uniform1f(this.loc.uMoatTintStrength as WebGLUniformLocation, this.data.header?.floodedOutskirts ? 0 : 0.55);
    gl.uniform2f(this.loc.uNoiseOff as WebGLUniformLocation, this.noiseOff[0], this.noiseOff[1]);
    const su = this.seasonUniforms();
    if (su) {
      gl.uniform3f(this.loc.uSeasonTint as WebGLUniformLocation, su.tint[0], su.tint[1], su.tint[2]);
      gl.uniform4f(this.loc.uSeasonGold as WebGLUniformLocation, su.gold[0], su.gold[1], su.gold[2], su.gold[3]);
      gl.uniform1f(this.loc.uSeasonDryBias as WebGLUniformLocation, su.dryBias);
    } else {
      gl.uniform3f(this.loc.uSeasonTint as WebGLUniformLocation, 1.0, 1.0, 1.0);
      gl.uniform4f(this.loc.uSeasonGold as WebGLUniformLocation, 0.74, 0.59, 0.30, 0.0);
      gl.uniform1f(this.loc.uSeasonDryBias as WebGLUniformLocation, 0.0);
    }

    if (this.loc.uNightMultiply) {
      const nm = this.nightMultiply01;
      gl.uniform3f(
        this.loc.uNightMultiply as WebGLUniformLocation,
        nm ? nm[0] : 1.0,
        nm ? nm[1] : 1.0,
        nm ? nm[2] : 1.0,
      );
    }
    gl.uniform4f(this.loc.uLook as WebGLUniformLocation, this.look, 1 / w, 1 / h, this.overcast);
    gl.uniform1f(this.loc.uWet as WebGLUniformLocation, this.wet);
    gl.uniform2f(this.loc.uFort as WebGLUniformLocation, this.fort?.center ?? 0, this.fort?.foot ?? 0);
    if (this.loc.uNightScreen) {
      const ns = this.nightScreen01;
      gl.uniform4f(
        this.loc.uNightScreen as WebGLUniformLocation,
        ns ? ns[0] : 0.0,
        ns ? ns[1] : 0.0,
        ns ? ns[2] : 0.0,
        ns ? ns[3] : 0.0,
      );
    }

    if (this.fieldTex) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.fieldTex);
      gl.uniform1i(this.loc.uFieldTex as WebGLUniformLocation, 0);
    }
    if (this.grassTex) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.grassTex);
      gl.uniform1i(this.loc.uGrassTex as WebGLUniformLocation, 1);
    }
    if (this.sandTex) {
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, this.sandTex);
      gl.uniform1i(this.loc.uSandTex as WebGLUniformLocation, 2);
    }
    if (this.forestTex) {
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, this.forestTex);
      gl.uniform1i(this.loc.uForestTex as WebGLUniformLocation, 3);
    }
    if (this.waterTex) {
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, this.waterTex);
      gl.uniform1i(this.loc.uWaterTex as WebGLUniformLocation, 4);
    }
    // 护城河淡水色：没单独设置时沿用主水色，保证着色器两个水采样器都有图
    if (this.moatWaterTex ?? this.waterTex) {
      gl.activeTexture(gl.TEXTURE7);
      gl.bindTexture(gl.TEXTURE_2D, (this.moatWaterTex ?? this.waterTex) as WebGLTexture);
      gl.uniform1i(this.loc.uMoatWaterTex as WebGLUniformLocation, 7);
    }
    if (this.dirtTex) {
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_2D, this.dirtTex);
      gl.uniform1i(this.loc.uDirtTex as WebGLUniformLocation, 5);
    }
    if (this.dryTex) {
      gl.activeTexture(gl.TEXTURE6);
      gl.bindTexture(gl.TEXTURE_2D, this.dryTex);
      gl.uniform1i(this.loc.uDryTex as WebGLUniformLocation, 6);
    }

    this.ensurePaintTextures();
    gl.activeTexture(gl.TEXTURE8);
    gl.bindTexture(gl.TEXTURE_2D, this.paintTex);
    gl.uniform1i(this.loc.uPaintTex as WebGLUniformLocation, 8);
    gl.activeTexture(gl.TEXTURE9);
    gl.bindTexture(gl.TEXTURE_2D, this.paintAtlasTex);
    gl.uniform1i(this.loc.uPaintAtlas as WebGLUniformLocation, 9);
    this.bindLookTextures();

    gl.enableVertexAttribArray(this.loc.aPos as number);
    gl.enableVertexAttribArray(this.loc.aGUV as number);
    gl.enableVertexAttribArray(this.loc.aLight as number);
    gl.enableVertexAttribArray(this.loc.aElev as number);
    gl.enableVertexAttribArray(this.loc.aSlope as number);

    if (!this.buf || this.elevDirty) {
      this.rebuildBuffers();
      this.elevDirty = false;
    }

    if (this.buf) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      gl.vertexAttribPointer(this.loc.aPos as number, 2, gl.FLOAT, false, STRIDE, 0);
      gl.vertexAttribPointer(this.loc.aGUV as number, 2, gl.FLOAT, false, STRIDE, 8);
      gl.vertexAttribPointer(this.loc.aLight as number, 1, gl.FLOAT, false, STRIDE, 16);
      gl.vertexAttribPointer(this.loc.aElev as number, 1, gl.FLOAT, false, STRIDE, 20);
      gl.vertexAttribPointer(this.loc.aSlope as number, 1, gl.FLOAT, false, STRIDE, 24);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuf);
      gl.drawElements(gl.TRIANGLE_STRIP, this.indexCount, gl.UNSIGNED_INT, 0);
    }
  }

  private softCorners(): Float32Array {
    if (this.softCorner) return this.softCorner;
    const N = this.N, V = N + 1, w = this.smoothWater, soft = new Float32Array(V * V);
    for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) {
      const x0 = Math.max(0, x - 1), x1 = Math.min(N - 1, x), r0 = Math.max(0, y - 1) * N, r1 = Math.min(N - 1, y) * N;
      const wet = Math.max(w[r0 + x0], w[r0 + x1], w[r1 + x0], w[r1 + x1]) > 0.01;   // 水面必须平
      soft[y * V + x] = wet || this.hardCorner?.[y * V + x] ? 0 : 1;
    }
    return this.softCorner = soft;
  }

  /**
   * 角点网格在任意一点的值。🔴 [2026-12-23 主人「高地上，有的有三角棱角，请圆滑」]
   * 原来一格只用两个三角形直线连，陡坡背面自己挡住自己，山脊线就是一段段直线加尖角。
   * 改用三次 B 样条曲面（周围 4×4 个角点加权，处处平顺、不会冲高）；不许磨的角点附近渐变回四角直线插值。
   */
  private surfaceAt(grid: Float32Array, gx: number, gy: number): number {
    const N = this.N, V = N + 1, soft = this.softCorners();
    const x0 = Math.min(N - 1, Math.floor(gx)), y0 = Math.min(N - 1, Math.floor(gy));
    const t = gx - x0, u = gy - y0, t1 = 1 - t, u1 = 1 - u, a = y0 * V + x0, b = a + V;
    const flat = (grid[a] * t1 + grid[a + 1] * t) * u1 + (grid[b] * t1 + grid[b + 1] * t) * u;
    const k = (soft[a] * t1 + soft[a + 1] * t) * u1 + (soft[b] * t1 + soft[b + 1] * t) * u;
    if (k <= 0) return flat;
    const w0 = t1 * t1 * t1 / 6, w3 = t * t * t / 6, w1 = (3 * t * t * t - 6 * t * t + 4) / 6, w2 = 1 - w0 - w1 - w3;
    const v0 = u1 * u1 * u1 / 6, v3 = u * u * u / 6, v1 = (3 * u * u * u - 6 * u * u + 4) / 6, v2 = 1 - v0 - v1 - v3;
    // 地图最外缘没有邻居，拿边上的角点顶
    const l = x0 > 0 ? -1 : 0, r = x0 < N - 1 ? 2 : 1, p = y0 > 0 ? a - V : a, q = y0 < N - 1 ? b + V : b;
    const smooth = (grid[p + l] * w0 + grid[p] * w1 + grid[p + 1] * w2 + grid[p + r] * w3) * v0
      + (grid[a + l] * w0 + grid[a] * w1 + grid[a + 1] * w2 + grid[a + r] * w3) * v1
      + (grid[b + l] * w0 + grid[b] * w1 + grid[b + 1] * w2 + grid[b + r] * w3) * v2
      + (grid[q + l] * w0 + grid[q] * w1 + grid[q + 1] * w2 + grid[q + r] * w3) * v3;
    return flat + (smooth - flat) * k;
  }

  /** 任意一点的地面高程。要塞台阶照公式算，坡边才平顺（按格子四角连会成锯齿）；山脚外一格内接回四周地面 */
  private elevSurfaceAt(gx: number, gy: number): number {
    const f = this.fort, dx = f ? Math.abs(gx - this.N / 2) - f.center : 0, dy = gy - this.N / 2, r = Math.abs(dx) + Math.abs(dy);
    if (!f || r >= f.foot + 1) return this.surfaceAt(this.cornerElev, gx, gy);
    if (r <= f.foot) return f.elev(dx, dy);
    return this.surfaceAt(this.cornerElev, gx, gy) * (r - f.foot);
  }

  /**
   * 要塞一点的 [明暗, 坡面几成, 在要塞里几成]：右面受光左面背光，绕过圆角慢慢转；离台面越远越像坡，坡沿坡脚都是渐变。
   * 朝北的背坡在画面上只露一丝，露土会像描边，当台面画。
   */
  private fortShade(gx: number, gy: number, e: number): [number, number, number] | null {
    const f = this.fort;
    if (!f) return null;
    const side = gx < this.N / 2 ? -1 : 1, dx = gx - this.N / 2 - side * f.center, dy = gy - this.N / 2, r = Math.abs(dx) + Math.abs(dy);
    if (r >= f.foot + 1.5) return null;
    const ex = f.elev(dx - 0.2, dy) - f.elev(dx + 0.2, dy), ey = f.elev(dx, dy - 0.2) - f.elev(dx, dy + 0.2), len = Math.hypot(ex, ey) || 1;
    const face = smooth01(Math.abs(e - f.step * Math.round(e / f.step)) / 0.8) * smooth01(ey / len + 0.5);
    const deck = 1 + Math.min(0.1, e * 0.025), lit = 1.14 - 0.50 * smooth01((-ex / len + 0.75) / 1.5);
    return [deck + (lit - deck) * face, face, 1 - smooth01((r - f.foot) / 1.5)];
  }

  /** 每格细分几段：100% 视野下一段宽约 24 像素，山脊线看不出折线 */
  private static readonly FINE = 4;

  private rebuildBuffers(): void {
    const gl = this.gl;
    const N = this.N, S = Scene13GroundLayerGL.FINE, FV = N * S + 1;
    const elev = new Float32Array(FV * FV), f = new Float32Array(FV * FV * FLOATS_PER_VERT);
    for (let y = 0, o = 0, n = 0; y < FV; y++) for (let x = 0; x < FV; x++, o++) {
      const gx = x / S, gy = y / S, e = elev[o] = this.elevSurfaceAt(gx, gy);
      f[n++] = this.offX + (gx - N * 0.5) * TW;
      f[n++] = TAC_MAP_HALF_H + (gy - N * 0.5) * TH - e * DE_ELEV_H;
      f[n++] = gx;
      f[n++] = gy;
      const light = this.surfaceAt(this.cornerLight, gx, gy), slope = this.surfaceAt(this.cornerSlope, gx, gy), fort = this.fortShade(gx, gy, e);
      f[n++] = fort ? light + (fort[0] - light) * fort[2] : light;
      f[n++] = e;
      f[n++] = fort ? slope + (fort[1] - slope) * fort[2] : slope;
    }
    this.fineElev = elev;

    if (this.buf) gl.deleteBuffer(this.buf);
    this.buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, f, gl.STATIC_DRAW);
    if (this.indexBuf) return;

    // 连法不随高程变，只建一次：由北到南一行一条带（南坡盖住北坡），行与行之间重复首尾两点断开
    gl.getExtension('OES_element_index_uint');   // 顶点超过 65535 个，要 32 位索引
    const idx = new Uint32Array(N * S * (FV * 2 + 2));
    let n = 0;
    for (let y = 0; y < N * S; y++) {
      idx[n++] = y * FV;
      for (let x = 0; x < FV; x++) { idx[n++] = y * FV + x; idx[n++] = (y + 1) * FV + x; }
      idx[n++] = (y + 2) * FV - 1;
    }
    this.indexCount = n;
    this.indexBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  }

  /**
   * 从屏幕逻辑坐标 (screenX, screenY) 查询地面抬升量（像素），与画出来的坡面是同一个面。
   * 建网之后查细分网格；生成地形途中还没建网，直接按同一条公式现算。
   */
  public elevationLiftAt(screenX: number, screenY: number, W: number, H: number): number {
    const N = this.N;
    const gx = (screenX - W / 2) / TW + N * 0.5;
    const gy = (screenY - H / 2) / TH + N * 0.5;
    if (gx < 0 || gy < 0 || gx >= N || gy >= N) return 0;
    const e = this.fineElev;
    if (!e) return this.elevSurfaceAt(gx, gy) * DE_ELEV_H;
    const S = Scene13GroundLayerGL.FINE, FV = N * S + 1;
    const x0 = Math.floor(gx * S), y0 = Math.floor(gy * S), tx = gx * S - x0, ty = gy * S - y0, o = y0 * FV + x0;
    const elev = (e[o] * (1 - tx) + e[o + 1] * tx) * (1 - ty) + (e[o + FV] * (1 - tx) + e[o + FV + 1] * tx) * ty;
    return elev * DE_ELEV_H;
  }

  /**
   * 从屏幕逻辑坐标 (screenX, screenY) 查询新地图是否为水体（基于平滑水体势场双线性插值）
   */
  public isWaterAt(screenX: number, screenY: number, W: number, H: number): boolean {
    const N = this.N;
    const gx = (screenX - W / 2) / TW + N * 0.5;
    const gy = (screenY - H / 2) / TH + N * 0.5;
    if (gx < 0 || gy < 0 || gx >= N || gy >= N) return false;

    const x0 = Math.floor(gx), y0 = Math.floor(gy);
    const x1 = Math.min(N - 1, x0 + 1), y1 = Math.min(N - 1, y0 + 1);
    const tx = gx - x0, ty = gy - y0;
    const w00 = this.smoothWater[y0 * N + x0];
    const w10 = this.smoothWater[y0 * N + x1];
    const w01 = this.smoothWater[y1 * N + x0];
    const w11 = this.smoothWater[y1 * N + x1];
    const wVal = (w00 * (1 - tx) + w10 * tx) * (1 - ty) + (w01 * (1 - tx) + w11 * tx) * ty;
    return wVal >= 0.45;
  }

  /** 屏幕坐标是否在护城河 / 引水渠上（含紧邻一圈岸格） */
  public isMoatAt(screenX: number, screenY: number, W: number, H: number): boolean {
    if (this.moatCells.size === 0) return false;
    const c = this.screenToCell(screenX, screenY, W, H);
    if (!c) return false;
    const x0 = Math.floor(c.gx), y0 = Math.floor(c.gy);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = x0 + dx, y = y0 + dy;
        if (x < 0 || y < 0 || x >= this.N || y >= this.N) continue;
        if (this.moatCells.has(y * this.N + x)) return true;
      }
    }
    return false;
  }

  /** 清空跨河桥面格登记（重新布城时调用） */
  public clearBridgeFootprints(): void {
    this.bridgeCells.clear();
  }

  /** 将桥面覆盖范围内网格记为桥面通道：保留桥下 WebGL 水体渲染且阻止长树，但士兵行走与特效视为平地干脚 */
  public markBridgeFootprint(screenX: number, screenY: number, W: number, H: number, radiusCells: number): void {
    const c = this.screenToCell(screenX, screenY, W, H);
    if (!c) return;
    const N = this.N;
    const r = Math.max(0.25, radiusCells);
    const x0 = Math.max(0, Math.floor(c.gx - r)), x1 = Math.min(N - 1, Math.ceil(c.gx + r));
    const y0 = Math.max(0, Math.floor(c.gy - r)), y1 = Math.min(N - 1, Math.ceil(c.gy + r));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (Math.hypot(x + 0.5 - c.gx, y + 0.5 - c.gy) <= r) {
          this.bridgeCells.add(y * N + x);
        }
      }
    }
  }

  /** 屏幕坐标是否位于已架设的实体跨河桥面上 */
  public isBridgeAt(screenX: number, screenY: number, W: number, H: number): boolean {
    if (this.bridgeCells.size === 0) return false;
    const N = this.N;
    const gx = (screenX - W / 2) / TW + N * 0.5;
    const gy = (screenY - H / 2) / TH + N * 0.5;
    if (gx < 0 || gy < 0 || gx >= N || gy >= N) return false;
    const fx = Math.floor(gx);
    const fy = Math.floor(gy);
    if (this.bridgeCells.has(fy * N + fx)) return true;
    const nx = Math.min(N - 1, Math.max(0, Math.round(gx)));
    const ny = Math.min(N - 1, Math.max(0, Math.round(gy)));
    return this.bridgeCells.has(ny * N + nx);
  }

  public getWaterDensityAt(gx: number, gy: number): number {
    if (gx < 0 || gy < 0 || gx >= this.N || gy >= this.N) return 0;
    return this.smoothWater[Math.floor(gy) * this.N + Math.floor(gx)] ?? 0;
  }

  /**
   * 从屏幕逻辑坐标 (screenX, screenY) 查询地形行军速度系数：
   *   · 水体（河流/浅水）：减65%（×0.35）
   *   · 沼泽 / 泥潭：减20%（×0.8）
   *   · 森林（穿林减速）：减30%（×0.7）
   *   · 平地 / 草地 / 道路 / 桥面：×1.0
   */
  public terrainSpeedAt(screenX: number, screenY: number, W: number, H: number): number {
    if (this.isBridgeAt(screenX, screenY, W, H)) {
      return 1.0;
    }
    const N = this.N;
    const gx = (screenX - W / 2) / TW + N * 0.5;
    const gy = (screenY - H / 2) / TH + N * 0.5;
    if (gx < 0 || gy < 0 || gx >= N || gy >= N) return 1.0;

    const x0 = Math.floor(gx), y0 = Math.floor(gy);
    const x1 = Math.min(N - 1, x0 + 1), y1 = Math.min(N - 1, y0 + 1);
    const tx = gx - x0, ty = gy - y0;

    const i00 = y0 * N + x0, i10 = y0 * N + x1, i01 = y1 * N + x0, i11 = y1 * N + x1;
    const wVal = (this.smoothWater[i00] * (1 - tx) + this.smoothWater[i10] * tx) * (1 - ty)
               + (this.smoothWater[i01] * (1 - tx) + this.smoothWater[i11] * tx) * ty;
    const fVal = (this.smoothForest[i00] * (1 - tx) + this.smoothForest[i10] * tx) * (1 - ty)
               + (this.smoothForest[i01] * (1 - tx) + this.smoothForest[i11] * tx) * ty;

    const rx = Math.min(N - 1, Math.max(0, Math.round(gx)));
    const ry = Math.min(N - 1, Math.max(0, Math.round(gy)));
    const cellIdx = ry * N + rx;
    const rawSpd = this.data?.speed?.[cellIdx];
    const tid = this.data?.terrain?.[cellIdx];
    const tName = String(DE_TERRAIN_MANIFEST[tid]?.name ?? '');

    // 1. 水体保留原减速，浅滩渡口单独算涉水速度。
    //    🔴 [2026-11-26 主人令「加宽河流并降低移动速度，让河流起到降低速度的作用」] 原 11-18 ×0.6 → ×0.35（减65%）
    if (wVal >= 0.45) {
      const pp = this.paintPixels;
      return pp && pp[i00 * 4 + 1] >= 128 && pp[i00 * 4 + 2] >= 128 && pp[i00 * 4 + 3] >= 64 ? 0.68 : 0.35;
    }

    // 2. 陆上沼泽 / 泥潭（仍按 10-29 减20% → ×0.8；11-18 只改了水面）
    if (rawSpd === 60 || /swamp|marsh|bog|quagmire|shallows|mud/i.test(tName)) {
      return 0.8;
    }

    // 3. 森林（🔴 2026-10-29 主人令「树林减30%」→ ×0.7；carveFoundation 清空城基后 smoothForest 已归零，不会误减速）
    if (fVal >= 0.35 || (rawSpd === 50 && fVal >= 0.15)) {
      return 0.7;
    }

    return 1.0;
  }

  /**
   * 屏幕逻辑坐标 (screenX, screenY) → DE 格坐标 (gx, gy)
   */
  public screenToCell(screenX: number, screenY: number, W: number, H: number): { gx: number; gy: number } | null {
    const gx = (screenX - W / 2) / TW + this.N * 0.5;
    const gy = (screenY - H / 2) / TH + this.N * 0.5;
    if (gx < 0 || gy < 0 || gx >= this.N || gy >= this.N) return null;
    return { gx, gy };
  }

  /**
   * DE 格坐标 (gx, gy) → 屏幕逻辑坐标 (screenX, screenY)
   */
  public cellToScreen(gx: number, gy: number, W: number, H: number): { x: number; y: number } {
    const screenX = W / 2 + (gx - this.N * 0.5) * TW;
    const screenY = H / 2 + (gy - this.N * 0.5) * TH;
    return { x: screenX, y: screenY };
  }

  /**
   * 按 DE 格坐标 (gx, gy) 直接查询水体状态
   */
  public isWaterAtCell(gx: number, gy: number): boolean {
    const rx = Math.round(gx);
    const ry = Math.round(gy);
    if (rx < 0 || ry < 0 || rx >= this.N || ry >= this.N) return false;
    return (this.smoothWater[ry * this.N + rx] ?? 0) >= 0.45;
  }

  /**
   * 地基：把以屏幕逻辑坐标 (screenX, screenY) 为中心、radiusCells 格内的水 / 沙 / 林势场清零（边缘平滑过渡），
   * 让城池建筑与营地站在干燥平地上，而不是漂在水里或压在树林上。同步更新水体查询用的平滑场。
   */
  public carveFoundation(
    screenX: number,
    screenY: number,
    W: number,
    H: number,
    radiusCells: number,
    trampleStrength = 0.92,
    preserveWater = false,
  ): void {
    const c = this.screenToCell(screenX, screenY, W, H);
    const px = this.fieldPixels;
    if (!c || !px || !this.fieldTex) return;
    const siteId = this.data.header?.skeleton?.siteId;
    preserveWater ||= this.data.header?.bakedRiverBanks || siteId === 'evt_0273' || siteId === 'evt_0342';
    const N = this.N;
    const r = radiusCells;
    const pad = 2.8;
    if (!preserveWater) this.elevDirty = true;   // 排干了水，岸边的坡面跟着重算
    const x0 = Math.max(0, Math.floor(c.gx - r - pad)), x1 = Math.min(N - 1, Math.ceil(c.gx + r + pad));
    const y0 = Math.max(0, Math.floor(c.gy - r - pad)), y1 = Math.min(N - 1, Math.ceil(c.gy + r + pad));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * N + x;
        if (preserveWater && (this.smoothWater[i] >= 0.20 || this.moatCells.has(i))) continue;
        const d = Math.hypot(x + 0.5 - c.gx, y + 0.5 - c.gy);
        const t = Math.min(1, Math.max(0, (d - (r - 1.2)) / 2.4));   // 内圈 0（全清）→ 外缘 1（原样）
        if (t < 1) {
          if (!preserveWater) {
            this.smoothWater[i] *= t;
            px[i * 4 + 0] = Math.round(px[i * 4 + 0] * t);
            px[i * 4 + 1] = Math.round(px[i * 4 + 1] * t);
          }
          this.smoothForest[i] *= t;
          px[i * 4 + 2] = Math.round(px[i * 4 + 2] * t);
        }
        if (trampleStrength > 0 && !this.moatCells.has(i) && this.smoothWater[i] < 0.20) {
          const td = Math.min(1, Math.max(0, (d - Math.max(0.25, r - 1.15)) / 2.85));
          if (td < 1) {
            const smoothT = td * td * (3 - 2 * td);
            const dirtByte = Math.round((1 - smoothT) * trampleStrength * 255);
            if (dirtByte > px[i * 4 + 3]) px[i * 4 + 3] = dirtByte;
          }
        }
      }
    }
    this.fieldDirty = true;
  }

  /**
   * 🔴 [2026-12-07 主人「营地生成在河中了，请确保底图保底」「最好让营地附近的高地平整」]
   * 野战营盘整地：以营心为中心、半轴 halfX×halfY 格的菱形（与栅栏同形）内排干水、清林沙，
   * 高程拉平到菱形内陆地格的平均高度（全是水则取菱形内最高处），外缘 2 格缓坡。
   * 不受 bakedRiverBanks 保水限制：营地压在河上时以营地为准。改完调 flushFoundation。
   * keepWater＝true（单栋建筑脚下整地用）：水格不动高程也不排干，只平陆地，免得把建筑旁的河岸削断。
   */
  public levelCampGround(screenX: number, screenY: number, W: number, H: number, halfX: number, halfY: number, keepWater = false, raise = 0): void {
    const c = this.screenToCell(screenX, screenY, W, H);
    const px = this.fieldPixels;
    if (!c || !px || !this.fieldTex) return;
    const N = this.N, V = N + 1, slope = 2, hard = this.hardCorner ??= new Uint8Array(V * V);
    const diamond = (x: number, y: number) => Math.abs(x - c.gx) / halfX + Math.abs(y - c.gy) / halfY;
    const x0 = Math.max(0, Math.floor(c.gx - halfX - slope - 1)), x1 = Math.min(N, Math.ceil(c.gx + halfX + slope + 1));
    const y0 = Math.max(0, Math.floor(c.gy - halfY - slope - 1)), y1 = Math.min(N, Math.ceil(c.gy + halfY + slope + 1));
    let sum = 0, max = -Infinity;
    const land: number[] = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (diamond(x, y) > 1) continue;
      const e = this.cornerElev[y * V + x];
      max = Math.max(max, e);
      const wi = Math.min(y, N - 1) * N + Math.min(x, N - 1);
      if (this.smoothWater[wi] < 0.2) { sum += e; land.push(e); }
    }
    if (max === -Infinity) return;
    // raise>0（野战营寨）：营址取这片地偏高的一侧（陆地高程第 75 百分位），再整体垫高 raise 级，营盘略高于四周
    let level = land.length ? sum / land.length : max;
    if (raise > 0) {
      if (land.length) { land.sort((a, b) => a - b); level = land[Math.floor((land.length - 1) * 0.75)]; }
      level += raise;
    }
    // 菱形外缘的缓坡宽度按半轴折算成 diamond 单位（取短轴，保证两方向都至少 slope 格）
    const band = slope / Math.min(halfX, halfY);
    const fade = (dx: number, dy: number): number => {
      const s = Math.min(1, Math.max(0, (diamond(dx, dy) - 1) / band));
      return s * s * (3 - 2 * s);
    };
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const vi = y * V + x;
      if (keepWater && this.smoothWater[Math.min(y, N - 1) * N + Math.min(x, N - 1)] >= 0.2) continue;
      const s = fade(x, y);
      this.cornerElev[vi] = level + (this.cornerElev[vi] - level) * s;            // 顶点
      if (s === 0) hard[vi] = 1;
      if (keepWater || x >= N || y >= N) continue;
      const t = fade(x + 0.5, y + 0.5);                                            // 格心
      if (t >= 1) continue;
      const i = y * N + x;
      if (this.moatCells.has(i)) continue;
      this.smoothWater[i] *= t;
      this.smoothForest[i] *= t;
      px[i * 4 + 0] = Math.round(px[i * 4 + 0] * t);
      px[i * 4 + 1] = Math.round(px[i * 4 + 1] * t);
      px[i * 4 + 2] = Math.round(px[i * 4 + 2] * t);
    }
    this.elevDirty = true;
    this.fieldDirty = true;
  }

  /**
   * 仅清除指定屏幕坐标周围的林地地表势场（smoothForest 与 B 通道），不触碰水体（smoothWater / R / G 通道），
   * 防止过滤平地或护城河上的树木时把护城河/天然河流擦断。
   */
  public clearForestAt(screenX: number, screenY: number, W: number, H: number, radiusCells: number): void {
    const c = this.screenToCell(screenX, screenY, W, H);
    const px = this.fieldPixels;
    if (!c || !px || !this.fieldTex) return;
    const N = this.N;
    const r = radiusCells;
    const x0 = Math.max(0, Math.floor(c.gx - r - 1)), x1 = Math.min(N - 1, Math.ceil(c.gx + r + 1));
    const y0 = Math.max(0, Math.floor(c.gy - r - 1)), y1 = Math.min(N - 1, Math.ceil(c.gy + r + 1));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x + 0.5 - c.gx, y + 0.5 - c.gy);
        const t = Math.min(1, Math.max(0, (d - (r - 1)) / 1.5));
        if (t >= 1) continue;
        const i = y * N + x;
        this.smoothForest[i] *= t;
        px[i * 4 + 2] = Math.round(px[i * 4 + 2] * t);
      }
    }
    this.fieldDirty = true;
  }

  /**
   * 在迁移到高地台地的树木脚下补充轻柔林地地表势场（smoothForest 与 B 通道），使高地树林与脚下地表自然融合。
   */
  public addForestAt(screenX: number, screenY: number, W: number, H: number, radiusCells = 1.4): void {
    const c = this.screenToCell(screenX, screenY, W, H);
    const px = this.fieldPixels;
    if (!c || !px || !this.fieldTex) return;
    const N = this.N;
    const r = radiusCells;
    const x0 = Math.max(0, Math.floor(c.gx - r - 1)), x1 = Math.min(N - 1, Math.ceil(c.gx + r + 1));
    const y0 = Math.max(0, Math.floor(c.gy - r - 1)), y1 = Math.min(N - 1, Math.ceil(c.gy + r + 1));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * N + x;
        if (this.smoothWater[i] >= 0.25) continue;
        const d = Math.hypot(x + 0.5 - c.gx, y + 0.5 - c.gy);
        const w = Math.max(0, 1 - d / r) * 0.72;
        if (w <= 0) continue;
        this.smoothForest[i] = Math.max(this.smoothForest[i], w);
        px[i * 4 + 2] = Math.max(px[i * 4 + 2], Math.round(w * 255));
      }
    }
    this.fieldDirty = true;
  }


  /**
   * 🔴 [2026-10-12 主人令「给大城的外围加一圈护城河」] 把指定地形格改成水（护城河）：
   *   · 只重算**水场**（smoothWater + 场纹理 R 通道 + 岸边沙带 G 通道）并标脏，**不动高程**（水面随城池地基同高）；
   *   · 水场的算法与构造里一致（原始水格 → 两遍 blurGrid2D），所以河岸的圆滑过渡与天然水体同一口径。
   * 调用后再 flushFoundation() 上传。cells = 格下标 gy * N + gx。
   */
  /**
   * 🔴 [2026-10-12 主人报「中城的还是，小城的河都没连上」] 窄河（比一个地面格还窄）用「覆盖率」写水，而不是只看格心：
   *   每个地面格内取 samples×samples 个点，落在河带里的比例 ＝ 覆盖率，水量 ＝ min(1, 覆盖率 × 1.3)；
   *   场纹理是双线性采样，相邻格水量连起来就是一条连续的细水道（只看格心会挖成一颗颗断开的水塘）。
   *   覆盖率 ≥ 0.35 的格同时记成水地形（terrain=1）。返回写了水量的格数。
   */
  public addWaterCoverage(pred: (screenX: number, screenY: number) => boolean, W: number, H: number, samples = 6): number {
    const N = this.N, px = this.fieldPixels, sw = this.smoothWater;
    if (!px || !this.fieldTex) return 0;
    let touched = 0;
    const hitWater: number[] = [];
    for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) {
      const p = this.cellToScreen(gx + 0.5, gy + 0.5, W, H);
      let hit = 0;
      for (let a = 0; a < samples; a++) for (let b = 0; b < samples; b++) {
        if (pred(p.x + ((a + 0.5) / samples - 0.5) * TW, p.y + ((b + 0.5) / samples - 0.5) * TH)) hit++;
      }
      if (hit === 0) continue;
      const cov = hit / (samples * samples);
      // 🔴 [2026-10-12 主人报「战术模式中，小城的护城河，的河水没有联通」] 覆盖→水量 系数 1.3 → 2.2。
      //    量具（复刻本页 inMoat 几何逐格实测，2026-10-12）：小城 1 格宽河在城外一圈共 30 格被河带穿过，
      //    其中若干格 4×4 采样只有 3 点命中 ⇒ 覆盖率 0.188 ⇒ 旧式 0.188×1.3 = **0.244**；
      //    单格水场经场纹理双线性插值 + 着色器噪声（±0.05）后仍低于水面阈值 smoothstep(0.35,0.56) ⇒ 河面断节。
      //    新系数下最低 0.188×2.2 = **0.413** ≥ 阈值+噪声余量，逐格重算：小城 1 格 / 中城 2 格
      //    （ringLm 4~10 各档）**断水格 4 → 0**。分母 0.25 是「单格被河带擦过」的最小覆盖率实测值。
      const lvl = Math.min(1, cov * 2.2);
      const i = gy * N + gx;
      touched++;
      this.moatCells.add(i);
      if (cov >= 0.35) this.data.terrain[i] = 1;
      if (lvl > sw[i]) sw[i] = lvl;                                            // smoothWater 是只读引用：原地改内容
      this.smoothForest[i] = 0;
      px[i * 4 + 0] = Math.max(px[i * 4 + 0], Math.round(lvl * 255));
      px[i * 4 + 1] = Math.max(px[i * 4 + 1], Math.round((1 - lvl * 0.55) * 140));
      px[i * 4 + 2] = 30;   // 护城河/引水渠标记（见着色器 moatMark；水格没有森林，不会误触发林地）
      if (lvl >= 0.35) px[i * 4 + 3] = 0;
      if (lvl >= 0.45) hitWater.push(i);
    }
    // 为护城河紧邻一圈岸线格补写湿沙过渡带（G 通道），消除生硬蓝边直切草地
    for (const idx of hitWater) {
      const gx = idx % N, gy = (idx - gx) / N;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = gx + dx, ny = gy + dy;
        if (nx < 0 || nx >= N || ny < 0 || ny >= N) continue;
        const ni = ny * N + nx;
        const sand = (dx === 0 || dy === 0) ? 115 : 75;
        if (sand > px[ni * 4 + 1]) px[ni * 4 + 1] = sand;
        px[ni * 4 + 2] = Math.min(px[ni * 4 + 2], 40);
      }
    }
    this.elevDirty = this.fieldDirty = true;
    return touched;
  }

  /** 按屏幕逻辑坐标的谓词挑格子（格心屏幕坐标），挖成水；返回改了多少格。 */
  public addWaterWhere(pred: (screenX: number, screenY: number) => boolean, W: number, H: number): number {
    const N = this.N, cells: number[] = [];
    for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) {
      const p = this.cellToScreen(gx + 0.5, gy + 0.5, W, H);
      if (pred(p.x, p.y)) cells.push(gy * N + gx);
    }
    this.addWaterCells(cells);
    return cells.length;
  }

  public addWaterCells(cells: ArrayLike<number>): void {
    const N = this.N, px = this.fieldPixels;
    if (!px || !this.fieldTex || cells.length === 0) return;
    const raw = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) {
      const id = this.data.terrain[i];
      const m = DE_TERRAIN_MANIFEST[id];
      if (id === 1 || id === 23 || (m && ((m.is_water && (m.is_water & 7)) || m.overlay_mask_name === 'water.png'))) raw[i] = 1.0;
    }
    for (let k = 0; k < cells.length; k++) { raw[cells[k]] = 1.0; this.data.terrain[cells[k]] = 1; }
    const sw = blurGrid2D(blurGrid2D(raw, N), N);
    // 窄河（只有一两个地面格宽）被两遍模糊冲到 0.5 以下，着色器会当成没水：河心格直接取高值，河岸仍由模糊过渡
    for (let k = 0; k < cells.length; k++) sw[cells[k]] = Math.max(sw[cells[k]], 0.85);
    this.smoothWater.set(sw);   // 原地覆盖（smoothWater 是只读引用，别处已持有）
    this.elevDirty = true;
    for (let i = 0; i < N * N; i++) {
      const w = sw[i];
      px[i * 4 + 0] = Math.round(Math.min(1, Math.max(0, w)) * 255);
      if (w > 0.18 && w < 0.58) {
        const shoreSand = 1.0 - Math.abs(w - 0.38) / 0.20;
        px[i * 4 + 1] = Math.max(px[i * 4 + 1], Math.round(Math.min(1, Math.max(0, shoreSand * 0.92)) * 255));
      }
    }
    this.fieldDirty = true;
  }

  /**
   * 城池地基整平：以屏幕逻辑坐标为中心、radiusCells 格内的高程拉平到 level（外缘 4.5 格 S 曲线缓坡过渡），
   * 让整座城（建筑 / 城墙 / 地基层）站在同一高度的高台/平地上。改完调 flushFoundation 生效。
   */
  public flattenFoundation(screenX: number, screenY: number, W: number, H: number, radiusCells: number, level: number): void {
    const c = this.screenToCell(screenX, screenY, W, H);
    if (!c) return;
    const V = this.N + 1, hard = this.hardCorner ??= new Uint8Array(V * V);
    const r = radiusCells;
    const slopeW = 1.5;
    const x0 = Math.max(0, Math.floor(c.gx - r - slopeW - 1)), x1 = Math.min(this.N, Math.ceil(c.gx + r + slopeW + 1));
    const y0 = Math.max(0, Math.floor(c.gy - r - slopeW - 1)), y1 = Math.min(this.N, Math.ceil(c.gy + r + slopeW + 1));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.abs(x - c.gx) + Math.abs(y - c.gy);
        const s = Math.min(1, Math.max(0, (d - r) / slopeW));
        if (s >= 1) continue;
        const t = s * s * (3 - 2 * s); // Smoothstep 缓坡过渡：圈内 0（整平）→ 外缘 1（原样）
        const i = y * V + x;
        if (s === 0) hard[i] = 1;
        this.cornerElev[i] = level + (this.cornerElev[i] - level) * t;
      }
    }
    this.elevDirty = true;
  }

  /**
   * 为战术大山（MOUNTAIN_01~11）及其环山树林隆起双层自然高地丘陵台基（主峰平顶 4.0~4.8 级 + 山麓二级阶梯台地 2.8~3.2 级 + 外坡）：
   * 确保每座大山及山脚四周的树木都稳立在高地、丘陵山之上，绝不悬在平地上。调用后需调 flushFoundation() 生效。
   */
  public raiseMountainHillMound(
    screenX: number,
    screenY: number,
    W: number,
    H: number,
    mScale = 2.0,
    seed = 1,
    isForbiddenScreen?: (sx: number, sy: number) => boolean,
  ): void {
    const c = this.screenToCell(screenX, screenY, W, H);
    if (!c) return;
    const N = this.N;
    const V = N + 1;
    const scaleRatio = Math.max(0.65, Math.min(1.25, mScale / 2.0));
    const rCore = 2.8 * scaleRatio;      // 大山核心主峰平顶半径（格）
    const rBench = 5.2 * scaleRatio;     // 环山林木所在的二级丘陵台地半径（格）
    const slopeW = 3.4 * scaleRatio;     // 外围丘陵斜坡宽度（格）
    const maxR = rBench + slopeW + 1.5;

    const p1 = ((seed * 1.73) % 6.28318);
    const p2 = ((seed * 2.91 + 1.1) % 6.28318);
    const curCenterElev = this.elevationLevelAt(screenX, screenY, W, H);
    const summitH = Math.min(MAX_TAC_ELEV, Math.max(curCenterElev + (mScale <= 1.05 ? 1.1 : 2.0), 5.2 + ((Math.abs(seed) % 3) * 0.7)));
    const benchH = Math.max(4.0, summitH - 1.2);

    const x0 = Math.max(1, Math.floor(c.gx - maxR - 1));
    const x1 = Math.min(N - 1, Math.ceil(c.gx + maxR + 1));
    const y0 = Math.max(1, Math.floor(c.gy - maxR - 1));
    const y1 = Math.min(N - 1, Math.ceil(c.gy + maxR + 1));

    const isWetNear = (gx: number, gy: number): boolean => {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = Math.max(0, Math.min(N - 1, gx + dx));
          const ny = Math.max(0, Math.min(N - 1, gy + dy));
          if ((this.smoothWater[ny * N + nx] ?? 0) >= 0.14) return true;
        }
      }
      return false;
    };

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (isWetNear(x, y)) continue;
        if (isForbiddenScreen) {
          const pt = this.cellToScreen(x, y, W, H);
          if (isForbiddenScreen(pt.x, pt.y)) continue;
        }
        const dx = x - c.gx;
        const dy = y - c.gy;
        const theta = Math.atan2(dy, dx);
        const rJitter = 1.0 + 0.13 * Math.sin(2 * theta + p1) + 0.08 * Math.cos(3 * theta + p2);
        const dist = Math.hypot(dx, dy) / rJitter;
        if (dist >= rBench + slopeW) continue;

        let targetH = 0;
        if (dist <= rCore) {
          targetH = summitH;
        } else if (dist <= rCore + 1.2) {
          const s = (dist - rCore) / 1.2;
          const t = s * s * (3 - 2 * s);
          targetH = summitH + (benchH - summitH) * t;
        } else if (dist <= rBench) {
          targetH = benchH;
        } else {
          const s = Math.min(1, (dist - rBench) / slopeW);
          const t = s * s * (3 - 2 * s);
          targetH = benchH * (1 - t);
        }

        const idx = y * V + x;
        if (targetH > this.cornerElev[idx]) {
          this.cornerElev[idx] = targetH;
        }
      }
    }
    this.elevDirty = true;
  }

  /**
   * 为城外/野战城堡隆起自然平顶高地台基（1–7 级 DE 丘陵标准）：
   * 顶部平顶（默认 3~5 级）承载主城堡，二级台地承载配套营房/哨塔/拒马，外围缓坡平滑落回地面。
   * 调用后需调 flushFoundation() 生效。
   */
  public raiseCastleHillPlateau(
    screenX: number,
    screenY: number,
    W: number,
    H: number,
    seed = 1,
    targetLevel = 3.5,
    isForbiddenScreen?: (sx: number, sy: number) => boolean,
  ): void {
    const c = this.screenToCell(screenX, screenY, W, H);
    if (!c) return;
    const N = this.N;
    const V = N + 1;
    const rCore = 1.85;       // 城堡专属山头平顶半径（紧贴城堡底座）
    const innerSlopeW = 1.75; // 山头到山腰台地的清晰斜坡宽度
    const rBench = 4.6;       // 配套营房/哨塔/拒马所在的山腰台地半径
    const outerSlopeW = 3.2;  // 最外围缓坡落回平地
    const maxR = rBench + outerSlopeW + 1.5;

    const p1 = (Math.abs(seed) * 1.37) % 6.28318;
    const p2 = (Math.abs(seed) * 2.63 + 0.9) % 6.28318;
    const curCenterElev = this.elevationLevelAt(screenX, screenY, W, H);
    // 即使本来就在大片高地上，也在城堡脚下再抬高 ≥2.2 级（上限 7.0 级），形成“高地上的高地”
    const summitH = Math.min(7.0, Math.max(curCenterElev + 2.2, targetLevel));
    const benchH = Math.max(curCenterElev, Math.min(summitH - 1.8, Math.max(2.0, targetLevel - 1.8)));

    const x0 = Math.max(1, Math.floor(c.gx - maxR - 1));
    const x1 = Math.min(N - 1, Math.ceil(c.gx + maxR + 1));
    const y0 = Math.max(1, Math.floor(c.gy - maxR - 1));
    const y1 = Math.min(N - 1, Math.ceil(c.gy + maxR + 1));

    const isWetNear = (gx: number, gy: number): boolean => {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = Math.max(0, Math.min(N - 1, gx + dx));
          const ny = Math.max(0, Math.min(N - 1, gy + dy));
          if ((this.smoothWater[ny * N + nx] ?? 0) >= 0.14) return true;
        }
      }
      return false;
    };

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (isWetNear(x, y)) continue;
        const dx = x - c.gx;
        const dy = y - c.gy;
        const dRaw = Math.hypot(dx, dy);
        if (dRaw > maxR) continue;
        if (isForbiddenScreen) {
          const sp = this.cellToScreen(x, y, W, H);
          if (isForbiddenScreen(sp.x, sp.y)) continue;
        }
        const ang = Math.atan2(dy, dx);
        const wobble = 1.0 + 0.14 * Math.sin(3 * ang + p1) + 0.10 * Math.cos(2 * ang + p2);
        const d = dRaw / wobble;

        let targetH = 0;
        if (d <= rCore) {
          targetH = summitH;
        } else if (d <= rCore + innerSlopeW) {
          const t = (d - rCore) / innerSlopeW;
          const s = t * t * (3 - 2 * t);
          targetH = summitH + (benchH - summitH) * s;
        } else if (d <= rBench) {
          targetH = benchH;
        } else if (d <= rBench + outerSlopeW) {
          const t = (d - rBench) / outerSlopeW;
          const s = t * t * (3 - 2 * t);
          targetH = benchH * (1 - s);
        }
        const idx = y * V + x;
        if (targetH > this.cornerElev[idx]) {
          this.cornerElev[idx] = targetH;
        }
      }
    }
    this.elevDirty = true;
  }

  /**
   * 🔴 [2026-10-12 主人令「大城（Big City）：主城坐落开阔平原，周边远景散落 1~3 级开阔缓坡与远山」]
   * 大城都城宏伟开阔地势生成：
   * 1. 广袤平原主城基底：城池与宽幅护城河整平在 0 级开阔平坦地基上，保障大军排兵布阵与城防完整；
   * 2. 远景散落 1~3 级开阔缓坡与远山：在城防外围（28~48格）舒缓展开 4 组大范围平缓远山丘陵（半径 14~20 格宽），
   *    采用 C1 连续四次多项式平滑衰减，无锯齿、波澜壮阔，呈现帝国都城“一望无际、远山如黛”的壮美地理气象。
   */
  public flattenBigCityTerrain(
    screenX: number,
    screenY: number,
    W: number,
    H: number,
    seedStr: string,
    flatCells: number
  ): void {
    const c = this.screenToCell(screenX, screenY, W, H);
    if (!c) return;
    this.applySeedNoiseOffset(seedStr);

    let seed = 2166136261;
    for (let i = 0; i < seedStr.length; i++) seed = Math.imul(seed ^ seedStr.charCodeAt(i), 16777619);
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return (seed >>> 0) / 4294967296;
    };

    const prevElev = Float32Array.from(this.cornerElev);
    const cx = c.gx, cy = c.gy;
    const rFlat = flatCells;

    // 城防与护城河内圈整平为 0 级，外围生成 DE 平顶丘陵后与战略真实地理高程统一融合
    this.cornerElev.fill(0);

    // 2. 城防与护城河外缓冲带（rFlat 已含护城河 + 2.8 格平地缓冲）保持 0 级平地，外围生成 DE 平顶丘陵（1–7 级）
    this.generateDeElevationGrid(cx, cy, rFlat, 7.0, rnd, 'big_city');
    this.mergeRealGeoOutsideSettlement(prevElev, (x, y) => Math.hypot(x - cx, y - cy) - rFlat, 5.5);

    this.updateCornerLight();
    this.elevDirty = true;
  }

  /**
   * 统一地形融合（全据点单一口径）：
   * 内圈（distOutside <= 0）严格锁定城防/护城河/关隘台地/木栅地基；
   * 过渡带（0..blendW）与外圈（> blendW）将程序生成的 DE 丘陵与战略真实地理高程（0–16 级）平滑融合，
   * 并执行邻域梯级约束（|Δelev| <= 1.05）消除断崖破面与水面抬升。
   */
  private mergeRealGeoOutsideSettlement(
    prevElev: Float32Array,
    distOutside: (x: number, y: number) => number,
    blendW = 5.5,
    corridorCap?: (x: number, y: number) => number | null
  ): void {
    const N = this.N;
    const V = N + 1;
    let realMax = 0;
    for (let y = 0; y <= N; y++) {
      for (let x = 0; x <= N; x++) {
        if (distOutside(x, y) > blendW) {
          const h = prevElev[y * V + x];
          if (h > realMax) realMax = h;
        }
      }
    }
    if (realMax < 0.25) return;

    const locked = new Uint8Array(V * V);
    const isCornerWet = (x: number, y: number): boolean => {
      for (let dy = -1; dy <= 0; dy++) {
        for (let dx = -1; dx <= 0; dx++) {
          const gx = x + dx, gy = y + dy;
          if (gx >= 0 && gx < N && gy >= 0 && gy < N && (this.smoothWater[gy * N + gx] ?? 0) >= 0.16) {
            return true;
          }
        }
      }
      return false;
    };

    const hasStrongRealRelief = realMax >= 6.0;
    // 平原缓冲小些（~3.2 格）、丘陵中等（~5.5 格）、山地缓冲更大（7.2~12.5 格），让高山有舒展的山脚缓坡过渡
    const effectiveBlendW = realMax < 3.5
      ? Math.min(blendW, 3.2)
      : realMax < 7.0
        ? Math.max(blendW, 5.5)
        : Math.min(12.5, Math.max(blendW, 7.2 + (realMax - 7.0) * 0.6));
    for (let y = 0; y <= N; y++) {
      for (let x = 0; x <= N; x++) {
        const idx = y * V + x;
        const d = distOutside(x, y);
        if (d <= 0) {
          locked[idx] = 1;
          continue;
        }
        const procH = this.cornerElev[idx];
        if (isCornerWet(x, y)) {
          this.cornerElev[idx] = 0;
          locked[idx] = 1;
          continue;
        }
        let realH = prevElev[idx];
        if (corridorCap) {
          const cap = corridorCap(x, y);
          if (cap !== null && realH > cap) realH = cap;
        }
        const s = Math.min(1, d / Math.max(1, effectiveBlendW));
        const w = s * s * (3 - 2 * s);
        const procPart = hasStrongRealRelief
          ? (realH < 1.8 ? procH * 0.65 : procH * 0.25)
          : procH;
        const outerTarget = Math.max(realH, procPart);
        this.cornerElev[idx] = procH * (1 - w) + outerTarget * w;
      }
    }

    // 随最大高差动态调整四邻域梯级约束轮次（6~14 轮，只调非内圈顶点），保证平原紧凑、山地宽缓无断崖
    const relaxPasses = Math.min(14, Math.max(6, Math.ceil(realMax)));
    for (let pass = 0; pass < relaxPasses; pass++) {
      for (let y = 1; y < N; y++) {
        for (let x = 1; x < N; x++) {
          const idx = y * V + x;
          if (locked[idx]) continue;
          const h = this.cornerElev[idx];
          const minN = Math.min(
            this.cornerElev[idx - 1],
            this.cornerElev[idx + 1],
            this.cornerElev[idx - V],
            this.cornerElev[idx + V]
          );
          const maxN = Math.max(
            this.cornerElev[idx - 1],
            this.cornerElev[idx + 1],
            this.cornerElev[idx - V],
            this.cornerElev[idx + V]
          );
          if (h > minN + 1.05) this.cornerElev[idx] = minN + 1.05;
          else if (h < maxN - 1.05) this.cornerElev[idx] = maxN - 1.05;
        }
      }
    }

    // 梯级约束后对外围非锁定高地做各向同性高斯平滑，消除四邻域夹逼形成的棱角与直脊
    this.smoothElevatedCorners(3, locked);
  }

  /**
   * 🔴 [REA 逆向 `AoE2DE_s.exe` 0x14135E990 (`base_elevation_generate`) + 0x14135F1F0 (`check_elevation`) + 0x14103CC60 (`clean_elevation`)]
   * 在 120×120 地形格网 (gx, gy) 上生成 DE 风格平顶高地丘陵：
   * 1. `5×5` 邻域内聚生长 (`cost = 250 - 15 * bVar4 + rand(0..99)`)，配合 5×5 多数滤波消除细碎毛刺，轮廓圆润饱满；
   * 2. 分「近郊圈（紧贴护城河平地缓冲带外侧，100% 默认视野四角与外缘即可见）」与「远郊原野圈」两级分布，各山丘保持间距绝不连成环形围墙；
   * 3. 外圈 1~2 格阶梯斜坡 + 内部宽阔平坦台地顶面（Plateau Top），树木与大山稳立于平顶丘陵与山坡之上；
   * 4. `0x141046720` / `0x141046AE0` 填平 1 格窄沟、削去 1 格刀刃尖脊，保留清晰硬朗的平顶台地棱线。
   */
  /**
   * 🔴 [2026-10-20 主人令「整个地图的感觉就像，只有攻下险要才能过去的感觉」＋「添加非常多的高地，最高级别的高地」]
   * 关隘（险要）专属「峡谷天险横断」地貌生成器：
   * 1. 中央峡谷通道：行军走廊在城池外侧保持平整开阔（0 级），关隘内城 5 级、外城 2 级稳坐峡谷咽喉；
   * 2. 两翼崇山天堑（6~7 级最高峰）：南北两翼横贯整张地图，山势从谷底陡峭攀升至 6~7 级平顶崇山与连绵险峰；
   * 3. 严格遵循 DE 8 邻域高差 <= 1、填平窄沟、削去尖脊、角点保边光照，360° 等轴浮雕光影；
   * 4. 彻底封死侧翼绕行，形成「两山夹一关，断绝通路，唯有关城可通」的千古雄关史诗气势。
   */
  /**
   * 🔴 [2026-10-20 主人令「整个地图的感觉就像，只有攻下险要才能过去的感觉」＋「还要有在高地上放高地，不然看不出效果」]
   * 关隘（险要）专属「梯级多层嵌套高台 / 高地上放高地」地貌生成器：
   * 1. 中央峡谷通道：行军走廊在城池外侧保持平整开阔（0 级），关城横断峡谷咽喉（内城 5 级矩形台、外城 2 级平地）；
   * 2. 第一级基座高台（Level 2~3）：南北两翼横贯全图的广阔平顶台地，自谷底拔地而起；
   * 3. 第二级嵌套台地（Level 4~5，高地上放高地）：在一级基座高台面上，拔起数座椭圆/长条状平顶山梁高地；
   * 4. 第三级峰顶天堑（Level 6~7，绝顶峰峦）：在二级高台之上拔地而起数座最高级主峰，形成梯级嵌套、层峦叠嶂的立体高地；
   * 5. 严格保证平顶台地角点不模糊（isFlatCorner 保边光照），8 邻域落差 <= 1，消除撕裂。
   */
  /**
   * 🔴 [2026-10-20 主人令「整个地图的感觉就像，只有攻下险要才能过去的感觉」＋「还要有在高地上放高地，不然看不出效果」]
   * 关隘（险要）专属「梯级多层嵌套高台 / 高地上放高地」地貌生成器：
   * 1. 中央峡谷通道：行军走廊在城池外侧保持平整开阔（0 级），关城横断峡谷咽喉（内城 5 级矩形台、外城 2 级平地）；
   * 2. 第一层基础高台（Level 2~3）：南北两翼横贯全图的广阔平顶台地，自谷底平稳拔起；
   * 3. 第二层嵌套高台（Level 4~5，高地上放高地）：在一级台地之上，拔起数座独立平顶山梁高台；
   * 4. 第三层绝顶主峰（Level 6~7，高地上再放高地）：在二级高台之上拔地而起最高峰顶台，形成三级层峦叠嶂；
   * 5. 严格保证平顶台地角点不模糊（isFlatCorner 保边光照），8 邻域落差 <= 1，消除撕裂。
   */
  private generatePassGorgeTerrain(
    cx: number,
    cy: number,
    wallCenterI: number,
    wallCenterJ: number,
    outerHalfI: number,
    outerHalfJ: number,
    rnd: () => number,
    roadDir: PassValleyDir = 'e'
  ): void {
    const N = this.N;
    const V = N + 1;
    const tileElev = new Int8Array(N * N);

    const cgx = cx + (wallCenterI - wallCenterJ) * 0.5;
    const cgy = cy + (wallCenterI + wallCenterJ) * 0.5;

    // 保护范围：关隘城池本身及外围缓坡
    const inPassProtect = (gx: number, gy: number): boolean => {
      const ddx = gx - cx, ddy = gy - cy;
      const di = (ddx + ddy) - wallCenterI;
      const dj = (ddy - ddx) - wallCenterJ;
      const dOut = Math.max(Math.abs(di) - outerHalfI, Math.abs(dj) - outerHalfJ);
      return dOut <= 1.2;
    };

    const isWet = (gx: number, gy: number) =>
      gx >= 0 && gx < N && gy >= 0 && gy < N && (this.smoothWater[gy * N + gx] ?? 0) >= 0.16;

    // 🔴 [2026-12-08 主人令「该改就改」] 关隘就卡在要道上：有战略陆路时山谷对准道路（passValleyAxisFromRoads），只有没有路的关隘才按 8 朝向随机；险要保持三层（2026-11-04 主人「你把险要改为二层了？我以前的险要是三层」）。
    // 1. 凹地顺谷主轴角 θ = passValleyDirAngle(roadDir) + 每图微幅自然偏角；
    //    在 (u, v) 旋转坐标系下，u 为顺谷轴（+u 为谷口微敞端、-u 为谷底收束端，确保 8 朝向正反各异），v 为横谷轴（两侧凸起山脉）；
    // 2. 两翼凸起严格恢复三层阶梯高台（Tier 1: 3 级基座 -> Tier 2: 5 级中层高台 -> Tier 3: 7 级顶层主峰），
    //    每层之间留足 3.2~4.0 格宽平顶台阶，彻底杜绝 clean_elevation 坡度约束削平第三层。
    const baseTheta = passValleyDirAngle(roadDir) + (rnd() - 0.5) * 0.14;
    const cosT = Math.cos(baseTheta), sinT = Math.sin(baseTheta);
    const halfCorridor = Math.max(10.0, (outerHalfI + outerHalfJ) * 0.5 - 0.2);
    const p0 = rnd() * 6.28, p1 = rnd() * 6.28, p2 = rnd() * 6.28, p3 = rnd() * 6.28, p4 = rnd() * 6.28;
    const p5 = rnd() * 6.28, p6 = rnd() * 6.28, p7 = rnd() * 6.28, p8 = rnd() * 6.28;
    const bendAmp = (rnd() - 0.5) * 4.2;

    // ── 第一阶段：按 8 朝向生成中央 0 级凹地与两侧三层阶梯高台基座（Tier 1: 3 级 -> Tier 2: 5 级 -> Tier 3: 7 级）──
    for (let gy = 0; gy < N; gy++) {
      for (let gx = 0; gx < N; gx++) {
        if (inPassProtect(gx, gy) || isWet(gx, gy)) continue;

        const dx = gx - cgx, dy = gy - cgy;
        const u = dx * cosT + dy * sinT;
        const vRaw = -dx * sinT + dy * cosT;

        // 远离关城核心后，凹地走廊带自然 S 形蜿蜒与朝向端（+u）微喇叭口张开，使 8 个朝向每张图轮廓各异
        const uDamp = Math.min(1.0, Math.max(0.0, (Math.abs(u) - 10.0) / 16.0));
        const vCenter = bendAmp * Math.sin(u * 0.05 + p0) * uDamp;
        const v = vRaw - vCenter;
        const flare = Math.max(-1.2, Math.min(2.6, (u / 32.0) * 2.2)) * uDamp;

        const damp = Math.min(1.0, Math.max(0.22, Math.abs(u) / 13.5));
        const jitterL = (2.1 * Math.sin(u * 0.13 + p1) + 1.3 * Math.cos(u * 0.27 + p2)) * damp;
        const jitterR = (2.1 * Math.sin(u * 0.13 + p3) + 1.3 * Math.cos(u * 0.27 + p4)) * damp;

        const footL = -(halfCorridor + flare) + jitterL;
        const footR = (halfCorridor + flare) + jitterR;

        let dMountain = 0;
        let sideSign = 1;
        if (v < footL) {
          dMountain = footL - v;
          sideSign = -1;
        } else if (v > footR) {
          dMountain = v - footR;
          sideSign = 1;
        }

        if (dMountain <= 0) {
          tileElev[gy * N + gx] = 0;
        } else {
          // 第一层凸起高台（Level 3 宽平顶基座）
          let h = dMountain <= 0.85 ? 1 : dMountain <= 1.75 ? 2 : 3;

          // 第二层凸起高台（Level 5 中层平顶台地：在一层台地上预留 ~2.8 格宽平顶台阶后拔起）
          const wave2 = 1.3 * Math.sin(u * 0.11 + (sideSign < 0 ? p5 : p6)) + 0.8 * Math.cos(u * 0.23 + p2);
          const dTier2 = dMountain - (4.5 + wave2);
          if (dTier2 > 0) {
            h = dTier2 <= 0.9 ? 4 : 5;
          }

          // 第三层凸起高台（Level 7 顶层绝顶主峰：在二层 5 级台地上再预留 ~3.2 格宽平顶台阶后拔起）
          const wave3 = 1.4 * Math.sin(u * 0.09 + (sideSign < 0 ? p7 : p8)) + 0.9 * Math.cos(u * 0.19 + p4);
          const dTier3 = dMountain - (8.3 + wave3);
          if (dTier3 > 0) {
            h = dTier3 <= 0.9 ? 6 : 7;
          }

          tileElev[gy * N + gx] = h;
        }
      }
    }

    // ── 第二阶段：在两翼高地上撒布「高地上叠高地」立体子山头、弯曲短脊与山间凹鞍，彻底打破 7 级死平大桌面 ──
    interface RotMound {
      u: number;
      v: number;
      ru: number;
      rv: number;
      ang: number;
      deltaH: number;     // >0 为向上叠高地（+2..+6 级），<0 为向下切凹鞍（-2..-3 级）
      flatRatio: number;  // 平顶比例（0.45..0.68）
      asym: number;       // 坡肩不对称系数
    }
    const rotMounds: RotMound[] = [];

    // 1) 沿两翼高地纵深多层分布（近翼 + 中翼 + 远翼），保证整片高地顶面层峦叠嶂、无大块死平地
    const depthBands = [
      { vOffMin: 4.5, vOffMax: 10.5, countPerSide: 7, ruMin: 5.5, ruMax: 10.0, rvMin: 3.5, rvMax: 6.2, boostMin: 2, boostMax: 4 },
      { vOffMin: 11.0, vOffMax: 24.0, countPerSide: 9, ruMin: 6.5, ruMax: 13.0, rvMin: 4.5, rvMax: 8.5, boostMin: 2, boostMax: 5 },
      { vOffMin: 24.0, vOffMax: 46.0, countPerSide: 8, ruMin: 7.5, ruMax: 15.0, rvMin: 5.5, rvMax: 10.5, boostMin: 2, boostMax: 6 },
    ];
    for (const side of [-1, 1]) {
      for (const band of depthBands) {
        for (let k = 0; k < band.countPerSide; k++) {
          const uBase = -52 + ((k + 0.5) / band.countPerSide) * 104 + (rnd() - 0.5) * 9.0;
          const vAbs = halfCorridor + band.vOffMin + rnd() * (band.vOffMax - band.vOffMin);
          const v0 = side * vAbs;
          const ru = band.ruMin + rnd() * (band.ruMax - band.ruMin);
          const rv = band.rvMin + rnd() * (band.rvMax - band.rvMin);
          const ang = (rnd() - 0.5) * 0.9;
          const isSaddle = k % 4 === 3; // 约 1/4 切出山间凹鞍，把大片台地切成连绵群山
          const deltaH = isSaddle
            ? -(2 + Math.floor(rnd() * 2)) // -2 或 -3 级
            : band.boostMin + Math.floor(rnd() * (band.boostMax - band.boostMin + 1));
          rotMounds.push({
            u: uBase,
            v: v0,
            ru,
            rv,
            ang,
            deltaH,
            // 山地外翼坡肩更舒展（平顶比更小、坡缓冲更宽），高低不等随机分布
            flatRatio: 0.34 + rnd() * 0.24,
            asym: 0.68 + rnd() * 0.64,
          });
          // 大山头上再叠一层更高的小峰顶（高地上叠高地再叠峰）
          if (!isSaddle && deltaH >= 3 && rnd() < 0.65) {
            rotMounds.push({
              u: uBase + (rnd() - 0.5) * ru * 0.35,
              v: v0 + side * (1.2 + rnd() * 2.2),
              ru: Math.max(3.8, ru * (0.46 + rnd() * 0.18)),
              rv: Math.max(3.0, rv * (0.46 + rnd() * 0.18)),
              ang: ang + (rnd() - 0.5) * 0.4,
              deltaH: 2 + Math.floor(rnd() * 3),
              flatRatio: 0.32 + rnd() * 0.20,
              asym: 0.72 + rnd() * 0.56,
            });
          }
        }
      }
    }

    for (let gy = 0; gy < N; gy++) {
      for (let gx = 0; gx < N; gx++) {
        if (inPassProtect(gx, gy) || isWet(gx, gy)) continue;
        const baseH = tileElev[gy * N + gx];
        if (baseH < 2) continue;
        const dx = gx - cgx, dy = gy - cgy;
        const u = dx * cosT + dy * sinT;
        const uDamp = Math.min(1.0, Math.max(0.0, (Math.abs(u) - 10.0) / 16.0));
        const v = (-dx * sinT + dy * cosT) - bendAmp * Math.sin(u * 0.05 + p0) * uDamp;
        let upDelta = 0;
        let downDelta = 0;
        for (const m of rotMounds) {
          const du0 = u - m.u, dv0 = v - m.v;
          const maxR = Math.max(m.ru, m.rv) * 1.35;
          if (Math.abs(du0) > maxR || Math.abs(dv0) > maxR) continue;
          const ca = Math.cos(m.ang), sa = Math.sin(m.ang);
          const du = du0 * ca + dv0 * sa;
          const dv = -du0 * sa + dv0 * ca;
          const asymRu = du >= 0 ? m.ru * m.asym : m.ru / m.asym;
          const d = Math.hypot(du / asymRu, dv / m.rv);
          if (d >= 1.0) continue;
          let f = 1.0;
          if (d > m.flatRatio) {
            const s = (d - m.flatRatio) / (1.0 - m.flatRatio);
            f = 1.0 - s * s * (3 - 2 * s);
          }
          const dh = m.deltaH * f;
          if (dh > upDelta) upDelta = dh;
          else if (dh < downDelta) downDelta = dh;
        }
        const netH = Math.round(baseH + upDelta + downDelta);
        tileElev[gy * N + gx] = Math.max(2, Math.min(15, netH));
      }
    }

    const D4: ReadonlyArray<[number, number]> = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    const D8: ReadonlyArray<[number, number]> = [
      [-1, 0], [1, 0], [0, -1], [0, 1],
      [-1, -1], [1, -1], [-1, 1], [1, 1],
    ];

    // DE clean_elevation：1) 填平窄沟 2) 削去尖脊 3) 强制 8 邻域落差 <= 1（上限放开至 15 级）
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 2; y < N - 2; y++) {
        for (let x = 2; x < N - 2; x++) {
          if (inPassProtect(x, y) || isWet(x, y)) continue;
          const idx = y * N + x;
          const h = tileElev[idx];
          const hN = tileElev[(y - 1) * N + x], hS = tileElev[(y + 1) * N + x];
          const hW = tileElev[y * N + (x - 1)], hE = tileElev[y * N + (x + 1)];
          if ((hN > h && hS > h) || (hW > h && hE > h)) {
            tileElev[idx] = Math.min(15, h + 1);
          }
        }
      }
      for (let y = 2; y < N - 2; y++) {
        for (let x = 2; x < N - 2; x++) {
          const idx = y * N + x;
          const h = tileElev[idx];
          if (h <= 0) continue;
          const hN = tileElev[(y - 1) * N + x], hS = tileElev[(y + 1) * N + x];
          const hW = tileElev[y * N + (x - 1)], hE = tileElev[y * N + (x + 1)];
          if ((hN < h && hS < h) || (hW < h && hE < h)) {
            tileElev[idx] = h - 1;
          }
        }
      }
    }

    for (let pass = 0; pass < 14; pass++) {
      let changed = false;
      for (let y = 1; y < N - 1; y++) {
        for (let x = 1; x < N - 1; x++) {
          if (inPassProtect(x, y) || isWet(x, y)) {
            if (tileElev[y * N + x] !== 0) {
              tileElev[y * N + x] = 0;
              changed = true;
            }
            continue;
          }
          const cur = tileElev[y * N + x];
          if (cur <= 0) continue;
          for (const [dx, dy] of D8) {
            const nbrH = tileElev[(y + dy) * N + (x + dx)];
            if (cur - nbrH > 1) {
              tileElev[y * N + x] = nbrH + 1;
              changed = true;
              break;
            }
          }
        }
      }
      if (!changed) break;
    }

    // 转换至角点网格：平顶台地与平地角点锁定严禁模糊，仅对斜坡角点做轻量圆角
    const hillCorners = new Float32Array(V * V);
    const isFlatCorner = new Uint8Array(V * V);
    for (let gy = 0; gy <= N; gy++) {
      for (let gx = 0; gx <= N; gx++) {
        if (inPassProtect(gx, gy)) {
          isFlatCorner[gy * V + gx] = 1;
          continue;
        }
        if (
          (gx > 0 && gy > 0 && isWet(gx - 1, gy - 1)) ||
          (gx < N && gy > 0 && isWet(gx, gy - 1)) ||
          (gx > 0 && gy < N && isWet(gx - 1, gy)) ||
          (gx < N && gy < N && isWet(gx, gy))
        ) {
          isFlatCorner[gy * V + gx] = 1;
          continue;
        }

        let sum = 0, count = 0, minT = 99, maxT = -99;
        const sampleT = (tx: number, ty: number) => {
          const v = tileElev[ty * N + tx];
          sum += v;
          count++;
          if (v < minT) minT = v;
          if (v > maxT) maxT = v;
        };
        if (gx > 0 && gy > 0) sampleT(gx - 1, gy - 1);
        if (gx < N && gy > 0) sampleT(gx, gy - 1);
        if (gx > 0 && gy < N) sampleT(gx - 1, gy);
        if (gx < N && gy < N) sampleT(gx, gy);

        const h = count > 0 ? sum / count : 0;
        hillCorners[gy * V + gx] = h;
        // 四角相邻瓦片同高（0 级平地、3 级台面、5 级台面、7 级顶台），锁定角点，保住平顶台地棱角！
        if (minT === maxT) {
          isFlatCorner[gy * V + gx] = 1;
        }
      }
    }

    // 对高地丘陵做 3 遍各向同性高斯平滑（仅保护 0 级平地外圈与水体，不再锁死台地折角），消除棱角使山包圆润自然
    const prev = new Float32Array(V * V);
    for (let pass = 0; pass < 3; pass++) {
      prev.set(hillCorners);
      for (let gy = 1; gy < N; gy++) {
        for (let gx = 1; gx < N; gx++) {
          const idx = gy * V + gx;
          if (isFlatCorner[idx] && prev[idx] <= 0.001) continue;
          const c = prev[idx];
          const n = prev[idx - V], s = prev[idx + V], w = prev[idx - 1], e = prev[idx + 1];
          const nw = prev[idx - V - 1], ne = prev[idx - V + 1], sw = prev[idx + V - 1], se = prev[idx + V + 1];
          hillCorners[idx] = (c * 4 + (n + s + w + e) * 2 + (nw + ne + sw + se)) / 16;
        }
      }
    }

    for (let i = 0; i < V * V; i++) {
      if (hillCorners[i] > this.cornerElev[i]) {
        this.cornerElev[i] = hillCorners[i];
      }
    }
    if (this.data?.elev && this.data.elev.length === N * N) {
      for (let i = 0; i < N * N; i++) {
        if (tileElev[i] > this.data.elev[i]) {
          this.data.elev[i] = tileElev[i];
        }
      }
    }
  }

  private generateDeElevationGrid(
    cx: number,
    cy: number,
    rProtect: number,
    maxLevel: number,
    rnd: () => number,
    category: 'big_city' | 'medium_city' | 'small_city' | 'stockade' | 'pass'
  ): void {
    const N = this.N;
    const V = N + 1;
    const tileElev = new Int8Array(N * N);

    // 城池与护城河采用八角等轴距离保护，既严密保护城墙与护城河平地，又让屏幕四角斜向近郊自然露出丘陵
    const cityDist = (gx: number, gy: number): number => {
      const dx = Math.abs(gx - cx), dy = Math.abs(gy - cy);
      return Math.hypot(dx, dy) * 0.62 + (dx + dy) * 0.7071 * 0.38;
    };
    const inProtect = (gx: number, gy: number) => cityDist(gx, gy) < rProtect;
    const isWet = (gx: number, gy: number) =>
      gx >= 0 && gx < N && gy >= 0 && gy < N && (this.smoothWater[gy * N + gx] ?? 0) >= 0.16;

    // 生长边界：在 rProtect 外留 1.0~2.4 格随方位角自然起伏的缓冲，既让 100% 视野外圈能看到高地，又杜绝连成环形墙
    const wobPhase1 = rnd() * Math.PI * 2;
    const wobPhase2 = rnd() * Math.PI * 2;
    const inGrowthGuard = memoGrid(N, (gx: number, gy: number): boolean => {
      const dx = gx - cx, dy = gy - cy;
      const dist = cityDist(gx, gy);
      const ang = Math.atan2(dy, dx);
      const guardR = rProtect + 1.1 + 1.1 * Math.sin(3 * ang + wobPhase1) + 0.8 * Math.cos(2 * ang + wobPhase2);
      return dist < guardR;
    });

    const isBig = category === 'big_city';
    const isPass = category === 'pass';
    const isStockade = category === 'stockade';
    const maxIntLevel = Math.max(3, Math.min(7, Math.floor(maxLevel)));

    const D4: ReadonlyArray<[number, number]> = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    const D8: ReadonlyArray<[number, number]> = [
      [-1, 0], [1, 0], [0, -1], [0, 1],
      [-1, -1], [1, -1], [-1, 1], [1, 1],
    ];

    // DE 0x14135E990 + 0x14135F1F0：5×5 邻域内聚生长圆润团块
    const growCohesiveClump = (
      seedX: number,
      seedY: number,
      targetTiles: number,
      axisAngle: number,
      aniso: number
    ): Set<number> => {
      const clump: Set<number> = new GridSet(N * N);
      if (seedX < 3 || seedX >= N - 3 || seedY < 3 || seedY >= N - 3) return clump;
      if (inGrowthGuard(seedX, seedY) || isWet(seedX, seedY)) return clump;

      const visited = new Uint8Array(N * N);
      const startIdx = seedY * N + seedX;
      clump.add(startIdx);
      visited[startIdx] = 1;

      const cosA = Math.cos(axisAngle), sinA = Math.sin(axisAngle);
      const count5x5 = (x: number, y: number): number => {
        let cnt = 0;
        for (let dy = -2; dy <= 2; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= N) continue;
          const row = ny * N;
          for (let dx = -2; dx <= 2; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= N) continue;
            if (clump.has(row + nx)) cnt++;
          }
        }
        return cnt;
      };

      const frontier: Array<{ x: number; y: number; cost: number }> = [];
      const pushNbrs = (cx0: number, cy0: number) => {
        for (const [dx, dy] of D4) {
          const nx = cx0 + dx, ny = cy0 + dy;
          if (nx < 3 || nx >= N - 3 || ny < 3 || ny >= N - 3) continue;
          if (inGrowthGuard(nx, ny) || isWet(nx, ny)) continue;
          const nIdx = ny * N + nx;
          if (visited[nIdx]) continue;
          visited[nIdx] = 1;
          const bVar4 = count5x5(nx, ny);
          const rx = nx - seedX, ry = ny - seedY;
          const crossAxis = Math.abs(-rx * sinA + ry * cosA);
          // DE 0x14135E990 原生优先队列权重公式: 250 - 15 * bVar4 + rand(0..99)
          const cost = (250 - 15 * bVar4) + Math.floor(rnd() * 95) + Math.floor(crossAxis * aniso * 8);
          frontier.push({ x: nx, y: ny, cost });
        }
      };

      pushNbrs(seedX, seedY);

      while (frontier.length > 0 && clump.size < targetTiles) {
        let bestIdx = 0;
        let bestCost = frontier[0].cost;
        for (let i = 1; i < frontier.length; i++) {
          if (frontier[i].cost < bestCost) {
            bestCost = frontier[i].cost;
            bestIdx = i;
          }
        }
        const pick = frontier[bestIdx];
        frontier[bestIdx] = frontier[frontier.length - 1];
        frontier.pop();

        if (count5x5(pick.x, pick.y) > 0) {
          clump.add(pick.y * N + pick.x);
          pushNbrs(pick.x, pick.y);
        }
      }

      // 5×5 多数平滑：填平内部空洞并抹除单格毛刺，使高台轮廓圆润饱满
      const toAdd: number[] = [];
      for (let y = 3; y < N - 3; y++) {
        for (let x = 3; x < N - 3; x++) {
          const idx = y * N + x;
          if (clump.has(idx) || inGrowthGuard(x, y) || isWet(x, y)) continue;
          if (count5x5(x, y) >= 13) toAdd.push(idx);
        }
      }
      for (const idx of toAdd) clump.add(idx);

      const toRem: number[] = [];
      for (const idx of clump) {
        const x = idx % N, y = (idx - x) / N;
        let n4 = 0;
        for (const [dx, dy] of D4) {
          if (clump.has((y + dy) * N + (x + dx))) n4++;
        }
        if (n4 <= 1) toRem.push(idx);
      }
      for (const idx of toRem) clump.delete(idx);

      return clump;
    };

    // 识别外围森林/树木团块与真实 DEM 山脊，作为优先高地种子（保证树长在丘陵/山上）
    const prioritySeeds: Array<{ x: number; y: number }> = [];
    const treeTileMask = new Uint8Array(N * N);
    const sf = this.smoothForest;
    if (sf) {
      for (let y = 4; y < N - 4; y++) {
        for (let x = 4; x < N - 4; x++) {
          if (inProtect(x, y) || isWet(x, y)) continue;
          if (sf[y * N + x] >= 0.16) {
            treeTileMask[y * N + x] = 1;
            if (!inGrowthGuard(x, y) && x % 4 === 0 && y % 4 === 0) {
              const close = prioritySeeds.some(s => Math.hypot(s.x - x, s.y - y) < 13);
              if (!close) prioritySeeds.push({ x, y });
            }
          }
        }
      }
    }
    if (Array.isArray(this.data?.objects)) {
      const treeCellCounts = new Int16Array(N * N);
      for (const ob of this.data.objects) {
        if (!ob?.name) continue;
        const r = resolveNatureSprite(ob.name);
        if (!r || r[0] !== 'NATURE') continue;
        const ast = r[1];
        if (/^(PLANT|UNDERBRUSH|ROCK|FORAGE|FALLEN_LEAVES|FELLED|STUMP|FLOWER|GRASS|WEED|SHRUB|BUSH_GREEN|MINE_|DECAL|CACTUS|FERNPATCH|REEDS|WATER_LILY|SKELETON|ANIMAL_SKELETON|GRAVES|BARRELS|RUGS|OYSTERS)/i.test(ast)) continue;
        if (!/TREE|PINE|OAK|BAMBOO|PALM|BIRCH|CYPRESS|MAPLE|WILLOW|OLIVE|BAOBAB|BRAZILWOOD|JUNGLE|RAINFOREST|ACACIA|MANGROVE|BLOSSOM|GINKGO|EUCALYPTUS|MONKEY_PUZZLE|SPRUCE/i.test(ast)) continue;
        const gx = Math.round((ob.x ?? 0) - 0.5);
        const gy = Math.round((ob.y ?? 0) - 0.5);
        if (gx < 3 || gx >= N - 3 || gy < 3 || gy >= N - 3) continue;
        if (inProtect(gx, gy) || isWet(gx, gy)) continue;
        treeCellCounts[gy * N + gx]++;
      }
      for (let y = 4; y < N - 4; y++) {
        for (let x = 4; x < N - 4; x++) {
          if (treeCellCounts[y * N + x] <= 0) continue;
          let nearTrees = 0;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              nearTrees += treeCellCounts[(y + dy) * N + (x + dx)];
            }
          }
          if (nearTrees >= 2) {
            for (let dy = -1; dy <= 1; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                const nx = x + dx, ny = y + dy;
                if (!inProtect(nx, ny) && !isWet(nx, ny)) treeTileMask[ny * N + nx] = 1;
              }
            }
            if (!inGrowthGuard(x, y)) {
              const close = prioritySeeds.some(s => Math.hypot(s.x - x, s.y - y) < 13);
              if (!close) prioritySeeds.push({ x, y });
            }
          }
        }
      }
    }
    if (this.origElev && this.origElev.length === N * N) {
      for (let y = 6; y < N - 6; y += 4) {
        for (let x = 6; x < N - 6; x += 4) {
          if (inGrowthGuard(x, y) || isWet(x, y)) continue;
          if (this.origElev[y * N + x] >= 2) {
            const close = prioritySeeds.some(s => Math.hypot(s.x - x, s.y - y) < 13);
            if (!close) prioritySeeds.push({ x, y });
          }
        }
      }
    }

    // 将团块转为「外缘阶梯斜坡 + 内部宽阔平顶台地」高程
    const applyPlateauElevation = (region: Set<number>, basePeakH: number, summitH: number = basePeakH) => {
      let maxD = 1;
      const dist = new Map<number, number>();
      let q: number[] = [];
      for (const idx of region) {
        const x = idx % N, y = (idx - x) / N;
        let isEdge = false;
        for (const [dx, dy] of D8) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || nx >= N || ny < 0 || ny >= N || !region.has(ny * N + nx)) {
            isEdge = true;
            break;
          }
        }
        if (isEdge) {
          dist.set(idx, 1);
          q.push(idx);
        }
      }
      while (q.length > 0) {
        const nextQ: number[] = [];
        for (const idx of q) {
          const curD = dist.get(idx)!;
          if (curD > maxD) maxD = curD;
          const x = idx % N, y = (idx - x) / N;
          for (const [dx, dy] of D4) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || nx >= N || ny < 0 || ny >= N) continue;
            const nbr = ny * N + nx;
            if (region.has(nbr) && !dist.has(nbr)) {
              dist.set(nbr, curD + 1);
              nextQ.push(nbr);
            }
          }
        }
        q = nextQ;
      }
      for (const idx of region) {
        const d = dist.get(idx) ?? 1;
        let h = Math.min(basePeakH, Math.round(d * 1.25));
        if (summitH > basePeakH && maxD >= 4 && d >= 4) {
          h = Math.min(summitH, basePeakH + (d - 3));
        }
        if (h > tileElev[idx]) tileElev[idx] = h;
      }
    };

    const placedSeeds: Array<{ x: number; y: number }> = [];

    // 第一圈：城防护城河缓冲外侧的「近郊高地圈」（距离 rProtect + 2.0 ~ rProtect + 8.5 格），
    // 分布在四角与侧翼方位，确保 100% 默认缩放视野下护城河外缘即可清晰看到立体平顶高地与林木丘陵，且各山丘间隔 >= 12 格绝不围城
    const nearCount = isPass ? 3 : isStockade ? 3 : 5;
    const baseAng0 = rnd() * Math.PI * 2;
    for (let k = 0; k < nearCount; k++) {
      const targetAng = baseAng0 + (k * Math.PI * 2) / nearCount + (rnd() - 0.5) * 0.45;
      let seedX = 0, seedY = 0, found = false;

      // 优先在该方位扇区内寻找有树木或森林的近郊点
      for (const ps of prioritySeeds) {
        const d = cityDist(ps.x, ps.y);
        if (d < rProtect + 1.8 || d > rProtect + 9.5) continue;
        const angDiff = Math.abs(Math.atan2(Math.sin(Math.atan2(ps.y - cy, ps.x - cx) - targetAng), Math.cos(Math.atan2(ps.y - cy, ps.x - cx) - targetAng)));
        if (angDiff > 0.75) continue;
        const tooClose = placedSeeds.some(s => Math.hypot(s.x - ps.x, s.y - ps.y) < 12);
        if (!tooClose && !inGrowthGuard(ps.x, ps.y) && !isWet(ps.x, ps.y)) {
          seedX = ps.x;
          seedY = ps.y;
          found = true;
          break;
        }
      }

      if (!found) {
        for (let attempt = 0; attempt < 36; attempt++) {
          const ang = targetAng + (rnd() - 0.5) * 0.55;
          const rad = rProtect + 2.5 + rnd() * 5.0;
          const sx = Math.round(cx + Math.cos(ang) * rad);
          const sy = Math.round(cy + Math.sin(ang) * rad);
          if (sx < 5 || sx >= N - 5 || sy < 5 || sy >= N - 5) continue;
          const tooClose = placedSeeds.some(s => Math.hypot(s.x - sx, s.y - sy) < 12);
          if (!tooClose && !inGrowthGuard(sx, sy) && !isWet(sx, sy) && tileElev[sy * N + sx] === 0) {
            seedX = sx;
            seedY = sy;
            found = true;
            break;
          }
        }
      }
      if (!found) continue;

      const peakH = Math.min(maxIntLevel, rnd() < 0.72 ? 4 : 3);
      const tangentAng = Math.atan2(seedY - cy, seedX - cx) + Math.PI * 0.5 + (rnd() - 0.5) * 0.6;
      const clumpTiles = 68 + Math.floor(rnd() * 48);
      const region = growCohesiveClump(seedX, seedY, clumpTiles, tangentAng, 0.45 + rnd() * 0.65);
      if (region.size < 18) continue;

      placedSeeds.push({ x: seedX, y: seedY });
      applyPlateauElevation(region, Math.min(maxIntLevel, 3), peakH);
    }

    // 第二圈：中远景战场原野高地（6 ~ 9 处宽阔平顶高地）
    const outerClumpCount = isBig ? (6 + Math.floor(rnd() * 3)) : (6 + Math.floor(rnd() * 3));
    const totalOuter = Math.min(9, Math.max(outerClumpCount, Math.min(8, prioritySeeds.length)));

    for (let c = 0; c < totalOuter; c++) {
      let seedX = 0, seedY = 0, found = false;

      if (c < prioritySeeds.length) {
        const ps = prioritySeeds[c];
        const tooClose = placedSeeds.some(s => Math.hypot(s.x - ps.x, s.y - ps.y) < 14);
        if (!tooClose && !inGrowthGuard(ps.x, ps.y) && !isWet(ps.x, ps.y) && tileElev[ps.y * N + ps.x] === 0) {
          seedX = ps.x;
          seedY = ps.y;
          found = true;
        }
      }

      if (!found) {
        for (let attempt = 0; attempt < 80; attempt++) {
          const sx = 7 + Math.floor(rnd() * (N - 14));
          const sy = 7 + Math.floor(rnd() * (N - 14));
          const tooClose = placedSeeds.some(s => Math.hypot(s.x - sx, s.y - sy) < 15);
          if (!tooClose && !inGrowthGuard(sx, sy) && !isWet(sx, sy) && tileElev[sy * N + sx] === 0) {
            seedX = sx;
            seedY = sy;
            found = true;
            break;
          }
        }
      }
      if (!found) continue;

      const demH = this.origElev ? (this.origElev[seedY * N + seedX] ?? 0) : 0;
      const hRoll = rnd();
      let peakH = 2 + Math.floor(hRoll * 3);
      if (maxIntLevel >= 5 && (hRoll >= 0.45 || demH >= 2)) {
        peakH = 4 + Math.floor(rnd() * (maxIntLevel - 3));
      }
      peakH = Math.max(2, Math.min(maxIntLevel, peakH));

      const styleRoll = rnd();
      const axisAngle = rnd() * Math.PI;
      const aniso = styleRoll < 0.45 ? 0.25 : styleRoll < 0.80 ? (0.75 + rnd() * 0.8) : (1.35 + rnd() * 0.8);
      const clumpTiles = isBig
        ? (105 + Math.floor(rnd() * 95))
        : (80 + Math.floor(rnd() * 85));

      const region = growCohesiveClump(seedX, seedY, clumpTiles, axisAngle, aniso);
      if (region.size < 24) continue;

      placedSeeds.push({ x: seedX, y: seedY });
      applyPlateauElevation(region, Math.min(maxIntLevel, 3), peakH);
    }

    // 保底：外围树木所在格若尚未在丘陵上，按 DE 5×5 内聚生长平顶丘陵托底，保证树长在丘陵上
    for (let y = 4; y < N - 4; y += 3) {
      for (let x = 4; x < N - 4; x += 3) {
        const idx = y * N + x;
        if (!treeTileMask[idx] || tileElev[idx] > 0 || inProtect(x, y) || isWet(x, y)) continue;
        const region = growCohesiveClump(x, y, 42 + Math.floor(rnd() * 38), rnd() * Math.PI, 0.35 + rnd() * 0.5);
        if (region.size >= 14) {
          applyPlateauElevation(region, 3, Math.min(maxIntLevel, 4));
        }
      }
    }

    // DE RGE_Map::clean_elevation (0x14103CC60 -> 0x141046720 + 0x141046AE0)：
    // 1) 填平 1 格窄沟与凹坑；2) 削去 1 格宽刀刃尖脊；3) 强制 8 邻域落差 <= 1
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 2; y < N - 2; y++) {
        for (let x = 2; x < N - 2; x++) {
          if (inProtect(x, y) || isWet(x, y)) continue;
          const idx = y * N + x;
          const h = tileElev[idx];
          const hN = tileElev[(y - 1) * N + x], hS = tileElev[(y + 1) * N + x];
          const hW = tileElev[y * N + (x - 1)], hE = tileElev[y * N + (x + 1)];
          if ((hN > h && hS > h) || (hW > h && hE > h)) {
            tileElev[idx] = Math.min(maxIntLevel, h + 1);
          }
        }
      }
      for (let y = 2; y < N - 2; y++) {
        for (let x = 2; x < N - 2; x++) {
          const idx = y * N + x;
          const h = tileElev[idx];
          if (h <= 0) continue;
          const hN = tileElev[(y - 1) * N + x], hS = tileElev[(y + 1) * N + x];
          const hW = tileElev[y * N + (x - 1)], hE = tileElev[y * N + (x + 1)];
          if ((hN < h && hS < h) || (hW < h && hE < h)) {
            tileElev[idx] = h - 1;
          }
        }
      }
    }

    for (let pass = 0; pass < 4; pass++) {
      let changed = false;
      for (let y = 1; y < N - 1; y++) {
        for (let x = 1; x < N - 1; x++) {
          if (inProtect(x, y) || isWet(x, y)) {
            if (tileElev[y * N + x] !== 0) {
              tileElev[y * N + x] = 0;
              changed = true;
            }
            continue;
          }
          const cur = tileElev[y * N + x];
          if (cur <= 0) continue;
          for (const [dx, dy] of D8) {
            const nbrH = tileElev[(y + dy) * N + (x + dx)];
            if (cur - nbrH > 1) {
              tileElev[y * N + x] = nbrH + 1;
              changed = true;
              break;
            }
          }
        }
      }
      if (!changed) break;
    }

    // 将整数瓦片高程转换至 cornerElev 角点网格：平顶台地与平地角点锁定不模糊，仅对斜坡角点做 1 遍轻量圆角过渡
    const hillCorners = new Float32Array(V * V);
    const isFlatCorner = new Uint8Array(V * V);
    for (let gy = 0; gy <= N; gy++) {
      for (let gx = 0; gx <= N; gx++) {
        if (inProtect(gx, gy)) {
          isFlatCorner[gy * V + gx] = 1;
          continue;
        }
        if (
          (gx > 0 && gy > 0 && isWet(gx - 1, gy - 1)) ||
          (gx < N && gy > 0 && isWet(gx, gy - 1)) ||
          (gx > 0 && gy < N && isWet(gx - 1, gy)) ||
          (gx < N && gy < N && isWet(gx, gy))
        ) {
          isFlatCorner[gy * V + gx] = 1;
          continue;
        }

        let sum = 0, count = 0, minT = 99, maxT = -99;
        const sampleT = (tx: number, ty: number) => {
          const v = tileElev[ty * N + tx];
          sum += v;
          count++;
          if (v < minT) minT = v;
          if (v > maxT) maxT = v;
        };
        if (gx > 0 && gy > 0) sampleT(gx - 1, gy - 1);
        if (gx < N && gy > 0) sampleT(gx, gy - 1);
        if (gx > 0 && gy < N) sampleT(gx - 1, gy);
        if (gx < N && gy < N) sampleT(gx, gy);

        const h = count > 0 ? sum / count : 0;
        hillCorners[gy * V + gx] = h;
        // 若四角相邻瓦片全为同一高度（0 级平地或山顶平顶台地内部），锁定为平坦角点，严禁平滑抹圆
        if (minT === maxT) {
          isFlatCorner[gy * V + gx] = 1;
        }
      }
    }

    // 对高地丘陵做 3 遍各向同性高斯平滑（仅保护 0 级平地与水体，不再锁死台地折角），消除棱角使高地轮廓圆滑自然
    const prev = new Float32Array(V * V);
    for (let pass = 0; pass < 3; pass++) {
      prev.set(hillCorners);
      for (let gy = 1; gy < N; gy++) {
        for (let gx = 1; gx < N; gx++) {
          const idx = gy * V + gx;
          if (isFlatCorner[idx] && prev[idx] <= 0.001) continue;
          const c = prev[idx];
          const n = prev[idx - V], s = prev[idx + V], w = prev[idx - 1], e = prev[idx + 1];
          const nw = prev[idx - V - 1], ne = prev[idx - V + 1], sw = prev[idx + V - 1], se = prev[idx + V + 1];
          hillCorners[idx] = (c * 4 + (n + s + w + e) * 2 + (nw + ne + sw + se)) / 16;
        }
      }
    }

    for (let i = 0; i < V * V; i++) {
      if (hillCorners[i] > this.cornerElev[i]) {
        this.cornerElev[i] = hillCorners[i];
      }
    }
    if (this.data?.elev && this.data.elev.length === N * N) {
      for (let i = 0; i < N * N; i++) {
        this.data.elev[i] = tileElev[i];
      }
    }
  }

  /**
   * 🔴 [2026-10-18 主人令「城周围应该是平地才对。山可以放到城外围的丘陵上。和树一样，树也都是长在山上，丘陵上。」]
   * 中城/小城地形生成：
   * 1. 城池与护城河外缓冲带（rFlat 已包含护城河及河外 2.8 格平地）统一整平为 0 级开阔平地；
   * 2. 护城河缓冲带外侧紧接着生长 DE 平顶高地丘陵，使 100% 默认视野外缘与四角即可清晰见到立体高地。
   */
  public flattenMediumSmallCityTerrain(
    screenX: number,
    screenY: number,
    W: number,
    H: number,
    seedStr: string,
    flatCells: number,
    cityType: 'medium_city' | 'small_city'
  ): void {
    const c = this.screenToCell(screenX, screenY, W, H);
    if (!c) return;
    this.applySeedNoiseOffset(seedStr);

    let seed = 2166136261;
    for (let i = 0; i < seedStr.length; i++) seed = Math.imul(seed ^ seedStr.charCodeAt(i), 16777619);
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return (seed >>> 0) / 4294967296;
    };

    const prevElev = Float32Array.from(this.cornerElev);
    const cx = c.gx, cy = c.gy;
    const rFlat = flatCells;
    const isMedium = cityType === 'medium_city';

    // 1. 城池及护城河周围统一整平为 0 级平地，外围与战略真实地理高程统一融合
    this.cornerElev.fill(0);

    // 2. rFlat 已含护城河及河外 2.8 格平地缓冲；在 rFlat - 0.4 以外生成 DE 平顶丘陵（1–7 级）
    const rProt = Math.max(8.5, rFlat - 0.4);
    const maxH = isMedium ? 7.0 : 6.0;
    this.generateDeElevationGrid(cx, cy, rProt, maxH, rnd, cityType);
    this.mergeRealGeoOutsideSettlement(prevElev, (x, y) => Math.hypot(x - cx, y - cy) - rProt, 5.5);

    this.updateCornerLight();
    this.elevDirty = true;
  }

  /**
   * 🔴 [2026-10-12 主人令「PASS的布局：最中间是城堡，下一级城墙，外围城墙，城墙外围；4层随机平缓起伏 1~7 级小山包，随机多样化」]
   * 关隘（PASS）专属 4 层阶梯高台与外围多样化小山包生成：
   * 1. 第 1 层（核心顶台）：城堡（H_castle 4~7 级）；
   * 2. 第 2 层（内城平台）：内圈石墙与 8 座箭塔（H_inner = H_castle - 1~2 级）；
   * 3. 第 3 层（外城平台）：外圈石墙与四门（H_outer = H_inner - 1~2 级）；
   * 4. 第 4 层（城墙外围）：外围原野基底（0~1 级）＋ 4 组完全随机形态与高度（1~7 级）的平缓起伏小山丘。
   * 全程基于关隘 ID 和种子 PRNG 驱动，确保每座关隘形态、高程落差与山包分布千姿百态、绝不重样。
   */
  public flattenPassTerraces(
    screenX: number,
    screenY: number,
    W: number,
    H: number,
    seedStr: string,
    wallPts: ReadonlyArray<{ x: number; y: number }> = [],
    bldPts: ReadonlyArray<{ x: number; y: number }> = [],
    /** 🔴 [2026-10-20 主人令「东方险要改矩形」] 矩形双圈半边长（格）；传了就走下面的矩形感知台地分支，不传＝现有方形算法一个像素不动 */
    rect?: PassRingHalfExtents,
    /** 🔴 [2026-10-20 主人令] 地形：'mound'＝现状多层阶梯高台；'flat'＝抹平城坐平地；
     *  'plateau'＝整块矩形高台（整座外圈城正好坐在同一块平顶高台上，内外圈同高、城堡也在同一高地上）。 */
    terrain: 'mound' | 'flat' | 'plateau' = 'mound',
    /** 🔴 [2026-10-21 主人令「把道路添加一个南北走向的」]
     *  🔴 [2026-12-08 主人令「该改就改」] 关隘就卡在要道上：有战略陆路时山谷对准道路（passValleyAxisFromRoads），只有没有路的关隘才按 8 朝向随机 */
    roadDir: PassValleyDir = 'e',
  ): { castleLevel: number; innerLevel: number; outerLevel: number } {
    const c = this.screenToCell(screenX, screenY, W, H);
    if (!c) return { castleLevel: 5, innerLevel: 3, outerLevel: 2 };
    const prevElev = Float32Array.from(this.cornerElev);
    this.applySeedNoiseOffset(seedStr);

    const N = this.N;
    const V = N + 1;

    // 1. 种子 PRNG 伪随机数流
    let seed = 2166136261;
    for (let i = 0; i < seedStr.length; i++) seed = Math.imul(seed ^ seedStr.charCodeAt(i), 16777619);
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return (seed >>> 0) / 4294967296;
    };

    // 2. 居高临下且保留微幅随机性：严格保证 城堡(6.5~7) > 内城(4.5~5) > 外墙(3~3.5) > 外围丘陵(<=2.8)
    const castleLevel = 6.5 + (rnd() < 0.6 ? 0.5 : 0); // 6.5 或 7.0 级
    const innerLevel = 4.5 + (rnd() < 0.6 ? 0.5 : 0);  // 4.5 或 5.0 级
    const outerLevel = 3.0 + (rnd() < 0.5 ? 0.5 : 0);  // 3.0 或 3.5 级

    // 🔴 [2026-10-20 主人令「你先把高地抹平了 / 或者把高地也改为矩形」]
    //    「抹平」地形：城墙内外同一高度（0 级平地），城堡/箭塔/城墙/城门全部直接坐平地，没有任何高台与梯级；
    //    只在保护圈外重新长出 2~3 级丘陵（大山候选高地照旧，所以 MOUNTAIN_* 依旧摆在城外围）。
    //    与 rect 分支互斥：flat 优先（矩形+抹平＝「平地险要」，矩形+高台＝「矩形高台」）。
    if (terrain === 'flat') {
      const cgx = c.gx, cgy = c.gy;
      let protectR = rect ? Math.max(rect.outerHalfI, rect.outerHalfJ) + 2.0 : 0;
      if (!rect) {
        let maxD = 0;
        for (const p of wallPts) {
          const q = this.screenToCell(p.x, p.y, W, H);
          if (q) maxD = Math.max(maxD, Math.abs(q.gx - cgx) + Math.abs(q.gy - cgy));
        }
        protectR = (maxD > 0 ? maxD : 13.5) + 2.0;
      }
      this.cornerElev.fill(0);
      this.generateDeElevationGrid(cgx, cgy, protectR, 5.0, rnd, 'pass');
      this.mergeRealGeoOutsideSettlement(prevElev, (x, y) => Math.hypot(x - cgx, y - cgy) - protectR, 5.5);
      this.updateCornerLight();
      this.elevDirty = true;
      return { castleLevel: 0, innerLevel: 0, outerLevel: 0 };
    }

    // 墙件实际中心与外廓
    let wallCenterI = 0.5, wallCenterJ = 0.5;
    let minWallI = Infinity, maxWallI = -Infinity;
    let minWallJ = Infinity, maxWallJ = -Infinity;
    for (const p of wallPts) {
      const q = this.screenToCell(p.x, p.y, W, H);
      if (!q) continue;
      const ddx = q.gx - c.gx, ddy = q.gy - c.gy;
      const I = ddx + ddy, J = ddy - ddx;
      minWallI = Math.min(minWallI, I); maxWallI = Math.max(maxWallI, I);
      minWallJ = Math.min(minWallJ, J); maxWallJ = Math.max(maxWallJ, J);
    }
    let outerHalfI = rect ? rect.outerHalfI : 10.5;
    let outerHalfJ = rect ? rect.outerHalfJ : 10.5;
    let innerHalfI = rect ? rect.innerHalfI : 8.5;
    let innerHalfJ = rect ? rect.innerHalfJ : 8.5;
    if (minWallI < maxWallI && minWallJ < maxWallJ) {
      wallCenterI = (minWallI + maxWallI) / 2;
      wallCenterJ = (minWallJ + maxWallJ) / 2;
      // 🔴 严格按实测墙件尺寸定长/短轴半长（防止 I/J 方向反转导致高台与城池成十字交叉错位）
      outerHalfI = (maxWallI - minWallI) / 2;
      outerHalfJ = (maxWallJ - minWallJ) / 2;
      innerHalfI = Math.max(2.0, outerHalfI - 2.0);
      innerHalfJ = Math.max(2.0, outerHalfJ - 2.0);
    }

    // 🔴 [2026-10-20] 整块矩形高台：整座外圈城（内外圈墙）同在高台顶（5 级）
    if (terrain === 'plateau') {
      const PLATEAU_MARGIN = 1.0;          // 台边比外圈墙线外扩 1 格护脚，城墙与城门稳立高台，不塌角
      const hI = outerHalfI + PLATEAU_MARGIN;
      const hJ = outerHalfJ + PLATEAU_MARGIN;
      const PAD = 0.6, slopeW = 3.5;
      const plateauLevel = 5.0;
      const R3 = Math.max(hI, hJ) + PAD;
      const maxCheck = R3 + slopeW + 2;
      const phase1 = rnd() * 6.28, phase2 = rnd() * 6.28;
      const deformAmp = 0.05 + rnd() * 0.04;
      this.cornerElev.fill(0);
      for (let y = 0; y <= N; y++) {
        for (let x = 0; x <= N; x++) {
          const ddx = x - c.gx, ddy = y - c.gy;
          const di = (ddx + ddy) - wallCenterI;
          const dj = (ddy - ddx) - wallCenterJ;
          const d = Math.max(Math.abs(di) - hI, Math.abs(dj) - hJ);
          if (d > maxCheck) continue;
          const theta = Math.atan2(dj, di);
          const rJitter = 1.0 + deformAmp * Math.sin(2 * theta + phase1) + (deformAmp * 0.65) * Math.cos(3 * theta + phase2);
          let targetH: number;
          if (d <= PAD) targetH = plateauLevel;
          else {
            const s = Math.min(1, (d - PAD) / (slopeW * rJitter));
            const t = s * s * (3 - 2 * s);
            targetH = plateauLevel * (1 - t);
          }
          const idx = y * V + x;
          if (targetH > this.cornerElev[idx]) this.cornerElev[idx] = targetH;
        }
      }
      this.generatePassGorgeTerrain(c.gx, c.gy, wallCenterI, wallCenterJ, outerHalfI, outerHalfJ, rnd, roadDir);
      const pTheta = passValleyDirAngle(roadDir);
      const pCos = Math.cos(pTheta), pSin = Math.sin(pTheta);
      const pHalfCorr = Math.max(6.5, (outerHalfI + outerHalfJ) * 0.35);
      const pCgx = c.gx + (wallCenterI - wallCenterJ) * 0.5;
      const pCgy = c.gy + (wallCenterI + wallCenterJ) * 0.5;
      this.mergeRealGeoOutsideSettlement(
        prevElev,
        (x, y) => {
          const ddx = x - c.gx, ddy = y - c.gy;
          const di = (ddx + ddy) - wallCenterI;
          const dj = (ddy - ddx) - wallCenterJ;
          return Math.max(Math.abs(di) - (hI + PAD + slopeW * 0.5), Math.abs(dj) - (hJ + PAD + slopeW * 0.5));
        },
        5.5,
        (x, y) => Math.abs(-(x - pCgx) * pSin + (y - pCgy) * pCos) < pHalfCorr ? 2.5 : null
      );
      this.updateCornerLight();
      this.elevDirty = true;
      return { castleLevel: plateauLevel, innerLevel: plateauLevel, outerLevel: plateauLevel };
    }

    // 🔴 [2026-10-20 主人令「高地也是矩形，这外围城墙都到下边了」]
    //    矩形多层高台形制：
    //    1. 高地也是矩形（与内城差不多大）：整座内城（城堡、广场、8 座箭塔、内圈石墙）
    //       整座居于一整块平整的 5 级矩形平顶高地上，不再在城堡脚下画小方台，高台平顶与内城廓形制完全同构；
    //    2. 外围城墙在下边：内墙与外墙之间（4 格夹道空当）是顺滑缓坡，平滑跌落至外城地基（2 级）；
    //       外围城墙及 8 门稳立在山脚下平地上（「这外围城墙都到下边了」）；
    //    3. 外城门外侧按有机缓坡跌落至 0 级谷底，远郊崇山环抱，完美再现居庸关「重关锁隘、内城高耸、外墙据谷」的险要形制。
    if (rect) {
      const PAD = 0.55;
      const castleTop = 2.4;   // 第 1 层：中心城堡平顶高台半宽（6.5~7 级）
      const castleFoot = 3.5;  // 第 1 层降到第 2 层内城平台的坡脚
      const innerSlopeW = 0.90; // 第 2 层内城降到第 3 层外城的阶梯坡宽（内外墙间距 2 格：PAD 0.55 + 坡宽 0.90 = 1.45，到达外墙前降平）
      const outerSlopeW = 3.2; // 第 3 层外圈城墙脚外向 0 级谷底的缓坡
      const R3 = Math.max(outerHalfI, outerHalfJ) + PAD;
      const maxCheck = R3 + outerSlopeW + 2;
      const phase1 = rnd() * 6.28, phase2 = rnd() * 6.28;
      const deformAmp = 0.05 + rnd() * 0.04;

      this.cornerElev.fill(0);
      for (let y = 0; y <= N; y++) {
        for (let x = 0; x <= N; x++) {
          const ddx = x - c.gx, ddy = y - c.gy;
          const di = (ddx + ddy) - wallCenterI;
          const dj = (ddy - ddx) - wallCenterJ;
          const dOut = Math.max(Math.abs(di) - outerHalfI, Math.abs(dj) - outerHalfJ);
          if (dOut > maxCheck) continue;

          const dCastle = Math.max(Math.abs(di), Math.abs(dj));
          const dIn = Math.max(Math.abs(di) - innerHalfI, Math.abs(dj) - innerHalfJ);
          const theta = Math.atan2(dj, di);
          const rJitter = 1.0 + deformAmp * Math.sin(2 * theta + phase1) + (deformAmp * 0.65) * Math.cos(3 * theta + phase2);

          let targetH = 0;
          if (dCastle <= castleTop) {
            // 1) 第 1 层：中心城堡顶台（6.5~7 级）
            targetH = castleLevel;
          } else if (dCastle <= castleFoot) {
            // 1->2) 中心城堡顶台滑落至第 2 层内城矩形平台
            const s = (dCastle - castleTop) / (castleFoot - castleTop);
            const t = s * s * (3 - 2 * s);
            targetH = castleLevel + (innerLevel - castleLevel) * t;
          } else if (dIn <= PAD) {
            // 2) 第 2 层：内城矩形高台（4.5~5 级），8 座箭塔、兵营、马厩与内圈墙稳立此层
            targetH = innerLevel;
          } else if (dIn <= PAD + innerSlopeW) {
            // 2->3) 内墙外侧向第 3 层外城平台平滑滑落
            const s = (dIn - PAD) / innerSlopeW;
            const t = s * s * (3 - 2 * s);
            targetH = innerLevel + (outerLevel - innerLevel) * t;
          } else if (dOut <= PAD) {
            // 3) 第 3 层：外城瓮城高台（3.0~3.5 级），外围城墙与 8 座城门稳立此层
            targetH = outerLevel;
          } else {
            // 4) 外圈城门外侧：顺缓坡跌落回 0 级谷底（攻方仰攻）
            const s = Math.min(1, (dOut - PAD) / (outerSlopeW * rJitter));
            const t = s * s * (3 - 2 * s);
            targetH = outerLevel * (1 - t);
          }
          const idx = y * V + x;
          if (targetH > this.cornerElev[idx]) this.cornerElev[idx] = targetH;
        }
      }
      this.generatePassGorgeTerrain(c.gx, c.gy, wallCenterI, wallCenterJ, outerHalfI, outerHalfJ, rnd, roadDir);
      const rTheta = passValleyDirAngle(roadDir);
      const rCos = Math.cos(rTheta), rSin = Math.sin(rTheta);
      const rHalfCorr = Math.max(6.5, (outerHalfI + outerHalfJ) * 0.35);
      const rCgx = c.gx + (wallCenterI - wallCenterJ) * 0.5;
      const rCgy = c.gy + (wallCenterI + wallCenterJ) * 0.5;
      this.mergeRealGeoOutsideSettlement(
        prevElev,
        (x, y) => {
          const ddx = x - c.gx, ddy = y - c.gy;
          const di = (ddx + ddy) - wallCenterI;
          const dj = (ddy - ddx) - wallCenterJ;
          return Math.max(Math.abs(di) - (outerHalfI + PAD + outerSlopeW * 0.5), Math.abs(dj) - (outerHalfJ + PAD + outerSlopeW * 0.5));
        },
        5.5,
        (x, y) => Math.abs(-(x - rCgx) * rSin + (y - rCgy) * rCos) < rHalfCorr ? 2.5 : null
      );
      this.updateCornerLight();
      this.elevDirty = true;
      return { castleLevel, innerLevel, outerLevel };
    }
    // 3. 台地边缘按实际墙件 / 建筑位置定（曼哈顿距离 |dx|+|dy|：两圈城墙在地面格里都是菱形）
    // 🔴 [2026-10-15 主人令「险要的内墙、箭塔不平你来修」] 原写死 R1=4.0（+1.8 坡）/ R2=8.6 / R3=14.2，实测独松关：
    //    箭塔在 5~6 格、坡到 5.8 才完 ⇒ 箭塔 5.01~6.15 级；内墙在 8~9 格、R2=8.6 切在墙上 ⇒ 内墙 3.81~5.00 级。
    //    改为：墙件按最大间隔分内/外两圈，箭塔取城堡以外的建筑；每道坡都放进两圈之间的空当，离墙件留 PAD 给地面双线性插值。
    const cx = c.gx, cy = c.gy;
    const manOf = (p: { x: number; y: number }): number => {
      const q = this.screenToCell(p.x, p.y, W, H);
      return q ? Math.abs(q.gx - cx) + Math.abs(q.gy - cy) : -1;
    };
    const PAD = 0.55;
    let castleTop = 2.6, castleFoot = 3.9;     // 城堡平顶 / 降到内城的坡脚（保证第 1 层顶台清晰露出，不缩进城堡底座内）
    let innerEdge = 9.0, innerFoot = 9.9;      // 内城平台外缘 / 降到外城的坡脚（紧挨内套，间距 2 格）
    let outerEdge = 11.4;                      // 外城平台外缘（往外是攻方仰攻坡）
    const wm = wallPts.map(manOf).filter(v => v >= 0).sort((a, b) => a - b);
    if (wm.length >= 8) {
      let gi = 0, gap = 0;
      for (let i = 1; i < wm.length; i++) if (wm[i] - wm[i - 1] > gap) { gap = wm[i] - wm[i - 1]; gi = i; }
      if (gap >= 1.1) {
        const innerMax = wm[gi - 1], outerMin = wm[gi], outerMax = wm[wm.length - 1];
        innerEdge = innerMax + PAD;
        innerFoot = Math.max(innerEdge + 0.55, outerMin - PAD);
        outerEdge = outerMax + 0.85;
      } else {
        outerEdge = wm[wm.length - 1] + 0.85;  // 只有一圈墙：整圈放外城平台
        innerEdge = Math.min(innerEdge, outerEdge - 2.2);
        innerFoot = Math.min(innerFoot, outerEdge - 1.1);
      }
    }
    const bm = bldPts.map(manOf).filter(v => v >= 4.8).sort((a, b) => a - b);   // 仅取外侧箭塔（>= 4.8），保住第 1 层中心城堡高台宽度
    if (bm.length) {
      castleFoot = Math.max(3.6, bm[0] - PAD - 0.2);
      castleTop = Math.max(2.4, Math.min(castleTop, castleFoot - 1.1));
    }
    const R3 = outerEdge;

    const phase1 = rnd() * 6.28;
    const phase2 = rnd() * 6.28;
    const deformAmp = 0.06 + rnd() * 0.05; // 外坡坡脚的起伏幅度（只作用在外城平台以外）

    const maxCheckDist = R3 * 1.25 + 4.5; // 防止 rJitter 放大后坡脚被提前 continue 截断

    // 🔴 [彻底根除固定底图残留] 全图基底高程重置为 0 级，确保关隘台地与外围峡谷崇山由算法纯粹驱动
    this.cornerElev.fill(0);

    for (let y = 0; y <= N; y++) {
      for (let x = 0; x <= N; x++) {
        const dx = x - cx, dy = y - cy;
        const dIso = Math.abs(dx) + Math.abs(dy); // 等轴菱形曼哈顿距离
        if (dIso > maxCheckDist) continue; // 超出外圈台地缓坡范围由外围地形接管

        const theta = Math.atan2(dy, dx);
        const rJitter = 1.0 + deformAmp * Math.sin(2 * theta + phase1) + (deformAmp * 0.65) * Math.cos(3 * theta + phase2);

        let targetH = 0;
        if (dIso <= castleTop) {
          // 1) 顶峰城堡平顶台地 (6.5~7级)
          targetH = castleLevel;
        } else if (dIso <= innerEdge) {
          // 2) castleTop→castleFoot 从城堡降到内城；之后到 innerEdge 全平（箭塔、内墙都在这一层）
          const s = Math.min(1, Math.max(0, (dIso - castleTop) / (castleFoot - castleTop)));
          const t = s * s * (3 - 2 * s);
          targetH = castleLevel + (innerLevel - castleLevel) * t;
        } else if (dIso <= R3) {
          // 3) innerEdge→innerFoot 从内城降到外城；之后到 R3 全平（外墙与四门）
          const s = Math.min(1, Math.max(0, (dIso - innerEdge) / (innerFoot - innerEdge)));
          const t = s * s * (3 - 2 * s);
          targetH = innerLevel + (outerLevel - innerLevel) * t;
        } else {
          // 4) 外城墙脚下在有机缓坡内顺畅滑落回 0 级谷底（攻方仰攻大斜坡，坡脚带有自然扰动）
          const slopeW = 3.5 * rJitter;
          const s = Math.min(1, Math.max(0, (dIso - R3) / slopeW));
          const t = s * s * (3 - 2 * s);
          targetH = outerLevel * (1.0 - t);
        }

        const i = y * V + x;
        if (targetH > this.cornerElev[i]) {
          this.cornerElev[i] = targetH;
        }
      }
    }

    // 4. 外围城墙外围：先构筑两翼峡谷轮廓，再与战略真实地理高程统一融合
    this.generatePassGorgeTerrain(cx, cy, 0.5, 0.5, R3, R3, rnd, roadDir);
    const sTheta = passValleyDirAngle(roadDir);
    const sCos = Math.cos(sTheta), sSin = Math.sin(sTheta);
    const sHalfCorr = Math.max(6.5, R3 * 0.55);
    this.mergeRealGeoOutsideSettlement(
      prevElev,
      (x, y) => (Math.abs(x - cx) + Math.abs(y - cy)) - (R3 + 2.2),
      5.5,
      (x, y) => Math.abs(-(x - cx) * sSin + (y - cy) * sCos) < sHalfCorr ? 2.5 : null
    );

    // 6. 重新计算等轴浮雕坡面光照并标记脏标记
    this.updateCornerLight();
    this.elevDirty = true;

    return { castleLevel, innerLevel, outerLevel };
  }

  /**
   * 🔴 [2026-10-12 主人令「这种感觉在山坳坳中不对吧，应该在山上」]
   * 城寨（Stockade）真实山巅山寨生成：
   * 1. 彻底根除凹陷山坳/盆地：城寨自身就是整座大山的主峰制高点（Mountain Summit）；
   * 2. 寨内自顶向外层层高耸：中心大屋/首领营（5~6 级主峰顶台）-> 聚落平台（4~5 级）-> 木栅围栏（3~4 级山巅台地）；
   * 3. 整座大山从木栅栏边缘向四周 360 度以宽幅有机山岗缓坡向山脚平原顺畅倾斜滑落（跌落至 0 级）；
   * 4. 外围原野仅散落 1~2 级低矮草坡小丘，绝不允许超越主峰，呈现出真正的「居高临下、雄峙山巅」古代山寨质感。
   */
  public flattenStockadeTerraces(
    screenX: number,
    screenY: number,
    W: number,
    H: number,
    seedStr: string,
    fencePts: ReadonlyArray<{ x: number; y: number }> = []
  ): { centerLevel: number; villageLevel: number; fenceLevel: number } {
    const c = this.screenToCell(screenX, screenY, W, H);
    if (!c) return { centerLevel: 5, villageLevel: 4, fenceLevel: 3 };
    const prevElev = Float32Array.from(this.cornerElev);
    this.applySeedNoiseOffset(seedStr);
    // 🔴 [2026-10-15 主人报「这个地形也是中间椭圆菱形」] 实测布尔根：木栅 56 件在 |dx|+|dy|=8~9 的菱形上，
    //    台地却是写死半径（R3≈9）且山脊/多瓣两型纵向压扁 ⇒ 同一圈木栅脚下 0~5.19 级。
    //    改为按木栅实际位置定台地：每个方位取木栅半径 rf(θ)，木栅平台铺到 rf+1 格；寨内两层高台整体缩进木栅以内。
    const BINS = 32;
    const fenceR = new Float32Array(BINS);      // 每方位最远的木栅件（外坡从这里起）
    const fenceRIn = new Float32Array(BINS);    // 每方位最近的木栅件（寨内台地按这里收）
    for (const p of fencePts) {
      const q = this.screenToCell(p.x, p.y, W, H);
      if (!q) continue;
      const d = Math.hypot(q.gx - c.gx, q.gy - c.gy);
      const k = ((Math.round(Math.atan2(q.gy - c.gy, q.gx - c.gx) / (2 * Math.PI) * BINS) % BINS) + BINS) % BINS;
      fenceR[k] = Math.max(fenceR[k], d);
      fenceRIn[k] = fenceRIn[k] > 0 ? Math.min(fenceRIn[k], d) : d;
    }
    const hasFence = fenceR.some(v => v > 0);
    if (hasFence) for (const arr of [fenceR, fenceRIn]) {   // 空方位取两侧最近有值方位的线性插值
      const src = Float32Array.from(arr);
      for (let k = 0; k < BINS; k++) {
        if (src[k] > 0) continue;
        let l = 1, r = 1;
        while (src[(k - l + BINS) % BINS] <= 0) l++;
        while (src[(k + r) % BINS] <= 0) r++;
        arr[k] = (src[(k - l + BINS) % BINS] * r + src[(k + r) % BINS] * l) / (l + r);
      }
    }
    const binAt = (arr: Float32Array, theta: number): number => {
      const f = ((theta / (2 * Math.PI)) * BINS % BINS + BINS) % BINS;
      const k0 = Math.floor(f) % BINS, k1 = (k0 + 1) % BINS, t = f - Math.floor(f);
      return arr[k0] * (1 - t) + arr[k1] * t;
    };
    const fenceAt = (theta: number): number => binAt(fenceR, theta);
    const fenceInAt = (theta: number): number => binAt(fenceRIn, theta);
    let fenceMin = Infinity, fenceMax = 0;
    for (let k = 0; k < BINS; k++) { fenceMin = Math.min(fenceMin, fenceR[k]); fenceMax = Math.max(fenceMax, fenceR[k]); }
    const FENCE_PAD = 0.95;   // 木栅件本身的厚度 + 余量（格）
    const FENCE_SLOPE = 4.6;  // 木栅外自然宽幅山岗缓坡（格），消除刀切方形底座感

    const N = this.N;
    const V = N + 1;

    // 1. PRNG 伪随机数流
    let seed = 2166136261;
    for (let i = 0; i < seedStr.length; i++) seed = Math.imul(seed ^ seedStr.charCodeAt(i), 16777619);
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return (seed >>> 0) / 4294967296;
    };

    // 2. 居高临下：城寨主峰绝对制高点（7级主峰傲视全图，3层立体高台：7级 -> 5级 -> 3级）
    const centerLevel = 7;
    const villageLevel = 5;
    const fenceLevel = 3;

    // 🔴 [2026-10-12 主人令「可以设计圆形的高地呀，所有的据点都是一样的不合适吧」]
    // 随机抽选 4 大高台形态原型（Terrace Shape Archetypes），保证据点千姿百态、绝不千篇一律：
    // 1. circle: 浑圆大气的正圆形穹顶圆岗高地（主人指定）
    // 2. diamond: 贴合木栅走向的规整等轴菱台
    // 3. ridge: 顺应地势绵延伸展的山脊长台
    // 4. organic: 鬼斧神工的多瓣天然岩石峰台
    const shapeRoll = rnd();
    let shapeMode: 'circle' | 'diamond' | 'ridge' | 'organic' = 'circle';
    let ridgeAngle = 0;
    let R1 = 3.6, R2 = 7.0, R3 = 9.8, stepW = 1.4;

    if (shapeRoll < 0.35) {
      shapeMode = 'circle'; // 🔴 圆形高地：浑圆壮美的正圆形山岗平台
      R1 = 3.8; R2 = 7.2; R3 = 10.0; stepW = 1.5;
    } else if (shapeRoll < 0.65) {
      shapeMode = 'diamond'; // 等轴菱台：与四方木栅寨门和谐呼应
      R1 = 2.8; R2 = 6.2; R3 = 8.8; stepW = 1.3;
    } else if (shapeRoll < 0.85) {
      shapeMode = 'ridge'; // 山脊长台：沿山梁主轴舒展
      ridgeAngle = rnd() * Math.PI;
      R1 = 3.2; R2 = 6.6; R3 = 9.4; stepW = 1.4;
    } else {
      shapeMode = 'organic'; // 有机多瓣山台
      R1 = 3.0; R2 = 6.5; R3 = 9.2; stepW = 1.4;
    }

    const cosR = Math.cos(ridgeAngle), sinR = Math.sin(ridgeAngle);
    const phase1 = rnd() * 6.28;
    const phase2 = rnd() * 6.28;
    const deformAmp = shapeMode === 'circle' ? 0.04 + rnd() * 0.03 : (0.09 + rnd() * 0.06);

    const cx = c.gx, cy = c.gy;

    // 🔴 [彻底根除固定底图残留] 全图基底高程重置为 0 级，确保山寨高台与外围丘陵由算法纯粹驱动
    this.cornerElev.fill(0);

    for (let y = 0; y <= N; y++) {
      for (let x = 0; x <= N; x++) {
        const dx = x - cx, dy = y - cy;
        if (hasFence) {
          // 三层台地保证所有房屋与木栅稳立平地，同时木栅外坡向圆润山岗自然舒展（消除方盒子底座感）：
          //   q ≤ 0.18 中心 7 级 → 0.34 降到 5 级 → 聚落平台到 0.74 → 0.87 降到木栅 3 级 → 木栅外 FENCE_PAD 格起自然宽缓山坡
          const d = Math.hypot(dx, dy), th = Math.atan2(dy, dx);
          const rf0 = fenceAt(th), q = d / fenceInAt(th);
          const step = (a: number, b: number, h0: number, h1: number): number => { const s = (q - a) / (b - a); return h0 + (h1 - h0) * s * s * (3 - 2 * s); };
          let slopeMul = 1.0 + 0.28 * Math.sin(2 * th + phase1) + 0.22 * Math.cos(3 * th + phase2);
          if (shapeMode === 'ridge') {
            const align = Math.cos(th - ridgeAngle);
            slopeMul *= 0.85 + 0.95 * align * align;
          } else if (shapeMode === 'organic') {
            slopeMul *= 1.0 + 0.32 * Math.sin(3 * th + phase1) + 0.20 * Math.cos(2 * th + phase2);
          }
          // 补偿木栅四边凹陷处的外坡宽度，使山脚外轮廓趋向浑圆有机的自然山体，而非生硬方形边框
          const roundComp = Math.max(0, fenceMax - rf0) * 0.75;
          const outerSlopeW = Math.max(3.0, FENCE_SLOPE * slopeMul + roundComp);
          let h: number;
          if (d > rf0 + FENCE_PAD) {
            const s = Math.min(1, (d - rf0 - FENCE_PAD) / outerSlopeW);
            h = fenceLevel * (1 - s * s * (3 - 2 * s));
          } else if (q >= 0.87) h = fenceLevel;
          else if (q > 0.74) h = step(0.74, 0.87, villageLevel, fenceLevel);
          else if (q >= 0.34) h = villageLevel;
          else if (q > 0.18) h = step(0.18, 0.34, centerLevel, villageLevel);
          else h = centerLevel;
          this.cornerElev[y * V + x] = h;
          continue;
        }
        let dShape = 0;

        if (shapeMode === 'circle') {
          // 正圆形高台：平滑等径欧式圆
          dShape = Math.hypot(dx, dy);
        } else if (shapeMode === 'diamond') {
          // 微圆角等轴菱形台地
          dShape = Math.hypot(dx, dy) * 0.30 + (Math.abs(dx) + Math.abs(dy)) * 0.70;
        } else if (shapeMode === 'ridge') {
          // 沿山脊主轴旋转的长圆形
          const rx = dx * cosR + dy * sinR;
          const ry = -dx * sinR + dy * cosR;
          dShape = Math.hypot(rx * 0.75, ry * 1.40);
        } else {
          // 有机多瓣形态
          const dist = Math.hypot(dx, dy * 1.25);
          const theta = Math.atan2(dy, dx);
          dShape = dist / (1.0 + 0.15 * Math.sin(3 * theta + phase1) + 0.08 * Math.cos(4 * theta + phase2));
        }

        if (dShape > R3 + 4.5) continue;

        const theta = Math.atan2(dy, dx);
        const rJitter = 1.0 + deformAmp * Math.sin(2 * theta + phase1) + (deformAmp * 0.5) * Math.cos(3 * theta + phase2);

        const r1 = R1 * rJitter;
        const r2 = R2 * rJitter;
        const r3 = R3 * rJitter;

        let targetH = 0;
        if (dShape <= r1) {
          // 顶峰平台：核心首领大屋稳坐 7 级平顶
          targetH = centerLevel;
        } else if (dShape <= r1 + stepW) {
          // 第 1 阶梯坡面：7 级陡峭滑落到 5 级
          const s = (dShape - r1) / stepW;
          const t = s * s * (3 - 2 * s);
          targetH = centerLevel + (villageLevel - centerLevel) * t;
        } else if (dShape <= r2) {
          // 聚落平台：棚屋稳坐 5 级平顶
          targetH = villageLevel;
        } else if (dShape <= r2 + stepW) {
          // 第 2 阶梯坡面：5 级陡峭滑落到 3 级
          const s = (dShape - r2) / stepW;
          const t = s * s * (3 - 2 * s);
          targetH = villageLevel + (fenceLevel - villageLevel) * t;
        } else if (dShape <= r3) {
          // 木栅围栏台地：木栅坐落在 3 级平顶
          targetH = fenceLevel;
        } else {
          // 木栅外沿险峻山坡：3 级在 2.5 格内顺畅跌落山脚 0 级平原！
          const s = Math.min(1, Math.max(0, (dShape - r3) / 2.5));
          const t = s * s * (3 - 2 * s);
          targetH = fenceLevel * (1.0 - t);
        }

        const i = y * V + x;
        this.cornerElev[i] = targetH;
      }
    }

    // 4. 外围原野：DE 真实团块元胞生长并与战略真实地理高程统一融合
    const stockadeProtR = hasFence ? fenceMax + FENCE_PAD + FENCE_SLOPE + 0.5 : R3 + 3.0;
    this.generateDeElevationGrid(cx, cy, stockadeProtR, 5.0, rnd, 'stockade');
    this.mergeRealGeoOutsideSettlement(prevElev, (x, y) => Math.hypot(x - cx, y - cy) - stockadeProtR, 5.5);

    // 5. 重新计算等轴浮雕坡面光照并标记脏标记
    this.updateCornerLight();
    this.elevDirty = true;

    return { centerLevel, villageLevel, fenceLevel };
  }

  /**
   * 🔴 [2026-10-26 主人令「战术模式中，野战战场上高地、山坡多一些、陡一些、提升高地高度」]
   * 野战战场（无城池）专属多层阶梯高地与陡坡生成器：
   * 1. 仅保护双方营帐地基（foundations）与河湖水体为 0 级平地，中央交战区、南北两翼与外围林地全面开放高地生成；
   * 2. 交战核心区与近侧两翼（距中心 3.5~16.5 格，100% 默认视野内）布置 8 处战术高地与山梁（基座 3~4 级，大台地叠置 4~6 级峰顶，「高地上叠高地」）；
   * 3. 外围战场与森林团块（10~12 处）生成 3~6 级连绵平顶山梁，树林与岩石稳立高地之上；
   * 4. 采用 1 格 1 级紧凑阶梯陡坡 + 平顶台地棱线角点锁定（isFlatCorner），斜坡折角仅做极轻量柔化（0.78/0.22），确保山坡陡峭、立体折面鲜明。
   */
  public generateFieldBattleTerrain(
    W: number,
    H: number,
    seedStr: string,
    foundations: ReadonlyArray<{ x: number; y: number; r: number }>,
    isHighland = false
  ): void {
    this.applySeedNoiseOffset(seedStr);

    let seed = 2166136261 >>> 0;
    for (let i = 0; i < seedStr.length; i++) {
      seed = Math.imul(seed ^ seedStr.charCodeAt(i), 16777619) >>> 0;
    }
    const rnd = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return (seed >>> 0) / 4294967296;
    };

    const N = this.N;
    const V = N + 1;
    const cx = N * 0.5, cy = N * 0.5;
    const tileElev = new Int8Array(N * N);

    // 转换双方营帐/出兵点地基到网格坐标，仅保护营帐落脚点平地
    const cellFoundations: Array<{ gx: number; gy: number; r: number }> = [];
    for (const fd of foundations) {
      const c = this.screenToCell(fd.x, fd.y, W, H);
      if (c) cellFoundations.push({ gx: c.gx, gy: c.gy, r: Math.max(2.6, fd.r + 0.6) });
    }
    const inProtect = memoGrid(N, (gx: number, gy: number): boolean => {
      for (const f of cellFoundations) {
        if (Math.hypot(gx - f.gx, gy - f.gy) < f.r) return true;
      }
      return false;
    });
    const isWet = (gx: number, gy: number): boolean =>
      gx >= 0 && gx < N && gy >= 0 && gy < N && (this.smoothWater[gy * N + gx] ?? 0) >= 0.16;

    const D4: ReadonlyArray<[number, number]> = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    const D8: ReadonlyArray<[number, number]> = [
      [-1, 0], [1, 0], [0, -1], [0, 1],
      [-1, -1], [1, -1], [-1, 1], [1, 1],
    ];

    const growCohesiveClump = (
      seedX: number,
      seedY: number,
      targetTiles: number,
      axisAngle: number,
      aniso: number
    ): Set<number> => {
      const clump: Set<number> = new GridSet(N * N);
      if (seedX < 3 || seedX >= N - 3 || seedY < 3 || seedY >= N - 3) return clump;
      if (inProtect(seedX, seedY) || isWet(seedX, seedY)) return clump;

      const visited = new Uint8Array(N * N);
      const startIdx = seedY * N + seedX;
      clump.add(startIdx);
      visited[startIdx] = 1;

      const cosA = Math.cos(axisAngle), sinA = Math.sin(axisAngle);
      const count5x5 = (x: number, y: number): number => {
        let cnt = 0;
        for (let dy = -2; dy <= 2; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= N) continue;
          const row = ny * N;
          for (let dx = -2; dx <= 2; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= N) continue;
            if (clump.has(row + nx)) cnt++;
          }
        }
        return cnt;
      };

      const frontier: Array<{ x: number; y: number; cost: number }> = [];
      const pushNbrs = (cx0: number, cy0: number) => {
        for (const [dx, dy] of D4) {
          const nx = cx0 + dx, ny = cy0 + dy;
          if (nx < 3 || nx >= N - 3 || ny < 3 || ny >= N - 3) continue;
          if (inProtect(nx, ny) || isWet(nx, ny)) continue;
          const nIdx = ny * N + nx;
          if (visited[nIdx]) continue;
          visited[nIdx] = 1;
          const bVar4 = count5x5(nx, ny);
          const rx = nx - seedX, ry = ny - seedY;
          const crossAxis = Math.abs(-rx * sinA + ry * cosA);
          const cost = (250 - 15 * bVar4) + Math.floor(rnd() * 90) + Math.floor(crossAxis * aniso * 8);
          frontier.push({ x: nx, y: ny, cost });
        }
      };

      pushNbrs(seedX, seedY);
      while (frontier.length > 0 && clump.size < targetTiles) {
        let bestIdx = 0;
        let bestCost = frontier[0].cost;
        for (let i = 1; i < frontier.length; i++) {
          if (frontier[i].cost < bestCost) {
            bestCost = frontier[i].cost;
            bestIdx = i;
          }
        }
        const pick = frontier[bestIdx];
        frontier[bestIdx] = frontier[frontier.length - 1];
        frontier.pop();
        if (count5x5(pick.x, pick.y) > 0) {
          clump.add(pick.y * N + pick.x);
          pushNbrs(pick.x, pick.y);
        }
      }

      const toAdd: number[] = [];
      for (let y = 3; y < N - 3; y++) {
        for (let x = 3; x < N - 3; x++) {
          const idx = y * N + x;
          if (clump.has(idx) || inProtect(x, y) || isWet(x, y)) continue;
          if (count5x5(x, y) >= 13) toAdd.push(idx);
        }
      }
      for (const idx of toAdd) clump.add(idx);
      return clump;
    };

    // 将团块转为陡坡平顶高台，并在大团块核心自动叠置二级主峰（高地上叠高地）
    const applySteepMultiTierPlateau = (region: Set<number>, basePeakH: number, summitH: number) => {
      const dist = new Map<number, number>();
      let q: number[] = [];
      for (const idx of region) {
        const x = idx % N, y = (idx - x) / N;
        let isEdge = false;
        for (const [dx, dy] of D8) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || nx >= N || ny < 0 || ny >= N || !region.has(ny * N + nx)) {
            isEdge = true;
            break;
          }
        }
        if (isEdge) {
          dist.set(idx, 1);
          q.push(idx);
        }
      }
      let maxD = 1;
      while (q.length > 0) {
        const nextQ: number[] = [];
        for (const idx of q) {
          const curD = dist.get(idx)!;
          if (curD > maxD) maxD = curD;
          if (curD > maxD) maxD = curD;
          const x = idx % N, y = (idx - x) / N;
          for (const [dx, dy] of D4) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || nx >= N || ny < 0 || ny >= N) continue;
            const nbr = ny * N + nx;
            if (region.has(nbr) && !dist.has(nbr)) {
              dist.set(nbr, curD + 1);
              nextQ.push(nbr);
            }
          }
        }
        q = nextQ;
      }
      for (const idx of region) {
        const d = dist.get(idx) ?? 1;
        // 外圈 1 格即升 1~2 级陡坡，快速抵达平顶基座；核心区（d >= 4）再拔起二级峰顶
        let h = Math.min(basePeakH, Math.round(d * 1.25));
        if (summitH > basePeakH && maxD >= 5 && d >= 4) {
          h = Math.min(summitH, basePeakH + (d - 3));
        }
        if (h > tileElev[idx]) tileElev[idx] = h;
      }
    };

    // 收集森林与原图高点种子
    const prioritySeeds: Array<{ x: number; y: number }> = [];
    const treeTileMask = new Uint8Array(N * N);
    const sf = this.smoothForest;
    if (sf) {
      for (let y = 4; y < N - 4; y++) {
        for (let x = 4; x < N - 4; x++) {
          if (inProtect(x, y) || isWet(x, y)) continue;
          if (sf[y * N + x] >= 0.16) {
            treeTileMask[y * N + x] = 1;
            if (x % 4 === 0 && y % 4 === 0) {
              if (!prioritySeeds.some(s => Math.hypot(s.x - x, s.y - y) < 11)) {
                prioritySeeds.push({ x, y });
              }
            }
          }
        }
      }
    }

    const placedSeeds: Array<{ x: number; y: number }> = [];
    const maxCap = isHighland ? 6 : 5;

    // ── 第一层：中央交战区与近侧两翼战术高地（8 处，距地图中心 3.5~16.5 格，100% 默认视野内直接可见）──
    const nearTotal = 8;
    const baseAng = rnd() * Math.PI * 2;
    for (let k = 0; k < nearTotal; k++) {
      const isInnerClashHill = k < 2; // 前 2 处直接落在交战核心区附近（距中心 3.5~7.5 格）
      const targetAng = baseAng + (k * Math.PI * 2) / nearTotal + (rnd() - 0.5) * 0.45;
      let seedX = 0, seedY = 0, found = false;

      for (let attempt = 0; attempt < 45; attempt++) {
        const ang = targetAng + (rnd() - 0.5) * 0.55;
        const rad = isInnerClashHill ? (3.5 + rnd() * 4.2) : (8.2 + rnd() * 8.0);
        const sx = Math.round(cx + Math.cos(ang) * rad);
        const sy = Math.round(cy + Math.sin(ang) * rad);
        if (sx < 6 || sx >= N - 6 || sy < 6 || sy >= N - 6) continue;
        const minGap = isInnerClashHill ? 8.5 : 9.5;
        const tooClose = placedSeeds.some(s => Math.hypot(s.x - sx, s.y - sy) < minGap);
        if (!tooClose && !inProtect(sx, sy) && !isWet(sx, sy)) {
          seedX = sx;
          seedY = sy;
          found = true;
          break;
        }
      }
      if (!found) continue;

      const basePeakH = isInnerClashHill ? 3 : (isHighland || rnd() < 0.75 ? 4 : 3);
      const summitH = isInnerClashHill ? (isHighland ? 4 : 3) : Math.min(maxCap, basePeakH + (rnd() < 0.75 ? 2 : 1));
      const clumpTiles = isInnerClashHill
        ? (34 + Math.floor(rnd() * 26))
        : (68 + Math.floor(rnd() * 56));
      const tangentAng = Math.atan2(seedY - cy, seedX - cx) + Math.PI * 0.5 + (rnd() - 0.5) * 0.7;
      const region = growCohesiveClump(seedX, seedY, clumpTiles, tangentAng, 0.45 + rnd() * 0.75);
      if (region.size < 16) continue;

      placedSeeds.push({ x: seedX, y: seedY });
      applySteepMultiTierPlateau(region, basePeakH, summitH);
    }

    // ── 第二层：中远景与森林山梁高地（11 处，层峦叠嶂 3~6 级）──
    const outerTotal = 11;
    for (let c = 0; c < outerTotal; c++) {
      let seedX = 0, seedY = 0, found = false;
      if (c < prioritySeeds.length) {
        const ps = prioritySeeds[c];
        const tooClose = placedSeeds.some(s => Math.hypot(s.x - ps.x, s.y - ps.y) < 11);
        if (!tooClose && !inProtect(ps.x, ps.y) && !isWet(ps.x, ps.y)) {
          seedX = ps.x;
          seedY = ps.y;
          found = true;
        }
      }
      if (!found) {
        for (let attempt = 0; attempt < 80; attempt++) {
          const sx = 6 + Math.floor(rnd() * (N - 12));
          const sy = 6 + Math.floor(rnd() * (N - 12));
          const tooClose = placedSeeds.some(s => Math.hypot(s.x - sx, s.y - sy) < 12);
          if (!tooClose && !inProtect(sx, sy) && !isWet(sx, sy) && tileElev[sy * N + sx] === 0) {
            seedX = sx;
            seedY = sy;
            found = true;
            break;
          }
        }
      }
      if (!found) continue;

      const basePeakH = isHighland ? 4 : (rnd() < 0.72 ? 4 : 3);
      const summitH = Math.min(maxCap, basePeakH + (rnd() < 0.70 ? 2 : 1));
      const clumpTiles = 85 + Math.floor(rnd() * 90);
      const region = growCohesiveClump(seedX, seedY, clumpTiles, rnd() * Math.PI, 0.40 + rnd() * 0.95);
      if (region.size < 22) continue;

      placedSeeds.push({ x: seedX, y: seedY });
      applySteepMultiTierPlateau(region, basePeakH, summitH);
    }

    // ── 第三层：外围剩余树林保底起丘（2~3 级），保证林木立于山坡丘陵上 ──
    for (let y = 4; y < N - 4; y += 3) {
      for (let x = 4; x < N - 4; x += 3) {
        const idx = y * N + x;
        if (!treeTileMask[idx] || tileElev[idx] > 0 || inProtect(x, y) || isWet(x, y)) continue;
        const region = growCohesiveClump(x, y, 44 + Math.floor(rnd() * 38), rnd() * Math.PI, 0.35 + rnd() * 0.5);
        if (region.size >= 14) {
          applySteepMultiTierPlateau(region, 3, 3);
        }
      }
    }

    // DE clean_elevation：填平 1 格窄沟、削去 1 格刀刃尖脊，并施加 8 邻域 <= 1 最大陡坡约束
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 2; y < N - 2; y++) {
        for (let x = 2; x < N - 2; x++) {
          if (inProtect(x, y) || isWet(x, y)) continue;
          const idx = y * N + x;
          const h = tileElev[idx];
          const hN = tileElev[(y - 1) * N + x], hS = tileElev[(y + 1) * N + x];
          const hW = tileElev[y * N + (x - 1)], hE = tileElev[y * N + (x + 1)];
          if ((hN > h && hS > h) || (hW > h && hE > h)) {
            tileElev[idx] = Math.min(maxCap, h + 1);
          }
        }
      }
      for (let y = 2; y < N - 2; y++) {
        for (let x = 2; x < N - 2; x++) {
          const idx = y * N + x;
          const h = tileElev[idx];
          if (h <= 0) continue;
          const hN = tileElev[(y - 1) * N + x], hS = tileElev[(y + 1) * N + x];
          const hW = tileElev[y * N + (x - 1)], hE = tileElev[y * N + (x + 1)];
          if ((hN < h && hS < h) || (hW < h && hE < h)) {
            tileElev[idx] = h - 1;
          }
        }
      }
    }

    for (let pass = 0; pass < 6; pass++) {
      let changed = false;
      for (let y = 1; y < N - 1; y++) {
        for (let x = 1; x < N - 1; x++) {
          if (inProtect(x, y) || isWet(x, y)) {
            if (tileElev[y * N + x] !== 0) {
              tileElev[y * N + x] = 0;
              changed = true;
            }
            continue;
          }
          const cur = tileElev[y * N + x];
          if (cur <= 0) continue;
          for (const [dx, dy] of D8) {
            const nbrH = tileElev[(y + dy) * N + (x + dx)];
            if (cur - nbrH > 1) {
              tileElev[y * N + x] = nbrH + 1;
              changed = true;
              break;
            }
          }
        }
      }
      if (!changed) break;
    }

    // 转换至角点网格：锁定平顶台地与平地角点，斜坡折角仅做极轻量柔化（0.78 / 0.22），让山坡保持硬朗陡峭感
    const hillCorners = new Float32Array(V * V);
    const isFlatCorner = new Uint8Array(V * V);
    for (let gy = 0; gy <= N; gy++) {
      for (let gx = 0; gx <= N; gx++) {
        if (inProtect(gx, gy)) {
          isFlatCorner[gy * V + gx] = 1;
          continue;
        }
        if (
          (gx > 0 && gy > 0 && isWet(gx - 1, gy - 1)) ||
          (gx < N && gy > 0 && isWet(gx, gy - 1)) ||
          (gx > 0 && gy < N && isWet(gx - 1, gy)) ||
          (gx < N && gy < N && isWet(gx, gy))
        ) {
          isFlatCorner[gy * V + gx] = 1;
          continue;
        }

        let sum = 0, count = 0, minT = 99, maxT = -99;
        const sampleT = (tx: number, ty: number) => {
          const v = tileElev[ty * N + tx];
          sum += v;
          count++;
          if (v < minT) minT = v;
          if (v > maxT) maxT = v;
        };
        if (gx > 0 && gy > 0) sampleT(gx - 1, gy - 1);
        if (gx < N && gy > 0) sampleT(gx, gy - 1);
        if (gx > 0 && gy < N) sampleT(gx - 1, gy);
        if (gx < N && gy < N) sampleT(gx, gy);

        hillCorners[gy * V + gx] = count > 0 ? sum / count : 0;
        if (minT === maxT) {
          isFlatCorner[gy * V + gx] = 1;
        }
      }
    }

    const prev = new Float32Array(hillCorners);
    for (let gy = 1; gy < N; gy++) {
      for (let gx = 1; gx < N; gx++) {
        const idx = gy * V + gx;
        if (isFlatCorner[idx]) continue;
        const self = prev[idx];
        const avg4 = 0.25 * (
          prev[(gy - 1) * V + gx] +
          prev[(gy + 1) * V + gx] +
          prev[gy * V + (gx - 1)] +
          prev[gy * V + (gx + 1)]
        );
        hillCorners[idx] = self * 0.78 + avg4 * 0.22;
      }
    }

    this.cornerElev.set(hillCorners);
    if (this.data?.elev && this.data.elev.length === N * N) {
      for (let i = 0; i < N * N; i++) {
        this.data.elev[i] = tileElev[i];
      }
    }
    this.updateCornerLight();
    this.elevDirty = true;
  }

  /** 按屏幕逻辑坐标取地面高程级（未乘 DE_ELEV_H） */
  public elevationLevelAt(screenX: number, screenY: number, W: number, H: number): number {
    return this.elevationLiftAt(screenX, screenY, W, H) / DE_ELEV_H;
  }

  /** 取以屏幕坐标为中心、radiusCells 格内的最高高程级（用于城池就势托举在中央高地上） */
  public maxElevationLevelInRadius(screenX: number, screenY: number, W: number, H: number, radiusCells: number): number {
    const c = this.screenToCell(screenX, screenY, W, H);
    if (!c) return 0;
    const V = this.N + 1;
    const r = radiusCells;
    const x0 = Math.max(0, Math.floor(c.gx - r)), x1 = Math.min(this.N, Math.ceil(c.gx + r));
    const y0 = Math.max(0, Math.floor(c.gy - r)), y1 = Math.min(this.N, Math.ceil(c.gy + r));
    let maxE = 0;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (Math.hypot(x - c.gx, y - c.gy) > r) continue;
        const e = this.cornerElev[y * V + x] ?? 0;
        if (e > maxE) maxE = e;
      }
    }
    return maxE;
  }

  /** 地图编辑器直接读写：场纹理每格 RGBA＝水/沙/林/泥，角点高程 (N+1)²；改完 markEdited 再 flushFoundation */
  public editorBuffers(): { N: number; field: Uint8Array | null; elev: Float32Array; water: Float32Array; forest: Float32Array; paint: Uint8Array } {
    this.ensurePaintTextures();
    return { N: this.N, field: this.fieldPixels, elev: this.cornerElev, water: this.smoothWater, forest: this.smoothForest, paint: this.paintPixels! };
  }

  public markEdited(elev: boolean): void {
    this.fieldDirty = true;
    this.paintDirty = true;
    if (elev) this.elevDirty = true;
  }

  private ensurePaintTextures(): void {
    if (this.paintTex) return;
    const gl = this.gl, N = this.N;
    this.paintPixels = new Uint8Array(N * N * 4);
    this.paintTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.paintTex);
    // 槽号不能插值：逐格取，着色器里自己做四格加权
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.paintPixels);
    this.paintAtlasTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.paintAtlasTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }

  /** 给一种 DE 地形占一个图集槽（贴图 /SUCAI_TERRAIN/<name_2 去 g_>.png）；返回槽号，满 16 种或没贴图返回 -1 */
  public ensurePaintTerrain(terrainId: number): Promise<number> {
    return this.ensurePaintSlot(terrainId, String(DE_TERRAIN_MANIFEST[terrainId]?.name_2 ?? '').replace(/^g_/, ''));
  }

  /** 同上，按贴图名直接占槽（田地 fm1/rc3/pm1 等）；槽键记成 'tile:<名>'。读 1024 精度版 hd/<名>.webp，镜头放大时垄沟不糊 */
  public ensurePaintTile(file: string): Promise<number> {
    return this.ensurePaintSlot('tile:' + file, 'hd/' + file + '.webp');
  }

  private ensurePaintSlot(key: number | string, file: string): Promise<number> {
    const hit = this.paintSlots.indexOf(key);
    if (hit >= 0) return Promise.resolve(hit);
    const pending = this.paintSlotLoading.get(key);
    if (pending) return pending;
    const job = (async () => {
      // hd/ 新加的图在 Vite 开发服务重启前读不到（public 清单启动时登记），读不到就退回同名 512 版
      const img = !file ? null : file.startsWith('hd/')
        ? (await loadImg('/SUCAI_TERRAIN/' + file)) ?? (await loadImg('/SUCAI_TERRAIN/' + file.slice(3).replace(/\.webp$/, '.png')))
        : await loadImg('/SUCAI_TERRAIN/' + file + '.png');
      if (!img || this.paintSlots.length >= 16) return -1;
      this.ensurePaintTextures();
      const slot = this.paintSlots.length;
      this.paintSlots.push(key);
      this.drawPaintSlot(slot, img);
      this.uploadPaintAtlas();
      return slot;
    })();
    this.paintSlotLoading.set(key, job);
    job.finally(() => this.paintSlotLoading.delete(key));
    return job;
  }

  private drawPaintSlot(slot: number, img: CanvasImageSource): void {
    if (!this.paintAtlasCanvas) {
      this.paintAtlasCanvas = document.createElement('canvas');
      // 4×4 槽、每槽 1024：田地用 1024 原图，其余 512 贴图放大画进去（采样仍按每 512 屏幕像素铺一张）。
      // shortcut: 不建 mipmap，镜头缩到 0.5 以下田垄会闪；真闪了再上 EXT_shader_texture_lod 按梯度取层
      this.paintAtlasCanvas.width = this.paintAtlasCanvas.height = 4096;
    }
    this.paintAtlasCanvas.getContext('2d')!.drawImage(img, (slot % 4) * 1024, Math.floor(slot / 4) * 1024, 1024, 1024);
  }

  private uploadPaintAtlas(): void {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.paintAtlasTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.paintAtlasCanvas!);
  }

  /**
   * DE 叠层地面（terrain_mask）：颜色＝下层×(1−遮罩)＋上层×遮罩，三张图同一套坐标（DE 本体 TerrainSolidLayer_ps 反汇编核实），
   * 所以载入时直接合成一张图占一个槽，运行时不多花。遮罩用上层地面在 DE 里登记的那张；季节色与主地面同一公式。
   * 返回各图槽号，取不到图或槽满为 -1。
   */
  public async ensurePaintBlends(blends: readonly { under: string; over: string | null }[]): Promise<number[]> {
    const pack = async (tile: string) => {
      const mask = resolveDeOverlayMaskName(tile, 'dirt');
      const [img, maskImg] = await Promise.all([loadImg('/SUCAI_TERRAIN/' + tile + '.png'), loadImg('/SUCAI_TERRAIN/masks/' + mask)]);
      return img && maskImg ? packTileRgbaWithMask(img, maskImg, `${tile}|${mask}`) : null;
    };
    const packs = await Promise.all(blends.map((b) => Promise.all([pack(b.under), b.over ? pack(b.over) : null])));
    this.ensurePaintTextures();
    const su = this.seasonUniforms();
    const slots = packs.map(([under, over], n) => {
      if (!under || (blends[n].over && (!over || over.pixels.length !== under.pixels.length)) || this.paintSlots.length >= 16) return -1;
      const ctx = getMaskPackCtx(under.width, under.height);
      if (!ctx) return -1;
      const out = ctx.createImageData(under.width, under.height), px = out.data, u = under.pixels, o = over?.pixels;
      for (let i = 0; i < px.length; i += 4) {
        const m = o ? o[i + 3] / 255 : 0;
        let r = u[i], g = u[i + 1], b = u[i + 2];
        if (o) { r += (o[i] - r) * m; g += (o[i + 1] - g) * m; b += (o[i + 2] - b) * m; }
        if (su) {
          const k = 255 * Math.min(1.38, Math.max(0.55, ((r * 0.299 + g * 0.587 + b * 0.114) / 255) * 2.15)), a = su.gold[3];
          r = r * su.tint[0] * (1 - a) + su.gold[0] * k * a;
          g = g * su.tint[1] * (1 - a) + su.gold[1] * k * a;
          b = b * su.tint[2] * (1 - a) + su.gold[2] * k * a;
        }
        px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255;
      }
      ctx.putImageData(out, 0, 0);
      const slot = this.paintSlots.push(`blend:${blends[n].under}|${blends[n].over}`) - 1;
      this.drawPaintSlot(slot, ctx.canvas);
      return slot;
    });
    if (slots.some((slot) => slot >= 0)) this.uploadPaintAtlas();
    return slots;
  }

  /** 地基改动攒够后一次上传（carveFoundation / flattenFoundation 之后调用一次） */
  public flushFoundation(): void {
    if (this.elevDirty) {
      this.updateCornerLight();
      if (this.buf) this.gl.deleteBuffer(this.buf);
      this.buf = null;                 // render() 里按新高程重建顶点
      this.elevDirty = false;
    }
    if (this.paintDirty && this.paintTex && this.paintPixels) {
      this.gl.bindTexture(this.gl.TEXTURE_2D, this.paintTex);
      this.gl.texImage2D(this.gl.TEXTURE_2D, 0, this.gl.RGBA, this.N, this.N, 0, this.gl.RGBA, this.gl.UNSIGNED_BYTE, this.paintPixels);
    }
    this.paintDirty = false;
    if (!this.fieldDirty || !this.fieldPixels || !this.fieldTex) return;
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.fieldTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.N, this.N, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.fieldPixels);
    this.fieldDirty = false;
  }

  /** 护城河淡水色贴图（见着色器 uMoatWaterTex） */
  public setMoatWaterImage(img: HTMLImageElement, tile: string): void {
    const gl = this.gl;
    const tex = gl.createTexture();
    if (!tex) return;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    attachTexImage(tex, img, tile);
    if (this.moatWaterTex) gl.deleteTexture(this.moatWaterTex);
    this.moatWaterTex = tex;
  }

  public destroy(): void {
    const gl = this.gl;
    if (this.buf) gl.deleteBuffer(this.buf);
    if (this.indexBuf) gl.deleteBuffer(this.indexBuf);
    if (this.fieldTex) gl.deleteTexture(this.fieldTex);
    if (this.grassTex) gl.deleteTexture(this.grassTex);
    if (this.sandTex) gl.deleteTexture(this.sandTex);
    if (this.forestTex) gl.deleteTexture(this.forestTex);
    if (this.waterTex) gl.deleteTexture(this.waterTex);
    if (this.moatWaterTex) gl.deleteTexture(this.moatWaterTex);
    if (this.dirtTex) gl.deleteTexture(this.dirtTex);
    if (this.dryTex) gl.deleteTexture(this.dryTex);
    if (this.paintTex) gl.deleteTexture(this.paintTex);
    if (this.paintAtlasTex) gl.deleteTexture(this.paintAtlasTex);
    if (this.mudTex) gl.deleteTexture(this.mudTex);
    if (this.cloudTex) gl.deleteTexture(this.cloudTex);
    if (this.paintAtlasCanvas) {
      this.paintAtlasCanvas.width = this.paintAtlasCanvas.height = 0;   // 64MB 像素当场归还
      this.paintAtlasCanvas = null;
    }
    // 程序不删：按上下文缓存给下一场复用（见 getProgram）
  }

  /**
   * 静态异步工厂方法：按 mapData 按需加载贴图并创建图层
   * 🔴 [2026-10-11] 底层素材（草/沙/林/水/泥/枯）按**战场所在气候主题**取，
   *    来源统一为一份 `environmentPlan.groundTiles`（＝ Scene13DeMapThemes 那张表）；
   *    彻底实现 DE 原版多底图混搭原野。
   */
  public static async create(
    canvas: HTMLCanvasElement,
    mapData: any,
    tiles?: Partial<Scene13GroundTiles>,
    opts?: { isSiege?: boolean; isNaval?: boolean },
  ): Promise<Scene13GroundLayerGL> {
    const data = transposeMapData(mapData);

    /** 取图并记下最终用了哪个文件名（取不到 → 退回 fallback；两者都失败 → null） */
    const loadTile = async (tile: string | undefined, fallback: string): Promise<{ img: HTMLImageElement | null; tile: string }> => {
      const want = tile ?? fallback;
      const img = await loadImg('/SUCAI_TERRAIN/' + want + '.png');
      if (img) return { img, tile: want };
      if (want === fallback) return { img: null, tile: fallback };
      return { img: await loadImg('/SUCAI_TERRAIN/' + fallback + '.png'), tile: fallback };
    };

    const [grass, sand, forest, water, dirt, dry] = await Promise.all([
      loadTile(tiles?.grass, 'gr2'),
      loadTile(tiles?.sand, 'bch'),
      loadTile(tiles?.forest, 'for'),
      loadTile(tiles?.water, 'river_clean_green'),
      loadTile(tiles?.dirt, 'ds3'),
      loadTile(tiles?.dry, 'gr7'),
    ]);

    const [maskGrass, maskSand, maskForest, maskDirt, maskDry] = await Promise.all([
      loadImg('/SUCAI_TERRAIN/masks/' + resolveDeOverlayMaskName(grass.tile, 'grass')),
      loadImg('/SUCAI_TERRAIN/masks/' + resolveDeOverlayMaskName(sand.tile, 'sand')),
      loadImg('/SUCAI_TERRAIN/masks/' + resolveDeOverlayMaskName(forest.tile, 'forest')),
      loadImg('/SUCAI_TERRAIN/masks/' + resolveDeOverlayMaskName(dirt.tile, 'dirt')),
      loadImg('/SUCAI_TERRAIN/masks/' + resolveDeOverlayMaskName(dry.tile, 'dry')),
    ]);

    const layer = new Scene13GroundLayerGL(
      canvas,
      data,
      grass.img,
      sand.img,
      forest.img,
      water.img,
      dirt.img,
      dry.img,
      grass.tile,
      {
        isSiege: opts?.isSiege,
        masks: { grass: maskGrass, sand: maskSand, forest: maskForest, dirt: maskDirt, dry: maskDry },
        tileNames: { grass: grass.tile, sand: sand.tile, forest: forest.tile, dirt: dirt.tile, dry: dry.tile },
      },
    );
    layer.isIce = water.tile === 'ic2' || water.tile === 'ice' || water.tile === 'ic3';
    layer.isNaval = !!opts?.isNaval;
    if (layer.grassTex) attachTexImage(layer.grassTex, grass.img, grass.tile);
    if (layer.sandTex) attachTexImage(layer.sandTex, sand.img, sand.tile);
    if (layer.forestTex) attachTexImage(layer.forestTex, forest.img, forest.tile);
    if (layer.waterTex) attachTexImage(layer.waterTex, water.img, water.tile);
    // 护城河淡水色（与主水色相同就不另建贴图）
    if (tiles?.moatWater && tiles.moatWater !== water.tile) {
      const moat = await loadTile(tiles.moatWater, water.tile);
      if (moat.img) layer.setMoatWaterImage(moat.img, moat.tile);
    }
    if (layer.dirtTex) attachTexImage(layer.dirtTex, dirt.img, dirt.tile);
    if (layer.dryTex) attachTexImage(layer.dryTex, dry.img, dry.tile);
    return layer;
  }
}

/** 对照测试用（GridSet ≡ Set、memoGrid ≡ 原函数），游戏逻辑不调用 */
export const __clumpPrimitivesForTest = { GridSet, memoGrid };
