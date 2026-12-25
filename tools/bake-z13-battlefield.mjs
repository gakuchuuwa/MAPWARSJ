/**
 * 战略地图 ZOOM 13 平面图 → DE 斜 45° 等轴测战术地图（120×120）通用自动生成器
 *
 * 设计规范见：docs/02-design/ZOOM13转战术地图自动生成规范-2026-12-06.md
 *
 * 核心铁律：
 * 1. 战略地图本身不缩放；离线按目标点经纬度读取 ZOOM 13（15m/px，覆盖 3km×3km）平面高程与 WorldCover 10m 水体；
 * 2. 战术高程范围扩展为 0–16 级（每级抬升 24px）：山地本体全部由多层阶梯高地与立体子山脊堆筑，绝不在平地贴山充数；
 * 3. 同一海拔带内绝不弄成死平地或单调斜板：无论是 0 级河谷/滨海平原还是中高海拔山腰阶地，均按种子随机分布平顶高台、弯曲短脊与凹鞍；
 * 4. DE 山贴图（MOUNTAIN_01~11）仅作为峰顶冠冕立在全图最高主峰尖顶（elev >= 9.5）上，无高峰则不放；
 * 5. 严格遵循 DE 地域元素组合（18 地貌主题 × 22 植物区 × 26 底图草花岩石表），禁用院落十字路贴花（DECAL_PATH_*）散撒与跨区物种混搭。
 *
 * 用法：
 *   node tools/bake-z13-battlefield.mjs evt_0988
 *   node tools/bake-z13-battlefield.mjs bf_sifaketeliya --alias=evt_0131
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { tileIndex } from './rms/skeleton.mjs';

const N = 120;
const CELL_M = 25;
const Z = 13;
const TS = 256;
const MAX_ELEV = 16;
const MAX_WATER_RATIO = 0.225; // 严格 <= 25%，留足陆地主战场展开空间

// ── 1. DE 全球地域元素组合标准注册表（对齐 Scene13DeMapThemes × plantCatalog × DecorFit） ──
const REGIONAL_PALETTES = {
    // 东亚暖温带 / 巴蜀江南山水
    east_asia_lush: {
        theme: 'palaearctic_asia_temperate',
        noSnowGround: true,
        groundTiles: { grass: 'gr2', dry: 'gr7', dirt: 'ds3', forest: 'for', sand: 'beach_wet', water: 'river_clean_green', moatWater: 'river_clean_green' },
        riparianForestIds: [18, 113],
        riparianTrees: ['BAMBOO', 'LUSH_BAMBOO', 'WILLOW', 'PEACH_BLOSSOM'],
        midForestIds: [10, 104],
        midTrees: ['ASIAN_PINE', 'GREEN_OAK', 'ASIAN_MAPLE_GREEN', 'ASIAN_MAPLE_AUTUMN', 'BAMBOO', 'AUTUMN_OAK'],
        highForestIds: [19, 131],
        highTrees: ['ASIAN_PINE', 'ASIAN_MAPLE_GREEN', 'GREEN_OAK'],
        forestFloor: ['FALLEN_LEAVES_MAPLE_AUTUMN', 'FALLEN_LEAVES_MAPLE_RED', 'FERNPATCH', 'UNDERBRUSH', 'STUMP_GENERIC', 'FELLED_GENERIC'],
        riparianFloor: ['STUMP_BAMBOO', 'FELLED_BAMBOO', 'FERNPATCH'],
        stragglers: ['ASIAN_PINE', 'GREEN_OAK', 'ASIAN_MAPLE_AUTUMN'],
        riparianStragglers: ['WILLOW', 'BAMBOO', 'PEACH_BLOSSOM'],
        bushes: ['BUSH_GREEN', 'BUSH_TREE_A', 'BUSH_TREE_B', 'SHRUB_GREEN', 'FORAGE_BUSH'],
        flora: ['FLOWER', 'SHRUB_GREEN', 'BUSH_GREEN', 'WEED', 'GRASS_GREEN'],
        wetFlora: ['SHRUB_GREEN', 'WEED', 'GRASS_GREEN'],
        lowRocks: ['ROCK1', 'ROCK2', 'ROCK_MOSSY'],
        highRocks: ['ROCK1', 'ROCK2', 'ROCK_LIMESTONE', 'ROCK_MOSSY'],
        mountains: ['MOUNTAIN_01', 'MOUNTAIN_02', 'MOUNTAIN_05'],
        landAnimals: ['DEER', 'BOAR', 'HAREA', 'REDFOX', 'PHEASANT'],
        apexAnimal: 'TIGER',
        waterBirds: ['CRANE', 'GOOSE'],
        raptor: 'FALCO',
    },

    // 华北 / 黄土温带半湿润
    north_china_temperate: {
        theme: 'palaearctic_asia_temperate',
        noSnowGround: true,
        groundTiles: { grass: 'gr2', dry: 'gr7', dirt: 'ds3', forest: 'for', sand: 'beach_wet', water: 'wt_yellow', moatWater: 'wt_yellow' },
        riparianForestIds: [10, 104],
        riparianTrees: ['WILLOW', 'OAK', 'ASIAN_MAPLE_GREEN'],
        midForestIds: [10, 104],
        midTrees: ['OAK', 'ASIAN_PINE', 'ASIAN_MAPLE_AUTUMN', 'BIRCH_GREEN'],
        highForestIds: [19, 104],
        highTrees: ['ASIAN_PINE', 'OAK', 'BIRCH_AUTUMN'],
        forestFloor: ['FALLEN_LEAVES_MAPLE_AUTUMN', 'UNDERBRUSH', 'STUMP_GENERIC', 'FELLED_GENERIC'],
        riparianFloor: ['UNDERBRUSH', 'STUMP_GENERIC'],
        stragglers: ['OAK', 'ASIAN_PINE', 'BIRCH_GREEN'],
        riparianStragglers: ['WILLOW', 'PEACH_BLOSSOM'],
        bushes: ['BUSH_GREEN', 'BUSH_TREE_A', 'SHRUB_GREEN', 'FORAGE_BUSH'],
        flora: ['FLOWER', 'SHRUB_GREEN', 'BUSH_GREEN', 'WEED', 'GRASS_DRY'],
        wetFlora: ['WEED', 'SHRUB_GREEN', 'GRASS_GREEN'],
        lowRocks: ['ROCK1', 'ROCK2'],
        highRocks: ['ROCK1', 'ROCK2', 'ROCK_LIMESTONE'],
        mountains: ['MOUNTAIN_01', 'MOUNTAIN_02', 'MOUNTAIN_03'],
        landAnimals: ['DEER', 'BOAR', 'HAREA', 'REDFOX', 'PHEASANT'],
        apexAnimal: 'WOLF',
        waterBirds: ['GOOSE', 'CRANE'],
        raptor: 'FALCO',
    },

    // 地中海夏旱山海（希腊 / 爱琴海 / 意大利 / 黎凡特 / 伊比利亚）
    mediterranean: {
        theme: 'palaearctic_europe_mediterranean',
        noSnowGround: true,
        groundTiles: { grass: 'gr7', dry: 'gr3', dirt: 'ds3', forest: 'for', sand: 'bch', water: 'wtr', moatWater: 'wtr' },
        riparianForestIds: [88],
        riparianTrees: ['OLIVE', 'CYPRESS', 'ITALIAN_PINE'],
        midForestIds: [88, 133],
        midTrees: ['ITALIAN_PINE', 'OLIVE', 'CYPRESS', 'GREEN_OAK'],
        highForestIds: [88, 19],
        highTrees: ['ITALIAN_PINE', 'CYPRESS', 'PINE', 'GREEN_OAK'],
        forestFloor: ['FALLEN_LEAVES_PEACH', 'SHRUB_GREEN', 'PLANT_DEAD', 'STUMP_GENERIC', 'FELLED_GENERIC'],
        riparianFloor: ['SHRUB_GREEN', 'STUMP_GENERIC'],
        stragglers: ['OLIVE', 'ITALIAN_PINE', 'CYPRESS'],
        riparianStragglers: ['OLIVE', 'CYPRESS'],
        bushes: ['SHRUB_GREEN', 'BUSH_TREE_A', 'FORAGE_BUSH', 'FORAGE_FRUIT'],
        flora: ['FLOWER', 'SHRUB_GREEN', 'PLANT_DEAD', 'GRASS_DRY', 'WEED'],
        wetFlora: ['SHRUB_GREEN', 'WEED', 'GRASS_GREEN'],
        lowRocks: ['ROCK1', 'ROCK2', 'ROCK_LIMESTONE'],
        highRocks: ['ROCK_LIMESTONE', 'ROCK1', 'ROCK2'],
        mountains: ['MOUNTAIN_01', 'MOUNTAIN_02', 'MOUNTAIN_05'],
        landAnimals: ['DEER', 'BOAR', 'HAREB', 'REDFOX'],
        apexAnimal: 'WOLF',
        waterBirds: ['STORK', 'GOOSE'],
        raptor: 'FALCO',
    },

    // 欧洲温带（西欧 / 中欧 / 多瑙河 / 不列颠）
    europe_temperate: {
        theme: 'palaearctic_europe_temperate',
        noSnowGround: true,
        groundTiles: { grass: 'gr2', dry: 'gr3', dirt: 'ds3', forest: 'for', sand: 'bch', water: 'wtr', moatWater: 'wtr' },
        riparianForestIds: [10, 110],
        riparianTrees: ['WILLOW', 'OAK', 'BIRCH_GREEN'],
        midForestIds: [10, 104, 110],
        midTrees: ['OAK', 'BIRCH_GREEN', 'AUTUMN_OAK', 'PINE'],
        highForestIds: [19, 131],
        highTrees: ['PINE', 'SPRUCE', 'BIRCH_GREEN'],
        forestFloor: ['FALLEN_LEAVES_MAPLE_AUTUMN', 'FERNPATCH', 'UNDERBRUSH', 'STUMP_GENERIC', 'FELLED_GENERIC'],
        riparianFloor: ['FERNPATCH', 'UNDERBRUSH'],
        stragglers: ['OAK', 'BIRCH_GREEN', 'PINE'],
        riparianStragglers: ['WILLOW', 'BIRCH_GREEN'],
        bushes: ['BUSH_GREEN', 'BUSH_TREE_A', 'SHRUB_GREEN', 'FORAGE_BUSH'],
        flora: ['FLOWER', 'BUSH_GREEN', 'SHRUB_GREEN', 'WEED', 'HEATHER', 'GRASS_GREEN'],
        wetFlora: ['SHRUB_GREEN', 'WEED', 'GRASS_GREEN'],
        lowRocks: ['ROCK1', 'ROCK2', 'ROCK_MOSSY'],
        highRocks: ['ROCK1', 'ROCK2', 'ROCK_LIMESTONE'],
        mountains: ['MOUNTAIN_01', 'MOUNTAIN_02', 'MOUNTAIN_05'],
        landAnimals: ['DEER', 'BOAR', 'HAREA', 'REDFOX'],
        apexAnimal: 'WOLF',
        waterBirds: ['STORK', 'GOOSE'],
        raptor: 'FALCO',
    },

    // 塞外干草原 / 漠北名山
    asia_steppe: {
        theme: 'palaearctic_asia_steppe',
        noSnowGround: true,
        groundTiles: { grass: 'gr7', dry: 'gr3', dirt: 'ds3', forest: 'for', sand: 'bch', water: 'wtr', moatWater: 'wtr' },
        riparianForestIds: [110],
        riparianTrees: ['WILLOW', 'BIRCH_GREEN'],
        midForestIds: [110, 19],
        midTrees: ['BIRCH_GREEN', 'PINE', 'BUSH_TREE_B'],
        highForestIds: [19, 131],
        highTrees: ['PINE', 'SPRUCE', 'BIRCH_GREEN'],
        forestFloor: ['GRASS_DRY', 'PLANT_DEAD', 'STUMP_GENERIC'],
        riparianFloor: ['WEED', 'SHRUB_GREEN'],
        stragglers: ['BIRCH_GREEN', 'PINE', 'DEAD_TREE'],
        riparianStragglers: ['WILLOW', 'BIRCH_GREEN'],
        bushes: ['BUSH_TREE_B', 'SHRUB_GREEN', 'FORAGE_BUSH'],
        flora: ['GRASS_DRY', 'PLANT_DEAD', 'WEED', 'SHRUB_GREEN'],
        wetFlora: ['WEED', 'SHRUB_GREEN', 'GRASS_GREEN'],
        lowRocks: ['ROCK1', 'ROCK2'],
        highRocks: ['ROCK1', 'ROCK2', 'ROCK_FORMATION1'],
        mountains: ['MOUNTAIN_03', 'MOUNTAIN_04', 'MOUNTAIN_06'],
        landAnimals: ['GAZELLE', 'HORSW', 'HAREB', 'REDFOX', 'ARGALI'],
        apexAnimal: 'WOLF',
        waterBirds: ['GOOSE', 'CRANE'],
        raptor: 'FALCO',
    },

    // 中东 / 北非热沙漠与干热高原
    arid_desert: {
        theme: 'palaearctic_middle_east_desert',
        noSnowGround: true,
        groundTiles: { grass: 'pal', dry: 'ds2', dirt: 'des', forest: 'pal', sand: 'bc3', water: 'wtr', moatWater: 'wtr' },
        riparianForestIds: [13],
        riparianTrees: ['PALM'],
        midForestIds: [13, 48],
        midTrees: ['PALM', 'ACACIA'],
        highForestIds: [48],
        highTrees: ['DEAD_TREE', 'ACACIA'],
        forestFloor: ['PLANT_DEAD', 'GRASS_DRY'],
        riparianFloor: ['GRASS_DRY', 'WEED'],
        stragglers: ['PALM', 'DEAD_TREE'],
        riparianStragglers: ['PALM'],
        bushes: ['BUSH_TREE_A', 'FORAGE_BUSH'],
        flora: ['GRASS_DRY', 'PLANT_DEAD', 'DECAL_CRACK'],
        wetFlora: ['GRASS_DRY', 'WEED'],
        lowRocks: ['ROCK3', 'ROCK_FORMATION1', 'ROCK_FORMATION2'],
        highRocks: ['ROCK_FORMATION1', 'ROCK_FORMATION2', 'ROCK_FORMATION3', 'ROCK_LIMESTONE'],
        mountains: ['MOUNTAIN_03', 'MOUNTAIN_04'],
        landAnimals: ['GAZELLE', 'OSTRICH', 'HAREB', 'IBEX'],
        apexAnimal: 'AWOLF',
        waterBirds: ['STORK'],
        raptor: 'VULTURE',
    },

    // 青藏高寒高原（海拔 >= 2500m）
    tibetan_alpine: {
        theme: 'palaearctic_tibetan_plateau',
        noSnowGround: true,
        groundTiles: { grass: 'gravel_default', dry: 'gr7', dirt: 'rck', forest: 'for', sand: 'gravel_wet', water: 'wtr', moatWater: 'wtr' },
        riparianForestIds: [89],
        riparianTrees: ['BUSH_TREE_A', 'BIRCH_GREEN'],
        midForestIds: [131, 19],
        midTrees: ['SPRUCE', 'ASIAN_PINE', 'CYPRESS'],
        highForestIds: [131],
        highTrees: ['SPRUCE', 'DEAD_TREE'],
        forestFloor: ['GRASS_DRY', 'PLANT_DEAD'],
        riparianFloor: ['GRASS_GREEN', 'WEED'],
        stragglers: ['SPRUCE', 'CYPRESS', 'DEAD_TREE'],
        riparianStragglers: ['BIRCH_GREEN'],
        bushes: ['SHRUB_GREEN', 'BUSH_TREE_A'],
        flora: ['FLOWER', 'SHRUB_GREEN', 'GRASS_DRY', 'WEED'],
        wetFlora: ['GRASS_GREEN', 'WEED'],
        lowRocks: ['ROCK1', 'ROCK2', 'ROCK_LIMESTONE'],
        highRocks: ['ROCK_LIMESTONE', 'ROCK_PILLAR', 'ROCK1', 'ROCK2'],
        mountains: ['MOUNTAIN_06', 'MOUNTAIN_07', 'MOUNTAIN_08'],
        landAnimals: ['ARGALI', 'IBEX', 'HAREB', 'REDFOX'],
        apexAnimal: 'WOLF',
        waterBirds: ['GOOSE', 'CRANE'],
        raptor: 'FALCO',
    },

    // 印马 / 热带季风与雨林
    tropical_lush: {
        theme: 'indomalayan_tropical',
        noSnowGround: true,
        groundTiles: { grass: 'gr2', dry: 'gr6', dirt: 'ds4', forest: 'fo2', sand: 'bch', water: 'wt_brown', moatWater: 'wt_brown' },
        riparianForestIds: [113, 55],
        riparianTrees: ['LUSH_BAMBOO', 'MANGROVE', 'PALM'],
        midForestIds: [56, 17, 113],
        midTrees: ['RAINFOREST', 'JUNGLE', 'LUSH_BAMBOO', 'BAMBOO'],
        highForestIds: [56, 18],
        highTrees: ['RAINFOREST', 'BAMBOO', 'JUNGLE'],
        forestFloor: ['PLANT_RAINFOREST', 'UNDERBRUSH_RAINFOREST', 'FERNPATCH', 'STUMP_LUSH_BAMBOO', 'FELLED_LUSH_BAMBOO'],
        riparianFloor: ['PLANT_JUNGLE', 'UNDERBRUSH_JUNGLE', 'FERNPATCH'],
        stragglers: ['PALM', 'LUSH_BAMBOO', 'RAINFOREST'],
        riparianStragglers: ['PALM', 'LUSH_BAMBOO'],
        bushes: ['BUSH_GREEN', 'SHRUB_GREEN', 'FORAGE_PAPAYA', 'FORAGE_PINEAPPLE'],
        flora: ['PLANT_JUNGLE', 'UNDERBRUSH_JUNGLE', 'SHRUB_GREEN', 'GRASS_GREEN'],
        wetFlora: ['PLANT_RAINFOREST', 'UNDERBRUSH_JUNGLE', 'GRASS_GREEN'],
        lowRocks: ['ROCK_JUNGLE', 'ROCK1', 'ROCK2'],
        highRocks: ['ROCK_JUNGLE', 'ROCK1', 'ROCK_LIMESTONE'],
        mountains: ['MOUNTAIN_01', 'MOUNTAIN_05'],
        landAnimals: ['WELEF', 'DEER', 'BOAR', 'WMONKEY'],
        apexAnimal: 'TIGER',
        waterBirds: ['FLAMINGO', 'STORK'],
        raptor: 'HAWKX',
    },

    // 寒温带针叶林 / 西伯利亚与北欧泰加林
    europe_taiga: {
        theme: 'palaearctic_europe_taiga',
        noSnowGround: false,
        groundTiles: { grass: 'gr7', dry: 'gr4', dirt: 'ds3', forest: 'for', sand: 'bch', water: 'wtr', moatWater: 'wtr' },
        riparianForestIds: [110, 19],
        riparianTrees: ['BIRCH_GREEN', 'WILLOW', 'PINE'],
        midForestIds: [19, 131, 110],
        midTrees: ['PINE', 'SPRUCE', 'BIRCH_GREEN', 'DEAD_TREE'],
        highForestIds: [131, 19],
        highTrees: ['SPRUCE', 'PINE', 'DEAD_TREE'],
        forestFloor: ['UNDERBRUSH', 'PLANT_DEAD', 'STUMP_GENERIC', 'FELLED_GENERIC'],
        riparianFloor: ['UNDERBRUSH', 'STUMP_GENERIC'],
        stragglers: ['PINE', 'SPRUCE', 'BIRCH_GREEN', 'DEAD_TREE'],
        riparianStragglers: ['BIRCH_GREEN', 'WILLOW'],
        bushes: ['SHRUB_GREEN', 'BUSH_TREE_A', 'FORAGE_BUSH'],
        flora: ['SHRUB_GREEN', 'PLANT_DEAD', 'WEED', 'GRASS_DRY'],
        wetFlora: ['WEED', 'SHRUB_GREEN', 'GRASS_GREEN'],
        lowRocks: ['ROCK1', 'ROCK2', 'ROCK_MOSSY'],
        highRocks: ['ROCK1', 'ROCK2', 'ROCK_LIMESTONE'],
        mountains: ['MOUNTAIN_06', 'MOUNTAIN_07', 'MOUNTAIN_02'],
        landAnimals: ['DEER', 'BOAR', 'HAREB', 'REDFOX'],
        apexAnimal: 'WOLF',
        waterBirds: ['GOOSE', 'STORK'],
        raptor: 'FALCO',
    },

    // 中亚戈壁 / 河西走廊 / 塔里木荒漠
    asia_desert: {
        theme: 'palaearctic_asia_desert',
        noSnowGround: true,
        groundTiles: { grass: 'ds2', dry: 'des', dirt: 'ds3', forest: 'ds2', sand: 'bc3', water: 'wtr', moatWater: 'wtr' },
        riparianForestIds: [89],
        riparianTrees: ['WILLOW', 'BUSH_TREE_A'],
        midForestIds: [89],
        midTrees: ['DEAD_TREE', 'BUSH_TREE_A'],
        highForestIds: [89],
        highTrees: ['DEAD_TREE'],
        forestFloor: ['PLANT_DEAD', 'GRASS_DRY'],
        riparianFloor: ['WEED', 'GRASS_DRY'],
        stragglers: ['DEAD_TREE', 'BUSH_TREE_A'],
        riparianStragglers: ['WILLOW', 'DEAD_TREE'],
        bushes: ['BUSH_TREE_A', 'FORAGE_BUSH'],
        flora: ['PLANT_DEAD', 'GRASS_DRY', 'WEED', 'DECAL_CRACK'],
        wetFlora: ['WEED', 'GRASS_DRY'],
        lowRocks: ['ROCK3', 'ROCK1', 'ROCK_FORMATION1'],
        highRocks: ['ROCK_FORMATION1', 'ROCK_FORMATION2', 'ROCK1', 'ROCK2'],
        mountains: ['MOUNTAIN_03', 'MOUNTAIN_04'],
        landAnimals: ['GAZELLE', 'HORSW', 'HAREB', 'IBEX'],
        apexAnimal: 'WOLF',
        waterBirds: ['GOOSE'],
        raptor: 'VULTURE',
    },

    // 龟裂盐漠（罗布泊 / 卡维尔 / 卢特 / 咸海 / 杰里德 / 乌尤尼）
    salt_desert: {
        theme: 'palaearctic_salt_desert',
        noSnowGround: true,
        groundTiles: { grass: 'pal1', dry: 'pal', dirt: 'des', forest: 'pal1', sand: 'bc3', water: 'wtr', moatWater: 'wtr' },
        riparianForestIds: [89],
        riparianTrees: ['DEAD_TREE'],
        midForestIds: [89],
        midTrees: ['DEAD_TREE'],
        highForestIds: [89],
        highTrees: ['DEAD_TREE'],
        forestFloor: ['PLANT_DEAD', 'DECAL_CRACK'],
        riparianFloor: ['PLANT_DEAD'],
        stragglers: ['DEAD_TREE'],
        riparianStragglers: ['DEAD_TREE'],
        bushes: ['PLANT_DEAD'],
        flora: ['PLANT_DEAD', 'GRASS_DRY', 'DECAL_CRACK'],
        wetFlora: ['PLANT_DEAD'],
        lowRocks: ['ROCK_LIMESTONE', 'ROCK3'],
        highRocks: ['ROCK_FORMATION1', 'ROCK_FORMATION2', 'ROCK_LIMESTONE'],
        mountains: ['MOUNTAIN_03', 'MOUNTAIN_04'],
        landAnimals: ['GAZELLE', 'HAREB'],
        apexAnimal: 'AWOLF',
        waterBirds: [],
        raptor: 'VULTURE',
    },

    // 伊朗高原 / 扎格罗斯 / 安纳托利亚高地
    middle_east_highland: {
        theme: 'palaearctic_middle_east_highland',
        noSnowGround: true,
        groundTiles: { grass: 'ds3', dry: 'ds2', dirt: 'rck', forest: 'for', sand: 'bch', water: 'wtr', moatWater: 'wtr' },
        riparianForestIds: [88],
        riparianTrees: ['CYPRESS', 'OLIVE', 'PINE'],
        midForestIds: [19, 88],
        midTrees: ['PINE', 'CYPRESS', 'OAK', 'BUSH_TREE_A'],
        highForestIds: [19],
        highTrees: ['PINE', 'DEAD_TREE'],
        forestFloor: ['PLANT_DEAD', 'GRASS_DRY', 'STUMP_GENERIC'],
        riparianFloor: ['SHRUB_GREEN', 'WEED'],
        stragglers: ['PINE', 'CYPRESS', 'DEAD_TREE'],
        riparianStragglers: ['CYPRESS', 'OLIVE'],
        bushes: ['BUSH_TREE_A', 'SHRUB_GREEN', 'FORAGE_BUSH'],
        flora: ['GRASS_DRY', 'PLANT_DEAD', 'WEED', 'SHRUB_GREEN', 'DECAL_CRACK'],
        wetFlora: ['WEED', 'SHRUB_GREEN'],
        lowRocks: ['ROCK1', 'ROCK2', 'ROCK3'],
        highRocks: ['ROCK_LIMESTONE', 'ROCK1', 'ROCK2', 'ROCK_FORMATION1'],
        mountains: ['MOUNTAIN_03', 'MOUNTAIN_04', 'MOUNTAIN_02'],
        landAnimals: ['IBEX', 'GAZELLE', 'BOAR', 'HAREB'],
        apexAnimal: 'WOLF',
        waterBirds: ['STORK'],
        raptor: 'FALCO',
    },

    // 全球低洼沼泽湿地（云梦泽 / 三江 / 普里皮亚季 / 恒河三角洲等）
    palustrine_swamp: {
        theme: 'palustrine_swamp',
        noSnowGround: true,
        groundTiles: { grass: 'qs2', dry: 'gr4', dirt: 'sh4', forest: 'fo2', sand: 'beach_wet', water: 'wt_brown', moatWater: 'wt_brown' },
        riparianForestIds: [10, 113],
        riparianTrees: ['WILLOW', 'DEAD_TREE'],
        midForestIds: [10],
        midTrees: ['WILLOW', 'DEAD_TREE', 'OAK'],
        highForestIds: [10],
        highTrees: ['OAK', 'WILLOW'],
        forestFloor: ['FERNPATCH', 'UNDERBRUSH', 'STUMP_GENERIC'],
        riparianFloor: ['FERNPATCH', 'WEED'],
        stragglers: ['WILLOW', 'DEAD_TREE'],
        riparianStragglers: ['WILLOW', 'DEAD_TREE'],
        bushes: ['BUSH_GREEN', 'SHRUB_GREEN', 'FORAGE_BUSH'],
        flora: ['WEED', 'SHRUB_GREEN', 'GRASS_GREEN'],
        wetFlora: ['WEED', 'SHRUB_GREEN', 'GRASS_GREEN'],
        lowRocks: ['ROCK_MOSSY', 'ROCK1', 'ROCK2'],
        highRocks: ['ROCK_MOSSY', 'ROCK1', 'ROCK2'],
        mountains: ['MOUNTAIN_01', 'MOUNTAIN_05'],
        landAnimals: ['DEER', 'BOAR', 'HAREA'],
        apexAnimal: 'WOLF',
        waterBirds: ['CRANE', 'GOOSE', 'STORK'],
        raptor: 'HAWKX',
    },

    // 东非 / 撒哈拉以南热带稀树草原（塞伦盖蒂）
    serengeti: {
        theme: 'serengeti',
        noSnowGround: true,
        groundTiles: { grass: 'gr5', dry: 'ds3', dirt: 'ds4', forest: 'gr5', sand: 'bch', water: 'wt_brown', moatWater: 'wt_brown' },
        riparianForestIds: [48, 13],
        riparianTrees: ['PALM', 'ACACIA'],
        midForestIds: [48, 49],
        midTrees: ['ACACIA', 'BAOBAB'],
        highForestIds: [48],
        highTrees: ['ACACIA', 'DEAD_TREE'],
        forestFloor: ['GRASS_DRY', 'PLANT_DEAD', 'STUMP_BAOBAB'],
        riparianFloor: ['GRASS_DRY', 'WEED'],
        stragglers: ['ACACIA', 'BAOBAB'],
        riparianStragglers: ['PALM', 'ACACIA'],
        bushes: ['BUSH_TREE_A', 'FORAGE_BUSH'],
        flora: ['GRASS_DRY', 'PLANT_DEAD', 'WEED', 'SHRUB_GREEN'],
        wetFlora: ['WEED', 'GRASS_DRY'],
        lowRocks: ['ROCK_FORMATION1', 'ROCK_FORMATION2', 'ROCK1'],
        highRocks: ['ROCK_FORMATION1', 'ROCK_FORMATION2', 'ROCK_FORMATION3', 'ROCK_LIMESTONE'],
        mountains: ['MOUNTAIN_03', 'MOUNTAIN_04'],
        landAnimals: ['ZEBRA', 'OSTRICH', 'RHINO', 'WELEF'],
        apexAnimal: 'LION',
        waterBirds: ['FLAMINGO', 'STORK'],
        raptor: 'VULTURE',
    },

    // 非洲热带雨林（刚果 / 几内亚湾）
    afrotropical_tropical: {
        theme: 'afrotropical_tropical',
        noSnowGround: true,
        groundTiles: { grass: 'gr6', dry: 'gr3', dirt: 'ds4', forest: 'fo2', sand: 'bch', water: 'wt_brown', moatWater: 'wt_brown' },
        riparianForestIds: [55, 56],
        riparianTrees: ['MANGROVE', 'PALM', 'RAINFOREST'],
        midForestIds: [56, 17],
        midTrees: ['RAINFOREST', 'JUNGLE', 'PALM'],
        highForestIds: [56],
        highTrees: ['RAINFOREST', 'JUNGLE'],
        forestFloor: ['FERNPATCH', 'PLANT_RAINFOREST', 'UNDERBRUSH_RAINFOREST'],
        riparianFloor: ['FERNPATCH', 'PLANT_RAINFOREST'],
        stragglers: ['PALM', 'RAINFOREST', 'ACACIA'],
        riparianStragglers: ['PALM', 'MANGROVE'],
        bushes: ['BUSH_GREEN', 'SHRUB_GREEN', 'FORAGE_PAPAYA'],
        flora: ['PLANT_RAINFOREST', 'UNDERBRUSH_RAINFOREST', 'SHRUB_GREEN', 'GRASS_GREEN'],
        wetFlora: ['PLANT_RAINFOREST', 'SHRUB_GREEN', 'GRASS_GREEN'],
        lowRocks: ['ROCK_JUNGLE', 'ROCK_FORMATION1', 'ROCK1'],
        highRocks: ['ROCK_FORMATION1', 'ROCK_FORMATION2', 'ROCK_LIMESTONE'],
        mountains: ['MOUNTAIN_01', 'MOUNTAIN_05'],
        landAnimals: ['WELEF', 'RHINO', 'WMONKEY'],
        apexAnimal: 'LION',
        waterBirds: ['FLAMINGO', 'STORK'],
        raptor: 'HAWKX',
    },

    // 北美温带森林与大平原
    nearctic_temperate: {
        theme: 'nearctic_temperate',
        noSnowGround: false,
        groundTiles: { grass: 'gr2', dry: 'gr3', dirt: 'ds3', forest: 'for', sand: 'bch', water: 'wtr', moatWater: 'wtr' },
        riparianForestIds: [10, 110],
        riparianTrees: ['WILLOW', 'OAK', 'BIRCH_GREEN'],
        midForestIds: [19, 10, 110],
        midTrees: ['PINE', 'OAK', 'BIRCH_GREEN', 'SPRUCE'],
        highForestIds: [19, 131],
        highTrees: ['PINE', 'SPRUCE'],
        forestFloor: ['FERNPATCH', 'UNDERBRUSH', 'STUMP_GENERIC', 'FELLED_GENERIC'],
        riparianFloor: ['FERNPATCH', 'UNDERBRUSH'],
        stragglers: ['PINE', 'OAK', 'BIRCH_GREEN'],
        riparianStragglers: ['WILLOW', 'BIRCH_GREEN'],
        bushes: ['BUSH_GREEN', 'BUSH_TREE_A', 'SHRUB_GREEN', 'FORAGE_BUSH'],
        flora: ['FLOWER', 'BUSH_GREEN', 'SHRUB_GREEN', 'WEED', 'GRASS_GREEN'],
        wetFlora: ['WEED', 'SHRUB_GREEN', 'GRASS_GREEN'],
        lowRocks: ['ROCK1', 'ROCK2', 'ROCK_MOSSY'],
        highRocks: ['ROCK1', 'ROCK2', 'ROCK_LIMESTONE'],
        mountains: ['MOUNTAIN_01', 'MOUNTAIN_02', 'MOUNTAIN_06'],
        landAnimals: ['DEER', 'BOAR', 'HAREA', 'REDFOX'],
        apexAnimal: 'BEAR',
        waterBirds: ['GOOSE'],
        raptor: 'FALCO',
    },

    // 新热带雨林（亚马逊 / 中美洲）
    neotropical_tropical: {
        theme: 'neotropical_tropical',
        noSnowGround: true,
        groundTiles: { grass: 'gr6', dry: 'gr7', dirt: 'ds4', forest: 'fo2', sand: 'bc2', water: 'wt_brown', moatWater: 'wt_brown' },
        riparianForestIds: [55, 56],
        riparianTrees: ['MANGROVE', 'WAX_PALM', 'RAINFOREST'],
        midForestIds: [56, 17],
        midTrees: ['RAINFOREST', 'JUNGLE', 'BRAZILWOOD', 'WAX_PALM'],
        highForestIds: [56, 19],
        highTrees: ['RAINFOREST', 'PINE', 'GREEN_OAK'],
        forestFloor: ['FERNPATCH', 'PLANT_RAINFOREST', 'UNDERBRUSH_RAINFOREST'],
        riparianFloor: ['FERNPATCH', 'PLANT_RAINFOREST'],
        stragglers: ['WAX_PALM', 'BRAZILWOOD', 'RAINFOREST'],
        riparianStragglers: ['WAX_PALM', 'MANGROVE'],
        bushes: ['BUSH_GREEN', 'SHRUB_GREEN', 'FORAGE_PAPAYA', 'FORAGE_PINEAPPLE'],
        flora: ['PLANT_RAINFOREST', 'UNDERBRUSH_RAINFOREST', 'SHRUB_GREEN', 'GRASS_GREEN'],
        wetFlora: ['PLANT_RAINFOREST', 'SHRUB_GREEN', 'GRASS_GREEN'],
        lowRocks: ['ROCK_JUNGLE', 'ROCK1', 'ROCK2'],
        highRocks: ['ROCK_JUNGLE', 'ROCK1', 'ROCK_LIMESTONE'],
        mountains: ['MOUNTAIN_01', 'MOUNTAIN_05'],
        landAnimals: ['DEER', 'TAPIR', 'WMONKEY'],
        apexAnimal: 'JAGUAR',
        waterBirds: ['MACAW', 'FLAMINGO'],
        raptor: 'HAWKX',
    },

    // 南美安第斯温带 / 智利巴塔哥尼亚
    neotropical_temperate: {
        theme: 'neotropical_temperate',
        noSnowGround: true,
        groundTiles: { grass: 'gr2', dry: 'gr7', dirt: 'ds3', forest: 'for', sand: 'bch', water: 'wtr', moatWater: 'wtr' },
        riparianForestIds: [10],
        riparianTrees: ['GREEN_OAK', 'WILLOW'],
        midForestIds: [10, 19],
        midTrees: ['MONKEY_PUZZLE', 'GREEN_OAK', 'ACACIA'],
        highForestIds: [19],
        highTrees: ['MONKEY_PUZZLE', 'DEAD_TREE'],
        forestFloor: ['UNDERBRUSH', 'STUMP_GENERIC', 'FELLED_GENERIC'],
        riparianFloor: ['WEED', 'SHRUB_GREEN'],
        stragglers: ['MONKEY_PUZZLE', 'GREEN_OAK'],
        riparianStragglers: ['WILLOW', 'GREEN_OAK'],
        bushes: ['BUSH_GREEN', 'SHRUB_GREEN', 'FORAGE_BUSH'],
        flora: ['WEED', 'FLOWER', 'SHRUB_GREEN', 'GRASS_GREEN'],
        wetFlora: ['WEED', 'SHRUB_GREEN', 'GRASS_GREEN'],
        lowRocks: ['ROCK1', 'ROCK2'],
        highRocks: ['ROCK1', 'ROCK2', 'ROCK_LIMESTONE'],
        mountains: ['MOUNTAIN_06', 'MOUNTAIN_02', 'MOUNTAIN_01'],
        landAnimals: ['LLAMA', 'DEER', 'HAREA'],
        apexAnimal: 'JAGUAR',
        waterBirds: ['GOOSE'],
        raptor: 'FALCO',
    },

    // 澳大利亚东南温带
    australasian_temperate: {
        theme: 'australasian_temperate',
        noSnowGround: true,
        groundTiles: { grass: 'gr2', dry: 'gr7', dirt: 'ds3', forest: 'for', sand: 'bch', water: 'wtr', moatWater: 'wtr' },
        riparianForestIds: [48],
        riparianTrees: ['ACACIA', 'PALM'],
        midForestIds: [48],
        midTrees: ['ACACIA', 'BUSH_TREE_A'],
        highForestIds: [48],
        highTrees: ['ACACIA', 'BUSH_TREE_A'],
        forestFloor: ['UNDERBRUSH', 'STUMP_GENERIC'],
        riparianFloor: ['WEED', 'SHRUB_GREEN'],
        stragglers: ['ACACIA', 'BUSH_TREE_A'],
        riparianStragglers: ['PALM', 'ACACIA'],
        bushes: ['BUSH_GREEN', 'SHRUB_GREEN', 'FORAGE_BUSH'],
        flora: ['SHRUB_GREEN', 'FLOWER', 'BUSH_GREEN', 'GRASS_GREEN'],
        wetFlora: ['WEED', 'SHRUB_GREEN', 'GRASS_GREEN'],
        lowRocks: ['ROCK1', 'ROCK2'],
        highRocks: ['ROCK1', 'ROCK2', 'ROCK3'],
        mountains: ['MOUNTAIN_01', 'MOUNTAIN_03'],
        landAnimals: ['HAREB', 'DEER'],
        apexAnimal: 'WOLF',
        waterBirds: ['STORK'],
        raptor: 'FALCO',
    },
};

const SALT_FLAT_BOXES = [
    [38.5, 41.5, 88.0, 92.5], [43.5, 47.0, 58.0, 62.0], [33.0, 36.5, 52.0, 58.0],
    [29.0, 32.0, 57.0, 60.0], [33.0, 34.0, 8.0, 10.0], [-24.0, -19.0, -69.0, -66.5],
    [39.0, 42.5, -114.0, -112.0],
];
const MARSH_BOXES = [
    [28.0, 31.5, 111.0, 115.0], [45.0, 48.5, 130.0, 135.0], [21.5, 25.0, 88.0, 92.5],
    [51.0, 53.5, 26.0, 31.0], [-20.0, -16.0, -58.5, -55.0], [5.0, 10.0, 28.0, 33.0],
    [25.0, 29.0, -82.5, -80.0], [58.0, 63.0, 68.0, 82.0],
];
const inBoxes = (lat, lng, boxes) => boxes.some(([s, n, w, e]) => lat >= s && lat <= n && lng >= w && lng <= e);

function selectRegionalPalette(lat, lng, avgElev) {
    if (inBoxes(lat, lng, SALT_FLAT_BOXES)) return REGIONAL_PALETTES.salt_desert;
    if (avgElev < 200 && inBoxes(lat, lng, MARSH_BOXES)) return REGIONAL_PALETTES.palustrine_swamp;
    if (lat >= 26 && lat <= 40 && lng >= 78 && lng <= 104 && avgElev >= 2400) return REGIONAL_PALETTES.tibetan_alpine;
    // 美洲
    if (lng < -30) {
        if (lat >= 25) return REGIONAL_PALETTES.nearctic_temperate;
        if (lat <= -22) return REGIONAL_PALETTES.neotropical_temperate;
        return REGIONAL_PALETTES.neotropical_tropical;
    }
    // 澳洲
    if (lat <= -10 && lng >= 110) return REGIONAL_PALETTES.australasian_temperate;
    // 撒哈拉以南非洲
    if (lat < 16 && lng >= -20 && lng <= 52) {
        if (lat >= -8 && lat <= 8 && lng >= -15 && lng <= 30) return REGIONAL_PALETTES.afrotropical_tropical;
        return REGIONAL_PALETTES.serengeti;
    }
    // 印马热带
    if (Math.abs(lat) < 24.5 && lng >= 70 && lng <= 135) return REGIONAL_PALETTES.tropical_lush;
    // 寒温带泰加林
    if (lat >= 55) return REGIONAL_PALETTES.europe_taiga;
    // 中亚戈壁荒漠（塔里木 / 河西 / 吐鲁番）
    if (lat >= 36 && lat <= 46 && lng >= 54 && lng <= 105 && avgElev < 2000 && lng < 98) return REGIONAL_PALETTES.asia_desert;
    // 伊朗高原 / 扎格罗斯高地
    if (lat >= 28 && lat <= 41 && lng >= 42 && lng <= 68 && avgElev >= 850) return REGIONAL_PALETTES.middle_east_highland;
    // 中东 / 黎凡特内陆与北非热沙漠
    if (lat >= 15 && lat <= 35.5 && lng >= -15 && lng <= 65 && (lng >= 34.5 || lat < 30.5)) return REGIONAL_PALETTES.arid_desert;
    // 地中海夏旱山海
    if (lat >= 28 && lat <= 45 && lng >= -10 && lng <= 40) return REGIONAL_PALETTES.mediterranean;
    // 塞外干草原 / 漠北名山
    if (lat >= 41 && lng >= 75 && lng <= 126 && avgElev >= 500) return REGIONAL_PALETTES.asia_steppe;
    // 东亚湿润 & 华北温带
    if (lng >= 98 && lat >= 24.5 && lat <= 34.2) return REGIONAL_PALETTES.east_asia_lush;
    if (lng >= 100 && lat > 34.2 && lat <= 42.5) return REGIONAL_PALETTES.north_china_temperate;
    // 欧洲温带
    if (lng >= -12 && lng <= 55 && lat >= 42) return REGIONAL_PALETTES.europe_temperate;
    return lng >= 70 ? REGIONAL_PALETTES.east_asia_lush : REGIONAL_PALETTES.europe_temperate;
}

// ── 2. 目标站点解析（支持 evt_* / bf_* / city_*） ──
function resolveTargetSite(targetId) {
    if (targetId.startsWith('evt_')) {
        const txt = fs.readFileSync('src/data/chronicle/ChronicleMainline.generated.ts', 'utf8');
        const pos = txt.indexOf(`"id": "${targetId}"`);
        if (pos >= 0) {
            const chunk = txt.slice(pos, pos + 1600);
            const titleM = /"title":\s*"([^"]+)"/.exec(chunk);
            const latM = /"lat":\s*(-?[\d.]+)/.exec(chunk);
            const lngM = /"lng":\s*(-?[\d.]+)/.exec(chunk);
            if (latM && lngM) {
                return { id: targetId, name: titleM ? titleM[1] : targetId, lat: +latM[1], lng: +lngM[1] };
            }
        }
    }
    const sources = [
        fs.readFileSync('src/data/Battlefields.ts', 'utf8'),
        fs.readFileSync('src/data/cities_v2.ts', 'utf8'),
    ].join('\n');
    const idToken = `id: '${targetId}'`;
    const pos = sources.indexOf(idToken);
    if (pos >= 0) {
        const chunk = sources.slice(pos, pos + 420);
        const nameM = /name:\s*'([^']+)'/.exec(chunk);
        const latM = /lat:\s*(-?[\d.]+)/.exec(chunk);
        const lngM = /lng:\s*(-?[\d.]+)/.exec(chunk);
        const typeM = /type:\s*'(big_city|medium_city|small_city|stockade|pass)'/.exec(chunk);
        if (nameM && latM && lngM) {
            return {
                id: targetId,
                name: nameM[1],
                lat: +latM[1],
                lng: +lngM[1],
                cityType: typeM ? typeM[1] : null,
            };
        }
    }
    const re = new RegExp(`id:\\s*'${targetId}'[\\s\\S]{0,240}?name:\\s*'([^']+)'[\\s\\S]{0,260}?lat:\\s*(-?[\\d.]+),\\s*lng:\\s*(-?[\\d.]+)`);
    const m = re.exec(sources);
    if (!m) throw new Error(`未找到站点 ID: ${targetId}`);
    return { id: targetId, name: m[1], lat: +m[2], lng: +m[3], cityType: null };
}

function findWaterCache(lat0, lng0) {
    const dir = 'scratch/worldcover/site_cache';
    if (!fs.existsSync(dir)) return null;
    let best = null;
    const cosLat = Math.cos((lat0 * Math.PI) / 180);
    for (const f of fs.readdirSync(dir)) {
        const m = /^grid_(-?[\d.]+)_(-?[\d.]+)\.json$/.exec(f);
        if (!m) continue;
        const km = Math.hypot((+m[1] - lat0) * 111.32, (+m[2] - lng0) * 111.32 * cosLat);
        if (km <= 5.5 && (!best || km < best.km)) {
            best = { file: path.join(dir, f), km };
        }
    }
    return best;
}

// ── 3. 数学与噪声工具 ──
function makeRng(seedStr) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seedStr.length; i++) h = Math.imul(h ^ seedStr.charCodeAt(i), 16777619) >>> 0;
    let state = h || 123456789;
    const rnd = () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
    };
    const seedNum = h % 10000000;
    return { rnd, seedNum };
}
function hash2(x, y, salt = 0) {
    let h = (Math.imul(x + 31, 374761393) ^ Math.imul(y + 17, 668265263) ^ Math.imul(salt + 1, 1274126177)) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function smoothstep(a, b, v) {
    const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
}
function vnoise(x, y, salt = 0) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const n00 = hash2(ix, iy, salt), n10 = hash2(ix + 1, iy, salt);
    const n01 = hash2(ix, iy + 1, salt), n11 = hash2(ix + 1, iy + 1, salt);
    return (n00 * (1 - ux) + n10 * ux) * (1 - uy) + (n01 * (1 - ux) + n11 * ux) * uy;
}
function fbm(x, y, salt = 0) {
    return (
        (vnoise(x, y, salt) - 0.5) * 1.0 +
        (vnoise(x * 2.07, y * 2.07, salt + 11) - 0.5) * 0.5 +
        (vnoise(x * 4.13, y * 4.13, salt + 23) - 0.5) * 0.25
    );
}
function webMercPx(lat, lng) {
    const scale = (2 ** Z) * TS;
    const r = (lat * Math.PI) / 180;
    return [
        ((lng + 180) / 360) * scale,
        ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * scale,
    ];
}

// ── 4. 主生成管线 ──
export async function generateBattlefieldFromZ13(targetId, aliasIds = [], opts = {}) {
    const site = resolveTargetSite(targetId);
    const { rnd, seedNum } = makeRng(site.id);
    const idx = tileIndex();
    const cosLat = Math.cos((site.lat * Math.PI) / 180);

    // 4.1 采样 ZOOM 13 平面高程瓦片
    const needTiles = new Set();
    const sampleCoords = new Array(N * N);
    for (let gy = 0; gy < N; gy++) {
        for (let gx = 0; gx < N; gx++) {
            const dEast = (gx - 59.5) * CELL_M;
            const dNorth = (59.5 - gy) * CELL_M;
            const lat = site.lat + dNorth / 111320;
            const lng = site.lng + dEast / (111320 * cosLat);
            const [px, py] = webMercPx(lat, lng);
            sampleCoords[gy * N + gx] = { dEast, dNorth, px, py };
            for (const dx of [0, 1]) for (const dy of [0, 1]) {
                needTiles.add(`${Math.floor((px + dx) / TS)}_${Math.floor((py + dy) / TS)}`);
            }
        }
    }
    const missing = [...needTiles].filter((k) => !idx.has(k));
    if (missing.length > 0) {
        throw new Error(`${site.id} (${site.name}) 缺少本地 ZOOM 13 瓦片: ${missing.join(', ')}`);
    }

    const tilePixels = new Map();
    for (const key of needTiles) {
        const { data } = await sharp(idx.get(key)).raw().toBuffer({ resolveWithObject: true });
        tilePixels.set(key, data);
    }
    const demAtPx = (gxPx, gyPx) => {
        const tx = Math.floor(gxPx / TS), ty = Math.floor(gyPx / TS);
        const data = tilePixels.get(`${tx}_${ty}`);
        if (!data) return 0;
        const ix = Math.max(0, Math.min(TS - 1, gxPx - tx * TS));
        const iy = Math.max(0, Math.min(TS - 1, gyPx - ty * TS));
        const o = (iy * TS + ix) * 3;
        return data[o] * 256 + data[o + 1] + data[o + 2] / 256 - 32768;
    };

    const H = new Float64Array(N * N);
    let hMin = Infinity, hMax = -Infinity, hSum = 0;
    for (let i = 0; i < N * N; i++) {
        const { px, py } = sampleCoords[i];
        const x0 = Math.floor(px - 0.5), y0 = Math.floor(py - 0.5);
        const fx = px - 0.5 - x0, fy = py - 0.5 - y0;
        const h =
            (demAtPx(x0, y0) * (1 - fx) + demAtPx(x0 + 1, y0) * fx) * (1 - fy) +
            (demAtPx(x0, y0 + 1) * (1 - fx) + demAtPx(x0 + 1, y0 + 1) * fx) * fy;
        H[i] = h;
        hSum += h;
        if (h < hMin) hMin = h;
        if (h > hMax) hMax = h;
    }
    const avgElev = hSum / (N * N);

    // 4.2 水体提取、河道窄断口修补与 <= 22.5% 水域上限收拢
    // 🔴 注意：约旦裂谷（阿音贾鲁特 -106m）、吐鲁番盆地（-154m）、里海低地（-28m）均为海平面以下的干旱内陆盆地；
    //    Terrarium 真实海面高程恒在 [-2.5m, +0.45m] 附近，严禁把 H < -3m 的内陆负海拔盆地误判为海洋！
    const wcHit = findWaterCache(site.lat, site.lng);
    const wcRaw = wcHit ? JSON.parse(fs.readFileSync(wcHit.file, 'utf8')).waterGrid : null;
    const isInlandDepression = hMax < -3.0 || hMin < -12.0;
    const isWater = new Uint8Array(N * N);
    let seaElevCells = 0;
    for (let gy = 0; gy < N; gy++) {
        for (let gx = 0; gx < N; gx++) {
            const idx = gy * N + gx;
            if (!isInlandDepression && H[idx] >= -2.5 && H[idx] <= 0.25) seaElevCells++;
            if (wcRaw) {
                const { dEast, dNorth } = sampleCoords[idx];
                const u = Math.round(-(dEast + dNorth) * Math.SQRT2 / 50 + 59.5);
                const v = Math.round((dEast - dNorth) * Math.SQRT2 / 50 + 59.5);
                if (u >= 0 && u < N && v >= 0 && v < N && wcRaw[v * N + u]) {
                    isWater[idx] = 1;
                } else if (!isInlandDepression && H[idx] >= -2.5 && H[idx] <= -0.3) {
                    isWater[idx] = 1;
                }
            } else if (!isInlandDepression && H[idx] >= -2.5 && H[idx] <= 0.0) {
                isWater[idx] = 1;
            }
        }
    }

    // 可选：按史实古河道走向叠加（如长平丹水 --river=ns：北偏西→南偏东的南北向谷地河道，避免现代卫星因水库干涸漏河）
    if (opts.riverMode === 'ns') {
        for (let gy = 0; gy < N; gy++) {
            const t = gy / (N - 1);
            // 北偏西(54) → 南偏东(67)，叠加自然低频河曲，完全契合高平丹水 NNW→SSE 南北走向
            const centerX = 54 + t * 13 + Math.sin(t * Math.PI * 2.1 + 0.4) * 5.2 + Math.sin(t * Math.PI * 4.7) * 1.8;
            const halfW = 2.6 + Math.sin(t * Math.PI * 3.3 + 0.9) * 0.75;
            for (let gx = 0; gx < N; gx++) {
                const warp = fbm(gx * 0.14, gy * 0.14, 733) * 0.9;
                if (Math.abs(gx - centerX) <= halfW + warp) {
                    isWater[gy * N + gx] = 1;
                }
            }
        }
    }

    const isCoastalSea = !opts.riverMode && !isInlandDepression && hMin >= -8.0 && hMin <= 1.5 && seaElevCells >= 180;
    const floorRefM = isCoastalSea ? Math.max(0, hMin) : hMin;
    const reliefM = Math.max(0, hMax - floorRefM);
    if (isCoastalSea) {
        // 滨海图：WorldCover 缓存为 45° 旋转网格，四角外海可能超出缓存框而 Terrarium 海面高程恰为 0m；
        // 从已知海格沿 H <= 0.45m 连通洪水填充，还原完整无切角的真实海湾水面。
        const seaQ = [];
        for (let i = 0; i < N * N; i++) {
            if (isWater[i] && H[i] <= 1.8) seaQ.push(i);
        }
        for (let head = 0; head < seaQ.length; head++) {
            const cur = seaQ[head];
            const cx = cur % N, cy = (cur / N) | 0;
            for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
                const nx = cx + dx, ny = cy + dy;
                if (nx < 0 || nx >= N || ny < 0 || ny >= N) continue;
                const ni = ny * N + nx;
                if (!isWater[ni] && H[ni] <= 0.45) {
                    isWater[ni] = 1;
                    seaQ.push(ni);
                }
            }
        }
    } else {
        // 内陆河流：修补 1~3 格桥梁断口
        for (let pass = 0; pass < 2; pass++) {
            const nextW = new Uint8Array(isWater);
            for (let gy = 2; gy < N - 2; gy++) {
                for (let gx = 2; gx < N - 2; gx++) {
                    const idx = gy * N + gx;
                    if (isWater[idx] || H[idx] > hMin + 28) continue;
                    let wNear = 0;
                    for (let dy = -2; dy <= 2; dy++) {
                        for (let dx = -2; dx <= 2; dx++) {
                            if (dx === 0 && dy === 0) continue;
                            if (isWater[(gy + dy) * N + (gx + dx)]) wNear++;
                        }
                    }
                    if (wNear >= 7) nextW[idx] = 1;
                }
            }
            isWater.set(nextW);
        }
    }

    // 若水体占比超过 MAX_WATER_RATIO（如海湾占 35%），从近岸向深水收拢，保持自然海岸弧线且留足陆地战场
    const maxWaterCells = Math.floor(N * N * MAX_WATER_RATIO);
    let curWaterCount = 0;
    for (let i = 0; i < N * N; i++) if (isWater[i]) curWaterCount++;
    if (curWaterCount > maxWaterCells) {
        const distToLand = new Float32Array(N * N).fill(999);
        const q = [];
        for (let i = 0; i < N * N; i++) {
            if (!isWater[i]) { distToLand[i] = 0; q.push(i); }
        }
        for (let head = 0; head < q.length; head++) {
            const cur = q[head];
            const cx = cur % N, cy = (cur / N) | 0;
            const cd = distToLand[cur];
            for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
                const nx = cx + dx, ny = cy + dy;
                if (nx < 0 || nx >= N || ny < 0 || ny >= N) continue;
                const nd = cd + (dx !== 0 && dy !== 0 ? 1.414 : 1);
                if (nd < distToLand[ny * N + nx]) {
                    distToLand[ny * N + nx] = nd;
                    q.push(ny * N + nx);
                }
            }
        }
        const waterList = [];
        for (let gy = 0; gy < N; gy++) {
            for (let gx = 0; gx < N; gx++) {
                const idx = gy * N + gx;
                if (!isWater[idx]) continue;
                const coastWarp = fbm(gx * 0.10, gy * 0.10, 409) * 1.1;
                waterList.push({ idx, score: distToLand[idx] + coastWarp - H[idx] * 0.08 });
            }
        }
        waterList.sort((a, b) => a.score - b.score);
        const toDry = curWaterCount - maxWaterCells;
        for (let k = 0; k < toDry; k++) {
            isWater[waterList[k].idx] = 0;
        }
    }

    // 清除面积 < 20 格的孤立碎水洼与单格毛刺（避免 blur 后低于水面阈值 0.42 却触发岸沙 sb > 0.18 形成旱地孤立沙斑）
    {
        const visited = new Uint8Array(N * N);
        for (let i = 0; i < N * N; i++) {
            if (!isWater[i] || visited[i]) continue;
            const comp = [i];
            visited[i] = 1;
            for (let head = 0; head < comp.length; head++) {
                const cur = comp[head];
                const cx = cur % N, cy = (cur / N) | 0;
                for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
                    const nx = cx + dx, ny = cy + dy;
                    if (nx < 0 || nx >= N || ny < 0 || ny >= N) continue;
                    const ni = ny * N + nx;
                    if (isWater[ni] && !visited[ni]) {
                        visited[ni] = 1;
                        comp.push(ni);
                    }
                }
            }
            if (comp.length < 20) {
                for (const ci of comp) isWater[ci] = 0;
            }
        }
        // 剥除三面皆陆的单格细刺
        for (let gy = 1; gy < N - 1; gy++) {
            for (let gx = 1; gx < N - 1; gx++) {
                const idx = gy * N + gx;
                if (!isWater[idx]) continue;
                const wNbr = isWater[idx - 1] + isWater[idx + 1] + isWater[idx - N] + isWater[idx + N];
                if (wNbr <= 1) isWater[idx] = 0;
            }
        }
    }
    curWaterCount = 0;
    for (let i = 0; i < N * N; i++) if (isWater[i]) curWaterCount++;

    const waterVariant = curWaterCount < 30 ? 'none' : (isCoastalSea ? 'sea' : 'river');
    const basePalette = selectRegionalPalette(site.lat, site.lng, avgElev);
    const palette = opts.cleanRiver
        ? { ...basePalette, groundTiles: { ...basePalette.groundTiles, water: 'river_clean_green', moatWater: 'river_clean_green' } }
        : basePalette;

    // 计算陆地到水体的最近距离 & 水体内部离岸深度距离
    const distToWater = new Float32Array(N * N).fill(999);
    const bfs = [];
    for (let i = 0; i < N * N; i++) {
        if (isWater[i]) { distToWater[i] = 0; bfs.push(i); }
    }
    for (let head = 0; head < bfs.length; head++) {
        const cur = bfs[head];
        const cx = cur % N, cy = (cur / N) | 0;
        const cd = distToWater[cur];
        if (cd > 20) continue;
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            const nx = cx + dx, ny = cy + dy;
            if (nx < 0 || nx >= N || ny < 0 || ny >= N) continue;
            const nd = cd + (dx !== 0 && dy !== 0 ? 1.414 : 1);
            if (nd < distToWater[ny * N + nx]) {
                distToWater[ny * N + nx] = nd;
                bfs.push(ny * N + nx);
            }
        }
    }

    const waterDepthDist = new Float32Array(N * N).fill(0);
    for (let gy = 0; gy < N; gy++) {
        for (let gx = 0; gx < N; gx++) {
            const idx = gy * N + gx;
            if (!isWater[idx]) continue;
            let minLand = 99;
            for (let dy = -5; dy <= 5; dy++) {
                for (let dx = -5; dx <= 5; dx++) {
                    const nx = gx + dx, ny = gy + dy;
                    if (nx < 0 || nx >= N || ny < 0 || ny >= N) continue;
                    if (!isWater[ny * N + nx]) {
                        const d = Math.hypot(dx, dy);
                        if (d < minLand) minLand = d;
                    }
                }
            }
            waterDepthDist[idx] = minLand;
        }
    }

    // ── 4.3 构建 0–16 级立体高地（Z13 分阶台地山脉 + 同海拔带随机多样化 DE 高地团块） ──
    const baseFloorM = floorRefM + Math.min(16, reliefM * 0.05);
    const targetMacroTop = reliefM >= 500 ? 13.0
        : reliefM >= 260 ? 11.2
        : reliefM >= 140 ? 9.2
        : reliefM >= 70 ? 6.8
        : 3.2;

    const settlementProtectR = site.cityType === 'big_city'
        ? 17.0
        : site.cityType === 'medium_city'
            ? 15.0
            : site.cityType === 'small_city' || site.cityType === 'pass'
                ? 14.0
                : site.cityType === 'stockade'
                    ? 12.0
                    : 0;
    const protectZones = settlementProtectR > 0
        ? [{ gx: 59.5, gy: 59.5, r: settlementProtectR }]
        : [
            { gx: 34, gy: 52, r: 5.5 },
            { gx: 68, gy: 60, r: 5.5 },
        ];
    // 平原缓冲小些（紧凑起丘）、丘陵中等、山地缓冲更大（给高山留足山脚缓升过渡带）
    const protectInnerMul = reliefM < 70 ? 0.85 : reliefM < 180 ? 0.75 : 0.65;
    const protectOuterMul = reliefM < 70 ? 1.18 : reliefM < 180 ? 1.40 : 1.75;
    const protectWeightAt = (gx, gy) => {
        let w = 1.0;
        for (const pz of protectZones) {
            const d = Math.hypot(gx - pz.gx, gy - pz.gy);
            w = Math.min(w, smoothstep(pz.r * protectInnerMul, pz.r * protectOuterMul, d));
        }
        return w;
    };

    // 92 组全图高低不等随机分布的平顶高台、弯曲短脊与山间凹鞍（平原坡缓幅小、山地缓冲更宽且高低落差更大）
    const localHills = [];
    const isPlainTerrain = reliefM < 70;
    const isMountainTerrain = reliefM >= 180;
    for (let k = 0; k < 92; k++) {
        const cx = 6 + rnd() * (N - 12);
        const cy = 6 + rnd() * (N - 12);
        const ci = Math.round(cy) * N + Math.round(cx);
        if (distToWater[ci] < 3.2) continue;
        const relH = Math.max(0, H[ci] - baseFloorM) / Math.max(1, hMax - baseFloorM);
        const isLowlandBand = relH < 0.18;
        const isSaddle = !isLowlandBand && k % 5 === 4;
        const angle = rnd() * Math.PI;
        const shapeKind = k % 3;
        const sizeMul = isPlainTerrain ? 0.85 : isMountainTerrain ? 1.20 : 1.0;
        const len = (shapeKind === 0 ? (3.0 + rnd() * 3.6) : (4.8 + rnd() * 6.8)) * sizeMul;
        const wid = (shapeKind === 0 ? (2.6 + rnd() * 3.2) : (2.2 + rnd() * 3.6)) * sizeMul;
        const asym = 0.65 + rnd() * 0.70;
        const amp = isSaddle
            ? -(1.5 + rnd() * (isMountainTerrain ? 2.2 : 1.4))
            : isLowlandBand
                ? Math.round(1.0 + rnd() * (isPlainTerrain ? 2.0 : 2.8))
                : Math.round(1.5 + rnd() * (isMountainTerrain ? 4.2 : 2.6));
        // 平原小高地坡窄顶稍平，山地缓冲更宽（平顶比更小，斜坡过渡更舒展）
        const flatTop = isMountainTerrain ? (0.32 + rnd() * 0.24) : (0.44 + rnd() * 0.26);
        localHills.push({ cx, cy, cosA: Math.cos(angle), sinA: Math.sin(angle), len, wid, asym, amp, flatTop });
    }

    function sampleLocalHills(gx, gy) {
        let posBoost = 0, negDip = 0;
        const warpX = gx + fbm(gx * 0.16, gy * 0.16, 71) * 1.8;
        const warpY = gy + fbm(gx * 0.16, gy * 0.16, 89) * 1.8;
        for (const h of localHills) {
            const dx = warpX - h.cx, dy = warpY - h.cy;
            if (Math.abs(dx) > h.len * 2.0 && Math.abs(dy) > h.len * 2.0) continue;
            const u = (dx * h.cosA + dy * h.sinA) / h.len;
            const vRaw = -dx * h.sinA + dy * h.cosA;
            const wSide = vRaw >= 0 ? h.wid * h.asym : h.wid / h.asym;
            const d = Math.hypot(u, vRaw / wSide);
            if (d >= 1.0) continue;
            const profile = d <= h.flatTop ? 1.0 : 1.0 - smoothstep(h.flatTop, 1.0, d);
            if (h.amp >= 0) posBoost = Math.max(posBoost, h.amp * profile);
            else negDip = Math.min(negDip, h.amp * profile);
        }
        return posBoost + negDip;
    }

    function terracedMacroElev(rawNorm, gx, gy) {
        const warp = fbm(gx * 0.09, gy * 0.09, 211) * 0.075;
        const t = Math.max(0, Math.min(1, rawNorm + warp)) * targetMacroTop;
        const stepUnit = 2.4;
        const k = Math.floor(t / stepUnit);
        const f = (t - k * stepUnit) / stepUnit;
        const sharpRamp = smoothstep(0.50, 0.90, f);
        return (k + sharpRamp) * stepUnit;
    }

    // 从 Z13 高程自动寻找安全画幅 [18..102] 内的最高真实山峰锚点（最多 2 座且相距 >= 36 格）
    const summitAnchors = [];
    const peakCenterClearR = settlementProtectR > 0 ? settlementProtectR + 9.0 : 0;
    if (reliefM >= 140) {
        const rawPeaks = [];
        for (let gy = 18; gy <= N - 18; gy += 2) {
            for (let gx = 18; gx <= N - 18; gx += 2) {
                if (distToWater[gy * N + gx] < 10) continue;
                if (peakCenterClearR > 0 && Math.hypot(gx - 59.5, gy - 59.5) < peakCenterClearR) continue;
                rawPeaks.push({ gx, gy, h: H[gy * N + gx] });
            }
        }
        rawPeaks.sort((a, b) => b.h - a.h);
        for (const pk of rawPeaks) {
            if (summitAnchors.length >= 2) break;
            if ((pk.h - baseFloorM) / Math.max(1, hMax - baseFloorM) < 0.58) break;
            if (summitAnchors.some((s) => Math.hypot(s.cx - pk.gx, s.cy - pk.gy) < 36)) continue;
            const topH = summitAnchors.length === 0
                ? Math.min(15.5, targetMacroTop + 3.2)
                : Math.min(14.5, targetMacroTop + 2.2);
            summitAnchors.push({ cx: pk.gx, cy: pk.gy, rx: 14.0, ry: 12.0, topH });
        }
    }

    const sElev = new Float32Array(N * N);
    for (let gy = 0; gy < N; gy++) {
        for (let gx = 0; gx < N; gx++) {
            const idx = gy * N + gx;
            if (isWater[idx]) { sElev[idx] = 0; continue; }
            const shoreFade = smoothstep(1.4, 4.8, distToWater[idx]);
            const pw = protectWeightAt(gx, gy);

            const aboveBase = Math.max(0, H[idx] - baseFloorM);
            const macroNorm = aboveBase / Math.max(1, hMax - baseFloorM);
            const macroTerrace = terracedMacroElev(macroNorm, gx, gy);
            const clumpElev = sampleLocalHills(gx, gy);

            let summitBoost = 0;
            for (const sa of summitAnchors) {
                const d = Math.hypot((gx - sa.cx) / sa.rx, (gy - sa.cy) / sa.ry);
                if (d < 1.0) {
                    const p = d <= 0.28 ? 1.0 : 1.0 - smoothstep(0.28, 1.0, d);
                    summitBoost = Math.max(summitBoost, sa.topH * p);
                }
            }

            let rawE = Math.max(macroTerrace + clumpElev * pw, summitBoost) * shoreFade;
            if (macroTerrace < 0.25 && clumpElev < 0.45) rawE = 0;
            sElev[idx] = Math.max(0, Math.min(MAX_ELEV, Math.round(rawE)));
        }
    }

    // DE 梯级平滑约束：相邻格落差 <= 1 级（清晰的 360° 折面明暗斜坡，背面零折叠破面）
    for (let pass = 0; pass < 20; pass++) {
        for (let gy = 1; gy < N - 1; gy++) {
            for (let gx = 1; gx < N - 1; gx++) {
                const idx = gy * N + gx;
                if (isWater[idx]) { sElev[idx] = 0; continue; }
                const minNbr = Math.min(
                    sElev[gy * N + (gx - 1)],
                    sElev[gy * N + (gx + 1)],
                    sElev[(gy - 1) * N + gx],
                    sElev[(gy + 1) * N + gx],
                );
                if (sElev[idx] > minNbr + 1) sElev[idx] = minNbr + 1;
            }
        }
    }

    // ── 4.4 DE 山贴图仅放置在真正的高山峰顶（elev >= 9.5）作「山峰冠冕」 ──
    const customMountains = [];
    summitAnchors.forEach((sa, i) => {
        const actualPeakE = sElev[sa.cy * N + sa.cx];
        if (actualPeakE >= 9.5) {
            customMountains.push({
                gx: sa.cx,
                gy: sa.cy,
                scale: i === 0 ? 1.06 : 0.96,
                flip: i % 2 === 1,
                asset: palette.mountains[i % palette.mountains.length],
            });
        }
    });

    // ── 4.5 按 DE 地域元素组合铺设地表材质与自然/水生/动物精灵 ──
    const sTerrain = new Int16Array(N * N);
    const sLayer = new Int16Array(N * N).fill(-1);
    const objects = [];

    const slopeAt = (gx, gy) => {
        const x0 = Math.max(0, gx - 1), x1 = Math.min(N - 1, gx + 1);
        const y0 = Math.max(0, gy - 1), y1 = Math.min(N - 1, gy + 1);
        return Math.hypot((sElev[gy * N + x1] - sElev[gy * N + x0]) * 0.5, (sElev[y1 * N + gx] - sElev[y0 * N + gx]) * 0.5);
    };
    const pushObj = (name, gx, gy, extra = {}) => {
        objects.push({ name, x: gy + 0.5, y: gx + 0.5, cell: gx * N + gy, ...extra });
    };

    for (let gy = 0; gy < N; gy++) {
        for (let gx = 0; gx < N; gx++) {
            const idx = gy * N + gx;
            const e = sElev[idx];
            const dw = distToWater[idx];
            const sl = slopeAt(gx, gy);
            const nForestPatch = fbm(gx * 0.085, gy * 0.085, 501);
            const nPatch2 = fbm(gx * 0.16, gy * 0.16, 617);
            const hRand = hash2(gx, gy, 991);

            // ① 水体：区分海洋（1 浅海 + 15 深海 + 海礁/海洋鱼豚海龟）与内陆河流（1 浅滩 + 23 河心 + 淡水鱼鳖睡莲芦苇）
            if (isWater[idx]) {
                const wd = waterDepthDist[idx];
                if (waterVariant === 'sea') {
                    sTerrain[idx] = wd < 2.2 ? 1 : 15;
                    if (gx > 4 && gx < N - 4 && gy > 4 && gy < N - 4) {
                        if (wd >= 2.8 && hRand < 0.018) {
                            const seaFish = ['FISHS', 'SNAPPER_FISH', 'TUNA_FISH', 'DORADO_FISH', 'MARLIN_FISH'];
                            pushObj(seaFish[(gx + gy) % seaFish.length], gx, gy);
                        } else if (wd >= 4.2 && hRand > 0.996) {
                            pushObj('DOLPHIN', gx, gy);
                        } else if (wd >= 1.5 && wd < 2.8 && Math.abs(site.lat) < 42 && hRand > 0.988) {
                            pushObj('TURTLES', gx, gy);
                        } else if (wd >= 1.2 && wd < 2.4 && hRand < 0.014) {
                            pushObj((gx + gy) % 2 === 0 ? 'ROCK_SEA1' : 'ROCK_SEA2', gx, gy);
                        }
                    }
                } else {
                    const isFordZone = Math.abs(gy - 54) < 5.0 || wd < 1.65;
                    sTerrain[idx] = isFordZone ? 1 : 23;
                    if (gx > 4 && gx < N - 4 && gy > 4 && gy < N - 4) {
                        if (wd >= 1.8 && hRand < 0.024) {
                            const riverFish = ['FISHS', 'PERCH_FISH', 'SALMON_FISH', 'SNAPPER_FISH'];
                            pushObj(riverFish[(gx + gy) % riverFish.length], gx, gy);
                        } else if (wd >= 1.1 && wd < 2.1 && Math.abs(site.lat) < 42 && hRand > 0.986) {
                            pushObj('TURTLES', gx, gy);
                        } else if (wd < 1.45 && nPatch2 > 0.16 && hRand < 0.14) {
                            pushObj(hRand < 0.05 ? 'WATER_LILY' : 'REEDS', gx, gy);
                        }
                    }
                }
                continue;
            }

            // ② 海岸沙滩/砾石滩与河岸芦苇湿滩
            if (dw < (waterVariant === 'sea' ? 1.85 : 1.75) + nPatch2 * 0.55) {
                if (waterVariant !== 'sea' && nPatch2 > 0.22) {
                    sTerrain[idx] = 92; // Reed Bed
                    if (hRand < 0.28) pushObj('REEDS', gx, gy);
                } else {
                    sTerrain[idx] = dw < 1.3 ? 108 : 2;
                    if (hRand < 0.008) {
                        const shoreRock = palette.lowRocks[palette.lowRocks.length - 1];
                        pushObj(shoreRock, gx, gy);
                    } else if (waterVariant === 'sea' && nPatch2 > 0.26 && hRand > 0.92) {
                        pushObj('REEDS', gx, gy);
                    }
                }
                continue;
            }

            // ③ 高地陡坡与高山岩脊（严守 6.8 格山峰净空，杜绝「石头上山」）
            const nearSummitPeak = customMountains.some((m) => Math.hypot(gx - m.gx, gy - m.gy) < 6.8);
            if (sl >= 0.48 || (e >= 9 && nForestPatch < 0.10)) {
                sTerrain[idx] = 40;
                sLayer[idx] = 40;
                if (!nearSummitPeak && gx > 3 && gx < N - 3 && gy > 3 && gy < N - 3 && protectWeightAt(gx, gy) > 0.6) {
                    if (hRand < 0.009) {
                        const rockList = e >= 8 ? palette.highRocks : palette.lowRocks;
                        pushObj(rockList[(gx * 7 + gy * 3) % rockList.length], gx, gy);
                    } else if (sl >= 0.72 && hRand > 0.9975) {
                        pushObj('MINE_STONE', gx, gy);
                    } else if (e >= 10 && hRand > 0.985 && hRand <= 0.9975) {
                        pushObj('DEAD_TREE', gx, gy);
                    }
                }
                continue;
            }

            // ④ 地域匹配的成片森林带（按滨水 / 山腰 / 高山垂直分带）
            const inMainCenter = Math.hypot(gx - 52, (gy - 58) * 1.1) < 11;
            const forestScore = nForestPatch + (e >= 2 && e <= 12 ? 0.11 : -0.05);
            if (!nearSummitPeak && !inMainCenter && protectWeightAt(gx, gy) > 0.75 && forestScore > 0.14) {
                if (dw < 9.0 && e <= 3) {
                    const fIds = palette.riparianForestIds;
                    sTerrain[idx] = fIds[(gx + gy) % fIds.length];
                    if (hRand < 0.58) {
                        const tPool = palette.riparianTrees;
                        pushObj(tPool[(gx * 3 + gy * 5) % tPool.length], gx, gy, { riparian: true });
                    } else if (hRand < 0.66) {
                        const flPool = palette.riparianFloor;
                        pushObj(flPool[(gx + gy) % flPool.length], gx, gy);
                    }
                } else if (e >= 7.5) {
                    const fIds = palette.highForestIds;
                    sTerrain[idx] = fIds[(gx + gy) % fIds.length];
                    if (hRand < 0.60) {
                        const tPool = palette.highTrees;
                        pushObj(tPool[(gx * 3 + gy) % tPool.length], gx, gy);
                    } else if (hRand < 0.68) {
                        const flPool = palette.forestFloor;
                        pushObj(flPool[(gx + gy * 3) % flPool.length], gx, gy);
                    }
                } else {
                    const fIds = palette.midForestIds;
                    sTerrain[idx] = fIds[(gx + gy) % fIds.length];
                    if (hRand < 0.60) {
                        const tPool = palette.midTrees;
                        pushObj(tPool[(gx * 5 + gy * 3) % tPool.length], gx, gy);
                    } else if (hRand < 0.68) {
                        const flPool = palette.forestFloor;
                        pushObj(flPool[(gx + gy * 7) % flPool.length], gx, gy);
                    }
                }
                continue;
            }

            // ⑤ 开阔原野草地、干草与地域匹配的花灌碎石（绝不散撒 DECAL_PATH_* 十字路贴花！）
            if (e >= 4 && nPatch2 < 0.04) {
                sTerrain[idx] = 100; // Dry Grass
            } else if (nPatch2 < -0.30) {
                sTerrain[idx] = 3;   // Dirt 3
                sLayer[idx] = 3;
            } else {
                sTerrain[idx] = palette.groundTiles.grass === 'gr7'
                    ? (nPatch2 > 0.22 ? 12 : 100)
                    : (e >= 2 && nPatch2 > 0.16 ? 100 : 12);
            }

            if (!nearSummitPeak && gx > 4 && gx < N - 4 && gy > 4 && gy < N - 4 && protectWeightAt(gx, gy) > 0.45) {
                if (!inMainCenter && hRand < 0.014) {
                    const strag = dw < 10 ? palette.riparianStragglers : palette.stragglers;
                    pushObj(strag[(gx + gy) % strag.length], gx, gy, { riparian: dw < 10 });
                } else if (hRand >= 0.014 && hRand < 0.040) {
                    const bPool = palette.bushes;
                    pushObj(bPool[(gx * 11 + gy * 3) % bPool.length], gx, gy);
                } else if (hRand >= 0.040 && hRand < 0.075) {
                    const flPool = dw < 5.5 ? palette.wetFlora : palette.flora;
                    pushObj(flPool[(gx * 7 + gy * 13) % flPool.length], gx, gy);
                } else if (e >= 3 && hRand >= 0.075 && hRand < 0.077) {
                    const rPool = palette.lowRocks;
                    pushObj(rPool[(gx + gy * 5) % rPool.length], gx, gy);
                }
            }
        }
    }

    // ── 4.6 按地域布置原生陆生动物与成群水鸟/猛禽 ──
    const findDryLandSpot = (prefX, prefY) => {
        for (let r = 0; r <= 18; r += 2) {
            for (const [dx, dy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, -r]]) {
                const gx = Math.min(N - 5, Math.max(5, Math.round(prefX + dx)));
                const gy = Math.min(N - 5, Math.max(5, Math.round(prefY + dy)));
                if (!isWater[gy * N + gx] && distToWater[gy * N + gx] >= 2) return [gx, gy];
            }
        }
        return null;
    };

    const pAnim = palette.landAnimals;
    const herd1 = findDryLandSpot(44, 24);
    if (herd1 && pAnim[0]) {
        for (const [ox, oy] of [[0, 0], [1, 2], [-1, 2], [2, 1]]) {
            const sp = findDryLandSpot(herd1[0] + ox, herd1[1] + oy);
            if (sp) pushObj(pAnim[0], sp[0], sp[1]);
        }
    }
    const herd2 = findDryLandSpot(64, 86);
    if (herd2 && pAnim[1]) {
        for (const [ox, oy] of [[0, 0], [2, 1], [-1, 2]]) {
            const sp = findDryLandSpot(herd2[0] + ox, herd2[1] + oy);
            if (sp) pushObj(pAnim[1], sp[0], sp[1]);
        }
    }
    for (let i = 2; i < pAnim.length; i++) {
        const sp = findDryLandSpot(38 + i * 11, 36 + i * 12);
        if (sp) pushObj(pAnim[i], sp[0], sp[1]);
    }
    if (palette.apexAnimal && summitAnchors[0]) {
        const sp = findDryLandSpot(summitAnchors[0].cx - 8, summitAnchors[0].cy - 8);
        if (sp) pushObj(palette.apexAnimal, sp[0], sp[1]);
    }
    if (palette.waterBirds.length > 0) {
        palette.waterBirds.forEach((bird, bi) => {
            const base = findDryLandSpot(28 + bi * 12, 34 + bi * 38);
            if (base) {
                for (let k = 0; k < 4; k++) pushObj(bird, base[0] + (k % 2), base[1] + k);
            }
        });
    }
    if (palette.raptor && summitAnchors.length > 0) {
        for (const sa of summitAnchors) pushObj(palette.raptor, sa.cx - 2, sa.cy - 2);
    }

    // ── 4.7 转置前存储格式输出 ──
    const outTerrain = new Array(N * N);
    const outLayer = new Array(N * N);
    const outElev = new Array(N * N);
    for (let gy = 0; gy < N; gy++) {
        for (let gx = 0; gx < N; gx++) {
            const srcIdx = gy * N + gx;
            const dstIdx = gx * N + gy;
            outTerrain[dstIdx] = sTerrain[srcIdx];
            outLayer[dstIdx] = sLayer[srcIdx];
            outElev[dstIdx] = sElev[srcIdx];
        }
    }

    const waterCells = outTerrain.filter((t) => t === 1 || t === 15 || t === 23).length;
    let maxGridElev = 0;
    for (const v of outElev) if (v > maxGridElev) maxGridElev = v;

    const allOutIds = [site.id, ...aliasIds.filter(Boolean)];
    for (const outId of allOutIds) {
        const mapJson = {
            header: {
                formatVersion: 1,
                script: 'Zoom13AutoIsometricGenerator',
                seed: seedNum,
                theme: palette.theme,
                size: N,
                usedSkeleton: true,
                fixedOrientation: true,
                preserveElev: true,
                z13AutoGenerated: true,
                noSnowGround: palette.noSnowGround,
                bakedRiverBanks: waterVariant === 'river',
                waterVariant,
                groundTiles: palette.groundTiles,
                customMountains,
                skeleton: {
                    siteId: outId,
                    name: site.name,
                    lat: site.lat,
                    lng: site.lng,
                    zoom: Z,
                    water: wcHit ? path.basename(wcHit.file) : (waterVariant === 'sea' ? 'dem_sea' : 'none'),
                    hmin: Math.round(hMin),
                    hmax: Math.round(hMax),
                    maxTacElev: maxGridElev,
                },
            },
            source: `由战略地图 ZOOM ${Z} 平面高程瓦片（${Math.round(hMin)}~${Math.round(hMax)}m）与水体数据自动生成的 DE 斜 45° 等轴测战场（${site.name} ${outId}，0~${maxGridElev} 级高地 + ${customMountains.length} 座山峰冠冕 + DE ${palette.theme} 地域元素组合）`,
            width: N,
            height: N,
            terrain: outTerrain,
            layer: outLayer,
            elev: outElev,
            objects,
        };
        const outPath = path.join('public/battlefields', `site_${outId}.json`);
        fs.mkdirSync(path.dirname(outPath), { recursive: true });
        fs.writeFileSync(outPath, `${JSON.stringify(mapJson)}\n`);
        console.log(`✅ 已生成 ${outPath} (${site.name})`);
    }

    const uniqueAssets = new Set(objects.map((o) => o.name));
    console.log(`   地域主题：${palette.theme}`);
    console.log(`   真实 Z13 海拔：${Math.round(hMin)}m ~ ${Math.round(hMax)}m（高差 ${Math.round(reliefM)}m）`);
    console.log(`   战术高地范围：0 ~ ${maxGridElev} 级（每级 24px，最高抬升 ${Math.round(maxGridElev * 24)}px）`);
    console.log(`   水体类型与占比：${waterVariant} ｜ ${waterCells} 格 (${((waterCells / (N * N)) * 100).toFixed(1)}%)`);
    console.log(`   山峰冠冕（MOUNTAIN_*）：${customMountains.length} 座 -> ${JSON.stringify(customMountains)}`);
    console.log(`   摆放 DE 生态物件：${objects.length} 个（${uniqueAssets.size} 种地域匹配素材）`);
}

if (import.meta.url.endsWith(path.basename(process.argv[1]))) {
    const args = process.argv.slice(2);
    const target = args.find((a) => !a.startsWith('--'));
    const aliasArg = args.find((a) => a.startsWith('--alias='));
    const riverArg = args.find((a) => a.startsWith('--river='));
    const cleanRiver = args.includes('--clean-river');
    const aliases = aliasArg ? aliasArg.slice('--alias='.length).split(',').filter(Boolean) : [];
    const riverMode = riverArg ? riverArg.slice('--river='.length) : null;
    if (!target) {
        console.error('用法: node tools/bake-z13-battlefield.mjs <evt_id|bf_id|city_id> [--alias=id1,id2] [--river=ns] [--clean-river]');
        process.exit(1);
    }
    await generateBattlefieldFromZ13(target, aliases, { riverMode, cleanRiver });
}
