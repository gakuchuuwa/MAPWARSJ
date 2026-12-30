/**
 * 三级军团表（自建 / 延伸军团）—— 🔴 [2026-09-14 主人定]
 *
 * > 主人原话：「所有军团只有一级 16 个，二级 62 个，其他都是三级」「怎么还有什么文化表，全部清除」
 *
 * ── 为什么有这个文件 ─────────────────────────────────────────────
 * 一级 16 母体的编制在 `CultureFormations.ts` 的 `BASE_16_TIERS_MAP`，
 * 二级 62 文明的编制在 `level2Civ62Legions.ts`，
 * 唯独三级军团的编制原先**没有自己的表**，散着寄存在 173 个文化区的格子里
 * （`CULTURE_TIERS_MAP` / `CULTURE_FORMATION_MODE`，也就是主人说的「文化表」）。
 * 那套东西不属于三层里的任何一层，是第四份权威，于是同一支军团的编制能在两处打架。
 * 本文件把三级军团的编制搬回军团自己身上；文化区从此只剩一个指针
 * （`CULTURE_LEGION_NAMES`：这个区默认挂哪支军团），不再持有任何编制。
 *
 * ⚠️ 军团数量一支未增未减：搬家前后都是 一级 16 + 二级 62 + 三级 N。
 */
import type { FormationMode } from '../types/CultureFormations';
import type { CompositionSlot } from '../types/LegionComposition';
import type { BuildingStyle } from './cities_v2';

export interface Level3LegionDef {
    /** 军团名（时代 + 民族 + 军团） */
    name: string;
    formationMode: FormationMode;
    slots: CompositionSlot[];
    /** 默认挂这支军团的文化区（只作溯源用，编制不再按区存） */
    regions: string[];
    /** 归属的 78 种正统军团名（一级 16 母体 16 支 + 二级 62 文明 62 支，🔴 2026-09-16 主人定） */
    parentLegion: string;
    /** 绑定的史实海军战船（对齐四大时代与历史，🔴 2026-09-16 主人定） */
    shipId: string;
    buildingStyle: BuildingStyle;
    commanderUnit?: string;
    /** true＝四级自定义军团：主人自己配的，不受编制规则限制（三排可用英雄，不查样式、排序、象车），兵模也不计入「已套用」 */
    level4?: boolean;
}

export const LEVEL_3_LEGIONS: Level3LegionDef[] = [
    {
        name: '先秦军团',
        formationMode: 'crane_wing',
        slots: [
            { type: 'war_chariot_ranged', count: 2 },
            { type: 'elite_white_feather_guard', count: 4 },
            { type: 'fire_archer', count: 3 },
        ],
        regions: ['PRE_QIN'],
        parentLegion: '古典时代华夏军团',
        shipId: 'LOU_CHUAN',
        commanderUnit: 'hero_sunjian',
        buildingStyle: 'CENTRAL',
    },
    // 🔴 [2026-10-05 主人定「同族同时代不另立」＋「删除吧」] —— 已删「古典时代希腊雇佣军团」。
    //    原挂它的 2 个势力都不是雇佣兵，已按主人令改挂同族／同地军团：
    //      特洛伊·赫克托耳 → 古典时代色雷斯军团（小亚细亚西北，隔赫勒斯滂与色雷斯相望）
    //      伊皮鲁斯·皮洛士 → 古典时代马其顿军团（马其顿式方阵＋战象）
    // 🔴 [2026-10-16 主人令「有重复的三级军团就删除，以后大部分都只套用 257 个二级军团」]
    //   原三级【古典时代赫梯军团】（HITTITES 哈图沙，锥形：古典掷矛手2 / 古典长枪兵3 / 双轮战车高级4）已删。
    //   🔴 [2026-11-01 主人令「古典时代赫梯军团是幽灵名…请处理」·订正本段旧注]
    //      旧注称「与二级【古典时代赫梯军团】（奥斯曼·古典·安纳托利亚）同名同史、现自然落到留下来的那支二级」——
    //      核对真源表（`level2Civ62Legions.ts`）后确认：二级 62 名册里**从来没有**「古典时代赫梯军团」；
    //      安纳托利亚古典那一支的真名是【古典时代安纳托利亚军团】（`buildingStyle: 'TURKS'`）。
    //      所以「留下来的二级」不存在，HITTITES 文化区那条指针一直是悬空的幽灵名，已按 2026-10-05
    //      「清掉幽灵指针」口径删除（见 `CultureFormations.ts` `CULTURE_LEGION_NAMES` 注，实得不变）。
    //      三家势力指针现均有效、与幽灵名无关：弗里吉亚＝【古典时代近东军团】、卡帕多西亚＝【古典时代近东军团】、
    //      吕底亚＝【古典时代赫拉斯军团】；赫梯（heti）＝【古典时代近东军团】。
    // 🔴 [2026-10-05 主人定「按地区划分，删除古典鲜卑。删除」] —— 已删「古典时代漠南游牧军团」。
    //    原先挂它的 12 个势力已按主人令改套「古典时代羌族军团」；
    //    其文化区 `NORTHEAST`（7 座）默认军团一并改指「古典时代羌族军团」。
    // 🔴 [2026-10-05 主人令「删掉 封建时代柔然军团，武将归到封建漠北」] —— 已删「封建时代柔然军团」。
    //    文化区 `ROURAN` 的默认军团与挂它的势力一并改指「封建漠北军团」。
    // 🔴 [2026-10-05 主人定「封建时代渤海军团，封建时代高句丽军团选一个删除」] —— 已删「封建时代高句丽军团」。
    //    理由：`KOREA` 那 9 座（国内城／平壤／开城／金城／泗沘…）在**朝鲜半岛**，划归朝鲜半岛那条线；
    //    该文化区默认军团改指「封建时代新罗军团」。白山黑水（满洲）那条线：原改名来的「封建时代白山黑水军团」已按主人令删除，封建节点归新名单的「封建时代渤海军团」（`MOHE` 指针已改指它）。
    {
        name: '岳家军',
        level4: true,   // [2026-12-30 主人令「岳家军改为四级军团，属于自定义军团，不受限制」]
        formationMode: 'balance_yoke',
        slots: [
            { type: 'liao_dao', count: 4 },
            { type: 'hero_cumanchief', count: 2 },
            { type: 'hero_sudingfang', count: 3 },
        ],
        regions: [],
        parentLegion: '东亚军团',
        shipId: 'LOU_CHUAN',
        commanderUnit: 'hero_lubu',
        buildingStyle: 'CENTRAL',
    },
    // 🔴 [2026-10-05 主人令「都套用在游戏中」] 瓦良格卫队本体（兵营兵）与精锐首领，二级瓦良格军团的 3 个槽位放不下，单列一支三级军团，
    //    给罗斯（雅罗斯拉夫，瓦良格卫队的发源地）用；时代按 988 年起的卫队与雅罗斯拉夫在位（1019–1054）定为封建。
    // ───────────────────────────────────────────────────────────────────
    // 帝国时代·基础城堡兵专属 4 支　【2026-10-16 主人令新建】
    // 四个帝国文明的城堡兵「普通档」落在各自 3 档。
    // ───────────────────────────────────────────────────────────────────
    {
        name: '帝国时代西班牙征服军团',
        formationMode: 'triangle',
        slots: [
            { type: 'missionary', count: 2 },
            { type: 'hand_cannoneer', count: 3 },
            { type: 'conquistador', count: 4 },
        ],
        regions: ['SPANISH'],
        parentLegion: '帝国时代西班牙方阵军团',
        shipId: 'ELITE_CANNON_GALLEON',
        commanderUnit: 'hero_gonzalopizarro',
        buildingStyle: 'SPANISH',
    },
    {
        name: '帝国时代葡萄牙风琴军团',
        formationMode: 'echelon',
        slots: [
            { type: 'heavy_pikeman', count: 4 },
            { type: 'heavy_crossbowman', count: 3 },
            { type: 'organ_gun', count: 2 },
        ],
        regions: ['PORTUGUESE'],
        parentLegion: '帝国时代葡萄牙军团',
        shipId: 'CARAVEL',
        commanderUnit: 'hero_edwardlongshanks',
        buildingStyle: 'PORTUGUESE',
    },
    {
        name: '帝国时代安第斯游击军团',
        formationMode: 'echelon',
        slots: [
            { type: 'champi_warrior', count: 4 },
            { type: 'kona', count: 3 },
            { type: 'bolas_rider', count: 2 },
        ],
        regions: ['MAPUCHE'],
        parentLegion: '帝国时代阿劳卡尼亚军团',
        shipId: 'CANOE',
        commanderUnit: 'hero_galvarino',
        buildingStyle: 'MAPUCHE',
    },
    {
        name: '帝国时代苏丹亲兵军团',
        formationMode: 'balance_yoke',
        slots: [
            { type: 'eastern_swordsman', count: 4 },
            { type: 'janissary', count: 2 },
            { type: 'cav_archer_heavy', count: 3 },
        ],
        regions: ['OTTOMAN'],
        parentLegion: '帝国时代斯帕希军团',
        shipId: 'CANNON_GALLEON',
        commanderUnit: 'hero_osman',
        buildingStyle: 'TURKS',
    },
    // 🔴 [2026-10-26 主人令「图皮至少要两个军团，建立一个三级帝国图皮军团」] 图皮第二支军团（帝国），父级二级「帝国时代塔莫约军团」
    {
        name: '帝国时代图皮军团',
        formationMode: 'fish_scale',
        slots: [
            { type: 'champi_warrior', count: 3 },
            { type: 'elite_ibirapema_warrior', count: 4 },
            { type: 'blackwood_archer', count: 2 },
        ],
        regions: ['TUPI'],
        parentLegion: '帝国时代塔莫约军团',
        shipId: 'CANOE',
        commanderUnit: 'hero_arariboiamelee',
        buildingStyle: 'TUPI',
    },
    // 🔴 [2026-10-26 主人令「确保所有兵模都被套用……实在不行就新建三级特殊专用军团，但是必须有有名字的武将」]
    //    易洛魁战士（北美林地赤膊莫霍克发型战棍样）没有合适的二级格子 → 新建三级，专给奥农多加的海华沙；
    //    原先他按「城堡时代 × 阿兹特克文化」带阿兹特克军团，样子不对。弓手、战棍兵都是美洲土著样。父级二级「城堡时代阿兹特克军团」。
    {
        name: '城堡时代易洛魁军团',
        formationMode: 'fish_scale',
        slots: [
            { type: 'iroquois_warrior', count: 3 },
            { type: 'champi_scout', count: 4 },
            { type: 'slinger', count: 2 },
        ],
        regions: ['IROQUOIS'],
        parentLegion: '城堡时代阿兹特克军团',
        shipId: 'CANOE',
        commanderUnit: 'hero_cunhambebe',
        buildingStyle: 'AMERICA',
    },
    {
        name: '海贼倭寇军团',
        formationMode: 'fish_scale',
        slots: [
            { type: 'bandit', count: 3 },
            { type: 'ronin', count: 4 },
            { type: 'outlaw', count: 2 },
        ],
        regions: [],
        parentLegion: '西欧军团',
        shipId: 'TRANSPORT_SHIP',
        commanderUnit: 'hero_zhangjue',
        // 🔴 [2026-10-18 主人令] 该番号＝**西方**造反军团（强盗/亡命之徒），建筑文化 WEST
        // 🔴 [2026-11-04 主人令「起义军这个名字让你误会了，请改为盗贼团伙」] 番号名「起义军」→「盗贼团伙」：
        //   之所以改名，是因为它不只收农民起义，也收盗贼/海寇武装（如海寇 汪直、徐海、毛海峰），旧名会让人误判「海寇不该挂」。
        // 🔴 [2026-10-20 主人令「起义军，一律算到三级起义军团」] **中外所有历史动乱势力一律挂这支**
        //    （大顺/大西/太平/白莲/赤眉/黄巾/绿林/天完/黄王/圣公/大周/铲平/处州/干越/剡中/陈吊/回军/苗民/清真/天顺/鼎州/天地会/巴塔维/多布罗加
        //     共 24 家真实政权；旧 panjun「起义」占位势力已于 2026-10-25 删除）；不再按「武将时代×据点文化」挂二级军团，也不再「东方改用帝国时代中国军团」。
        buildingStyle: 'CENTRAL',
    },
];

export const LEVEL_3_LEGION_MAP: ReadonlyMap<string, Level3LegionDef> =
    new Map(LEVEL_3_LEGIONS.map(l => [l.name, l]));

export const LEVEL_3_LEGION_NAMES: ReadonlySet<string> =
    new Set(LEVEL_3_LEGIONS.map(l => l.name));

/** 四级自定义军团（与三级同表存放，取编制走同一条路） */
export const LEVEL_4_LEGION_NAMES: ReadonlySet<string> =
    new Set(LEVEL_3_LEGIONS.filter(l => l.level4).map(l => l.name));
