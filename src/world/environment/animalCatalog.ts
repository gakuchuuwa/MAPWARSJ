/**
 * 动物总表：自然轴「内容层」（口径见 docs/AGENTS/environment-architecture.md）。
 *
 * 每个物种只在这里写一次「出现在哪」：战略野生动物层、战术战地图都查这张表，不再各写一份。
 * 判定物种身份**只看素材样子**（public/SUCAI_ANIMAL/<名>/ 的帧图），不看文件夹名：
 *   CAMEL 文件夹是单峰驼、DROMEDARY 文件夹是双峰驼（名字与样子相反）；DONKEY 是驮筐家驴；
 *   WAR_DOG 是家养獒犬；TAPIR 是深棕色南美貘（马来貘是黑白的）；KOMODO 是黄褐巨蜥（泛指各地巨蜥）；
 *   WOLF_ARCTIC / HARE_ARCTIC 是白色冬毛的狼和雪兔；ELK 是掌状角的驼鹿。
 *
 * 原则：既要真实，又要游戏里看得到 —— 每个物种至少落在一个有据点的区，不许只放在没人去的地方。
 * 🔴 2026-10-31 主人定「北极熊按 B（冬季南延）；所有其他物种尽量也按偶尔能看到」：
 *    物种在常住区之外，可写现实中零星出现的邻近区（strays，可限冬季、纬度），进物种池的权重是常住的 1/4。
 */
import { koppenClassIdAt } from '../../data/KoppenGeigerGrid';
import { envIslandAt, envZoneAt, type EnvIsland, type EnvZone } from './envZones';

export type AnimalKind = 'wild' | 'bird' | 'livestock' | 'legend';

export interface AnimalEntry {
    kind: AnimalKind;
    /** 按样子判定的身份（游戏里代表什么） */
    look: string;
    /** 全年出现的环境区；不写 = 不限地区（家畜按文化由民生层放，这里不限） */
    zones?: readonly EnvZone[];
    /** 只在冬季出现的环境区（冬毛样子的物种） */
    winterZones?: readonly EnvZone[];
    /** 这些岛上没有 */
    excludeIslands?: readonly EnvIsland[];
    /** 'coast'：只在海岸附近出现；'river'：只在内陆矢量河流岸边出现（不上岸海滩、不进无河荒漠） */
    habitat?: 'coast' | 'river';
    /** 林栖物种：不进柯本荒漠（BWk/BWh）与极地高寒苔原冰原（ET/EF），与战术战场荒漠剔野猪/火鸡同源 */
    noAridOrTundra?: boolean;
    /** 同一素材也作家畜用：zones 只限野生出现地，人类聚落（战术战 DE 原图摆放）不限 */
    alsoDomestic?: boolean;
    /** 偶见：常住区之外零星出现的邻近区（权重为常住的 1/4） */
    strays?: readonly AnimalStray[];
    /**
     * 一群几只 [最少, 最多]（含两端均匀取）；不写 = 独行（1 只）。
     * 🔴 2026-10-31 主人令「群体成群出现，学习 DE」：按 DE 240 张战役原图实测（同种 4 格内算一群）：
     *    单只 <30% 的成群（鹿 1–5、原驼 2–5、鸵鸟、野火鸡、野马），40–65% 的单只或成对（斑马、北山羊、象、犀、黑豹），
     *    ≥70% 的独行（野猪、狼、虎、狮、熊、鳄、巨蜥、美洲豹、猴、貘、鹰、隼、秃鹫、鹳）。DE 原图里没有的物种按习性类比。
     */
    herd?: readonly [number, number];
}

export interface AnimalStray {
    zones: readonly EnvZone[];
    /** 只在冬季 */
    winterOnly?: boolean;
    /** 只在该纬度以北（北半球） */
    minLat?: number;
    /** 只在该纬度以南（如岭南/滇南北纬 24.5° 以南） */
    maxLat?: number;
}

/**
 * 陆海空同面积数量比（以陆地野生动物为 1）。
 * 🔴 2026-10-31 主人令「注意陆海空动物数量的比例」：DE 236 张战役原图实测——
 *    陆地野生动物每万陆地格 14.8 只、海洋动物（海豚 / 鲸 / 海龟）每万水面格 6.5 只、飞鸟每万格 2.6 只。
 */
export const FAUNA_AREA_RATIO = { land: 1, sea: 0.44, air: 0.18 } as const;

/**
 * 陆地野生动物基准密度（多寡系数 = 1 时，每平方度约几只）：
 * 战略野生层 0.5° 一格、平均一群约 1.5 只。海、空按 FAUNA_AREA_RATIO 从它推算。
 *
 * 🔴 2026-10-31 主人令「陆地动物有点多。分散些」：战略陆地撒点概率 0.11→0.07（见 AnimalAmbientLayer.LAND_DENSITY），
 *   本常量**只用于海面/空中的配额**（MarineLifeLayer、飞鸟），陆地不再由它算，故数值保持不动，
 *   免得主人说「陆地稀一点」时海豚和飞鸟也跟着少一半。
 */
export const WILD_LAND_PER_SQ_DEG = 0.66;

/** 一张战术图（120×120 格）的陆地野生动物基准只数：DE 战役原图每万陆地格 14.8 只。乘各区多寡系数，图上不够就补到这个数（wildAnimalsToAdd）。 */
export const TACTICAL_WILD_PER_MAP = 15;

/** 常住与偶见进物种池的权重比 */
const RESIDENT_WEIGHT = 4;
const STRAY_WEIGHT = 1;

const PALAEARCTIC_TEMPERATE: readonly EnvZone[] = ['WEU', 'CEU', 'MED', 'WAH', 'NCP', 'LOE', 'NEB', 'EAS', 'SWM', 'STP', 'CAD', 'TIB', 'SIB'];
/** 真正的热带亚洲（东南亚热带雨林/季雨林 + 南亚热带季风区） */
const TROPICAL_ASIA_CORE: readonly EnvZone[] = ['SEA', 'SAS'];
/** 含东亚亚热带与西南山地的泛南方稻作/山林带（供猕猴、水蛇、家养水牛等广布种使用） */
const SUBTROPICAL_AND_TROPICAL_ASIA: readonly EnvZone[] = ['SEA', 'SAS', 'EAS', 'SWM'];
const EVERYWHERE: readonly EnvZone[] = [...PALAEARCTIC_TEMPERATE, 'SEA', 'SAS', 'HDS', 'ARC', 'NAM', 'NEO', 'AND', 'AFR', 'AUS'];

export const ANIMAL_CATALOG: Readonly<Record<string, AnimalEntry>> = {
    // ── 陆地野生：欧亚通布与温带山林 ──
    WOLF: {
        kind: 'wild',
        look: '灰狼',
        zones: ['WEU', 'CEU', 'MED', 'WAH', 'LOE', 'NEB', 'STP', 'CAD', 'TIB', 'SIB', 'NAM'],
        strays: [{ zones: ['NCP', 'SAS'] }],
        excludeIslands: ['TAIWAN', 'SRI_LANKA'],
    },
    FOX_RED: { kind: 'wild', look: '赤狐', zones: [...PALAEARCTIC_TEMPERATE, 'HDS', 'NAM'] },
    DEER: { kind: 'wild', look: '马鹿 / 梅花鹿 / 水鹿', zones: [...PALAEARCTIC_TEMPERATE, 'SAS', 'SEA', 'NAM', 'NEO'], herd: [1, 5] },
    BOAR: {
        kind: 'wild',
        look: '野猪（林地与河谷芦苇丛，不进荒漠）',
        zones: ['WEU', 'CEU', 'MED', 'WAH', 'NCP', 'LOE', 'NEB', 'EAS', 'SWM', 'STP', 'SAS', 'SEA'],
        noAridOrTundra: true,
    },
    BEAR: {
        kind: 'wild',
        look: '棕熊（北方寒温带森林与高山高原，不下华北平原与开阔干草原）',
        zones: ['NEB', 'SIB', 'TIB', 'CEU', 'NAM'],
        strays: [
            { zones: ['WAH'] },
            { zones: ['CAD'], minLat: 41 },
            { zones: ['WEU', 'MED'], minLat: 40 },
        ],
    },
    BEAR_BLACK: {
        kind: 'wild',
        look: '亚洲黑熊 / 美洲黑熊（山林物种，不在华北平川扎堆）',
        zones: ['NEB', 'SWM', 'SEA', 'NAM'],
        strays: [
            { zones: ['EAS', 'SAS'] },
            { zones: ['NCP'], minLat: 36 },
        ],
    },
    HARE_BROWN: { kind: 'wild', look: '草兔 / 欧洲野兔', zones: [...PALAEARCTIC_TEMPERATE] },
    HARE_GREY: { kind: 'wild', look: '灰褐色干旱区野兔', zones: ['HDS', 'CAD', 'WAH', 'STP', 'SAS', 'TIB', 'NAM', 'AND', 'AFR'] },
    LYNX: {
        kind: 'wild',
        look: '猞猁（北方寒温带林与高山高原，不到亚热带与华北平原）',
        zones: ['NEB', 'SIB', 'CEU', 'TIB', 'NAM'],
        strays: [{ zones: ['CAD', 'WAH'] }, { zones: ['WEU'], minLat: 45 }],
    },
    ELK: { kind: 'wild', look: '驼鹿（掌状角，北方林地）', zones: ['CEU', 'WEU', 'NEB', 'SIB', 'NAM'], strays: [{ zones: ['STP'], minLat: 50 }], herd: [1, 2] },   // 哈萨克北部森林草原
    // ── 冬毛与北极／亚北极物种：北极常住，北纬 60° 以北亚北极常年可见，北方温带冬季南下 ──
    WOLF_ARCTIC: { kind: 'wild', look: '白色冬毛的狼', zones: ['ARC', 'SIB'], winterZones: ['NEB', 'CEU', 'STP'], strays: [{ zones: ['CEU', 'WEU', 'NAM'], minLat: 60 }] },
    HARE_ARCTIC: { kind: 'wild', look: '冬季换白毛的雪兔', zones: ['ARC', 'SIB'], winterZones: ['NEB', 'CEU', 'WEU', 'STP'], strays: [{ zones: ['CEU', 'WEU', 'NAM'], minLat: 60 }] },
    FOX_ARCTIC: { kind: 'wild', look: '北极狐', zones: ['ARC', 'SIB'], winterZones: ['CEU', 'WEU', 'NEB'], strays: [{ zones: ['CEU', 'WEU', 'NEB', 'NAM'], minLat: 59 }] },   // 斯堪的纳维亚山地与卡累利阿常年有，冬季更广
    // ── 北极与亚北极海岸（北纬 64° 起常住；北纬 60° 以北白海、挪威北岸、冰岛等海岸亦可见）──
    BEAR_POLAR: { kind: 'wild', look: '北极熊', zones: ['ARC'], habitat: 'coast', strays: [{ zones: ['CEU', 'WEU', 'SIB', 'NAM'], minLat: 60 }] },
    WALRUS: { kind: 'wild', look: '海象（史上白海、挪威北岸都有）', zones: ['ARC'], habitat: 'coast', strays: [{ zones: ['CEU', 'WEU', 'SIB', 'NAM'], minLat: 60 }], herd: [2, 5] },
    SEAL: {
        kind: 'wild',
        look: '海豹（高纬与寒流海岸常住；里海、地中海僧海豹、渤海斑海豹、南非开普海狮为偶见，不去赤道热带海岸）',
        zones: ['ARC', 'SIB', 'NEB', 'CEU', 'WEU', 'NAM', 'AND'],
        habitat: 'coast',
        strays: [
            { zones: ['CAD', 'STP', 'MED'] },
            { zones: ['NCP'], minLat: 37 },
            { zones: ['AFR'], maxLat: -18 },
        ],
        herd: [2, 5],
    },
    // ── 山地与干旱 ──
    IBEX: { kind: 'wild', look: '北山羊 / 努比亚羱羊', zones: ['TIB', 'WAH', 'CAD'], strays: [{ zones: ['MED', 'HDS'] }], herd: [1, 3] },
    MOUFLON: { kind: 'wild', look: '盘羊 / 东方盘羊', zones: ['WAH'], strays: [{ zones: ['MED', 'CAD'] }], herd: [2, 3] },
    ARGALI: { kind: 'wild', look: '大头盘羊', zones: ['TIB', 'CAD'], strays: [{ zones: ['STP'] }], herd: [2, 4] },
    SNOWLEOPARD: { kind: 'wild', look: '雪豹', zones: ['TIB'], strays: [{ zones: ['CAD', 'SWM'] }, { zones: ['STP'], minLat: 47 }] },   // 天山、横断山、阿尔泰山
    GAZELLE: { kind: 'wild', look: '瞪羚 / 鹅喉羚 / 黄羊 / 藏原羚', zones: ['HDS', 'WAH', 'CAD', 'STP', 'TIB', 'SAS', 'AFR'], herd: [2, 6] },
    WOLF_ARABIAN: { kind: 'wild', look: '阿拉伯狼', zones: ['HDS', 'WAH'] },
    HORSE: { kind: 'wild', look: '无鞍马：野生只在草原（普氏野马 / 欧洲野马），同一素材兼作家马', zones: ['STP', 'CAD'], alsoDomestic: true, herd: [1, 4] },
    OSTRICH: { kind: 'wild', look: '鸵鸟（含已灭绝的阿拉伯鸵鸟）', zones: ['HDS', 'AFR'], strays: [{ zones: ['WAH'], maxLat: 36 }], herd: [1, 4] },   // 叙利亚沙漠
    // ── 热带与亚热带（🔴 2026-11-01 主人问「湖南有大象，犀牛吗」「请检查下陆地动物的分布」：
    //    亚洲象、犀牛、孔雀、黑豹、泽巨蜥、湾鳄常住仅限热带 SEA/SAS；在东亚 EAS/SWM 严守北纬 24.5° 南岭—北回归线以南的岭南/滇南偶见，绝不进湖南、湖北、江浙、巴蜀与日本！）──
    TIGER: {
        kind: 'wild',
        look: '虎（东南亚、孟加拉、东北林海常住；华南/西南山林与里海虎带偶见，不上华北农耕平川）',
        zones: ['SEA', 'SAS', 'NEB'],
        strays: [{ zones: ['EAS', 'SWM', 'CAD', 'WAH'] }],
        excludeIslands: ['JAPAN', 'TAIWAN', 'SRI_LANKA'],
    },
    LION: {
        kind: 'wild',
        look: '狮（非洲稀树草原、北非巴巴里与阿拉伯常住；西亚波斯与印度西北亚洲狮偶见）',
        zones: ['AFR', 'HDS'],
        strays: [{ zones: ['WAH', 'SAS'], maxLat: 38 }],
        excludeIslands: ['SRI_LANKA'],
    },
    BLACK_PANTHER: {
        kind: 'wild',
        look: '黑豹（热带雨林/季雨林黑化豹）',
        zones: [...TROPICAL_ASIA_CORE, 'AFR'],
        strays: [{ zones: ['EAS', 'SWM'], maxLat: 24.5 }],
        excludeIslands: ['JAPAN', 'TAIWAN'],
        herd: [1, 2],
    },
    ELEPHANT: {
        kind: 'wild',
        look: '象（东南亚/南亚/非洲常住；中国境内仅限北纬 24.5° 南岭以南的岭南与滇南偶见，湖南/江南/巴蜀无象）',
        zones: [...TROPICAL_ASIA_CORE, 'AFR'],
        strays: [{ zones: ['EAS', 'SWM'], maxLat: 24.5 }],
        excludeIslands: ['JAPAN', 'TAIWAN'],
        herd: [1, 2],
    },
    RHINO: {
        kind: 'wild',
        look: '犀（东南亚/南亚/非洲常住；中国境内仅限北纬 24.5° 南岭以南的岭南与滇南偶见，湖南/江南/巴蜀无犀）',
        zones: [...TROPICAL_ASIA_CORE, 'AFR'],
        strays: [{ zones: ['EAS', 'SWM'], maxLat: 24.5 }],
        excludeIslands: ['JAPAN', 'TAIWAN', 'SRI_LANKA'],
        herd: [1, 2],
    },
    MONKEY: { kind: 'wild', look: '猕猴 / 狒狒类', zones: [...SUBTROPICAL_AND_TROPICAL_ASIA, 'AFR', 'NEO'], strays: [{ zones: ['NCP'] }] },
    PEACOCK: {
        kind: 'wild',
        look: '孔雀（南亚蓝孔雀 / 东南亚与滇南岭南绿孔雀）',
        zones: TROPICAL_ASIA_CORE,
        strays: [{ zones: ['EAS', 'SWM'], maxLat: 24.5 }],
        excludeIslands: ['JAPAN', 'TAIWAN'],
        herd: [1, 3],
    },
    CROCODILE: {
        kind: 'wild',
        look: '鳄（尼罗鳄、沼泽鳄、湾鳄；东亚仅限北纬 24.5° 以南岭南韩江/珠江口）',
        zones: [...TROPICAL_ASIA_CORE, 'HDS', 'AFR', 'NEO', 'AUS'],
        strays: [{ zones: ['EAS'], maxLat: 24.5 }],
        excludeIslands: ['JAPAN', 'TAIWAN'],
        habitat: 'river',
    },
    KOMODO: {
        kind: 'wild',
        look: '巨蜥（东南亚/南亚泽巨蜥、西亚北非荒漠巨蜥、澳洲巨蜥；不去中亚寒漠与江南湖广）',
        zones: [...TROPICAL_ASIA_CORE, 'HDS', 'AUS'],
        strays: [{ zones: ['EAS', 'SWM'], maxLat: 24.5 }],
        excludeIslands: ['JAPAN', 'TAIWAN'],
    },
    // 🔴 2026-12-18 主人问「东北有蟒蛇，不真实吧」：素材是粗身花斑的蟒，原表把它当温带广布蛇放到了全欧亚（东北、华北、草原、欧洲）。
    //    改按蟒/蚺实际分布：缅甸蟒、网纹蟒（东南亚）、印度蟒（南亚、斯里兰卡）、非洲岩蟒、南美蚺与森蚺、澳洲地毯蟒常住；
    //    中国境内缅甸蟒只到闽粤桂滇黔南部（北纬约 26° 以南）偶见，台湾有、琉球与日本无；阿根廷蚺南到约南纬 34°。
    SNAKE_GROUND: {
        kind: 'wild',
        look: '蟒（粗身花斑：缅甸蟒、印度蟒、非洲岩蟒、南美蚺、澳洲地毯蟒）',
        zones: ['SEA', 'SAS', 'AFR', 'NEO', 'AUS'],
        strays: [{ zones: ['EAS', 'SWM'], maxLat: 26 }, { zones: ['AND'], minLat: -34 }],
        excludeIslands: ['JAPAN'],
    },
    SNAKE_WATER: { kind: 'wild', look: '水蛇', zones: [...SUBTROPICAL_AND_TROPICAL_ASIA, 'AFR', 'NEO'], habitat: 'river' },
    ZEBRA: { kind: 'wild', look: '斑马', zones: ['AFR'], herd: [1, 4] },
    // ── 美洲 ──
    TAPIR: { kind: 'wild', look: '南美貘（深棕色）', zones: ['NEO'] },
    JAGUAR: { kind: 'wild', look: '美洲豹', zones: ['NEO'] },
    CAPYBARA: { kind: 'wild', look: '水豚', zones: ['NEO'], habitat: 'river', herd: [2, 5] },
    CAIMAN: { kind: 'wild', look: '凯门鳄', zones: ['NEO'], habitat: 'river' },
    JAVELINA: { kind: 'wild', look: '西貒', zones: ['NEO', 'NAM'] },
    TURKEY: { kind: 'wild', look: '野火鸡', zones: ['NAM', 'NEO'], noAridOrTundra: true, herd: [1, 4] },
    GUANACO: { kind: 'wild', look: '原驼', zones: ['AND'], herd: [2, 5] },
    RHEA: { kind: 'wild', look: '美洲鸵（大美洲鸵到巴西高原）', zones: ['AND', 'NEO'], herd: [2, 4] },
    PENGUIN: {
        kind: 'wild',
        look: '企鹅（南美安第斯/麦哲伦企鹅常住，非洲仅限南纬 18° 以南开普寒流海岸，不去赤道热带海滩）',
        zones: ['AND'],
        strays: [{ zones: ['AFR'], maxLat: -18 }],
        habitat: 'coast',
        herd: [3, 6],
    },

    // ── 飞鸟 ──
    FALCON: { kind: 'bird', look: '隼', zones: EVERYWHERE },
    HAWK: { kind: 'bird', look: '鹰', zones: EVERYWHERE },
    OWL: { kind: 'bird', look: '鸮', zones: EVERYWHERE },
    RAVEN: { kind: 'bird', look: '渡鸦', zones: ['WEU', 'CEU', 'MED', 'WAH', 'HDS', 'NCP', 'LOE', 'NEB', 'STP', 'CAD', 'TIB', 'SIB', 'ARC', 'NAM'], herd: [1, 2] },
    CRANE: { kind: 'bird', look: '鹤', zones: ['WEU', 'CEU', 'NCP', 'LOE', 'NEB', 'EAS', 'STP', 'TIB', 'SAS', 'SEA', 'SIB', 'NAM', 'AFR'], herd: [3, 6] },
    STORK: { kind: 'bird', look: '鹳', zones: ['WEU', 'CEU', 'MED', 'WAH', 'HDS', 'NCP', 'EAS', 'STP', 'SAS', 'AFR'] },
    FLAMINGO: { kind: 'bird', look: '火烈鸟', zones: ['MED', 'HDS', 'WAH', 'CAD', 'SAS', 'AFR', 'AND'], strays: [{ zones: ['STP'] }], herd: [4, 8] },   // 哈萨克草原湖泊
    VULTURE: { kind: 'bird', look: '秃鹫', zones: ['MED', 'HDS', 'WAH', 'CAD', 'STP', 'TIB', 'SWM', 'SAS', 'AFR', 'NAM', 'NEO', 'AND'] },
    PHEASANT: { kind: 'bird', look: '雉鸡（罗马时代起引入欧洲）', zones: ['EAS', 'NCP', 'LOE', 'NEB', 'SWM', 'STP', 'CAD', 'WAH', 'WEU', 'CEU', 'MED'] },
    CONDOR: { kind: 'bird', look: '神鹫（安第斯神鹫北到哥伦比亚）', zones: ['AND', 'NAM', 'NEO'], herd: [1, 3] },
    MACAW: { kind: 'bird', look: '金刚鹦鹉', zones: ['NEO'] },

    // ── 家畜（民生层按文化放；这里只限明显有地域的）──
    CAMEL: { kind: 'livestock', look: '单峰驼', zones: ['HDS', 'WAH', 'SAS', 'CAD', 'AFR'] },
    DROMEDARY: { kind: 'livestock', look: '双峰驼', zones: ['CAD', 'STP', 'TIB', 'LOE', 'NCP', 'WAH'] },
    LLAMA: { kind: 'livestock', look: '美洲驼', zones: ['AND', 'NEO'] },
    ALPACA: { kind: 'livestock', look: '羊驼', zones: ['AND', 'NEO'] },
    BUFFALO: { kind: 'livestock', look: '水牛', zones: [...SUBTROPICAL_AND_TROPICAL_ASIA, 'HDS', 'WAH', 'MED'] },
    DONKEY: { kind: 'livestock', look: '驮筐家驴' },
    WAR_DOG: { kind: 'livestock', look: '家养獒犬' },
    CHICKEN: { kind: 'livestock', look: '鸡' },
    GOOSE: { kind: 'livestock', look: '鹅' },
    PIG: { kind: 'livestock', look: '家猪' },
    SHEEP: { kind: 'livestock', look: '绵羊' },
    GOAT: { kind: 'livestock', look: '山羊' },
    COW_BROWN: { kind: 'livestock', look: '黄牛' },
    COW_BW: { kind: 'livestock', look: '花斑牛' },
    COW_BLACK: { kind: 'livestock', look: '黑牛（高原兼作牦牛）' },

    // ── 传说 ──
    NESSIE: { kind: 'legend', look: '水怪（海洋层按主人旧定放）' },
};

/** 柯本极旱沙漠（BWh=4, BWk=5）与极地高山冰原苔原（ET=29, EF=30） */
function isKoppenDesertOrTundra(lat: number, lng: number): boolean {
    const kc = koppenClassIdAt(lat, lng) ?? 0;
    return kc === 4 || kc === 5 || kc === 29 || kc === 30;
}

/** 该物种在此处的权重：常住 RESIDENT_WEIGHT、偶见 STRAY_WEIGHT、不出现 0 */
function weightAt(entry: AnimalEntry, zone: EnvZone, lat: number, winter: boolean, aridOrTundra = false): number {
    if (entry.noAridOrTundra && aridOrTundra) return 0;
    if (!entry.zones) return RESIDENT_WEIGHT;
    if (entry.zones.includes(zone) || (winter && entry.winterZones?.includes(zone))) return RESIDENT_WEIGHT;
    for (const st of entry.strays ?? []) {
        if (
            st.zones.includes(zone)
            && (!st.winterOnly || winter)
            && (st.minLat === undefined || lat >= st.minLat)
            && (st.maxLat === undefined || lat <= st.maxLat)
        ) return STRAY_WEIGHT;
    }
    return 0;
}

/**
 * 某物种能否出现在该坐标。winter = 冬季（战略层 season 3）；不知道季节时按非冬季。
 * habitat 'coast' 由调用方再判（需要海陆数据）。
 */
export function animalAllowedAt(species: string, lat: number, lng: number, winter = false): boolean {
    const entry = ANIMAL_CATALOG[species];
    if (!entry || entry.alsoDomestic) return true;
    const latBand = Math.floor(lat * 2) / 2;
    const aridOrTundra = entry.noAridOrTundra ? isKoppenDesertOrTundra(lat, lng) : false;
    if (weightAt(entry, envZoneAt(lat, lng), latBand, winter, aridOrTundra) === 0) return false;
    const island = entry.excludeIslands ? envIslandAt(lat, lng) : null;
    return !(island && entry.excludeIslands!.includes(island));
}

/** 这一群几只：rand01 ∈ [0,1)，同一个值得同一个数（调用方按格哈希传入，群大小不随帧跳变） */
export function animalHerdSize(species: string, rand01: number): number {
    const h = ANIMAL_CATALOG[species]?.herd;
    if (!h) return 1;
    return h[0] + Math.min(h[1] - h[0], Math.floor(rand01 * (h[1] - h[0] + 1)));
}

export function animalNeedsCoast(species: string): boolean {
    return ANIMAL_CATALOG[species]?.habitat === 'coast';
}

export function animalNeedsRiver(species: string): boolean {
    return ANIMAL_CATALOG[species]?.habitat === 'river';
}

const poolCache = new Map<string, { land: string[]; birds: string[] }>();
const WILD = Object.entries(ANIMAL_CATALOG).filter(([, e]) => e.kind === 'wild').map(([k]) => k);
const BIRDS = Object.entries(ANIMAL_CATALOG).filter(([, e]) => e.kind === 'bird').map(([k]) => k);

/**
 * 该坐标的野生动物池（陆地＋飞鸟），战略野生动物层用。
 * 按权重重复展开：常住物种出现 4 次、偶见 1 次，调用方均匀抽取即得「偶见少见」。
 */
export function wildPoolAt(lat: number, lng: number, winter = false): { land: string[]; birds: string[] } {
    const zone = envZoneAt(lat, lng);
    const island = envIslandAt(lat, lng);
    const latBand = Math.floor(lat * 2) / 2;
    const aridOrTundra = isKoppenDesertOrTundra(lat, lng);
    const key = `${zone}|${island ?? ''}|${winter ? 1 : 0}|${latBand}|${aridOrTundra ? 1 : 0}`;
    let pool = poolCache.get(key);
    if (!pool) {
        const expand = (list: string[]) => list.flatMap((sp) => {
            const e = ANIMAL_CATALOG[sp];
            if (island && e.excludeIslands?.includes(island)) return [];
            return Array<string>(weightAt(e, zone, latBand, winter, aridOrTundra)).fill(sp);
        });
        pool = { land: expand(WILD), birds: expand(BIRDS) };
        poolCache.set(key, pool);
    }
    return pool;
}
