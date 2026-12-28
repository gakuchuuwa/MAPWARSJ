import { DE_BUILDING_FOOTPRINT } from '../data/battlefield/deBuildingFootprint';
import { SIEGE_CITY_SEG, planFreeSpots, type PlanBuilding, type PlanProp, type SiegeCityPlan } from './siegeCityPlans';

/**
 * 战术攻城战的小城，43 格见方。每种文化按自己历史上的城市格局排，中间放什么也由格局定：
 *   · county   华夏州县：十字街，衙署居北、前有谯楼，南面分市、寺、仓；
 *   · lanes    江南水乡、巴蜀、安南：衙署居北，长排民居沿平行的巷子，花木多；
 *   · castle   日本城下町：天守居中，外面一圈武家宅，再外是町屋长街，寺社集在一边；
 *   · hippo    希腊方格城：长条街坊，广场空着，柱廊、神庙、圆亭围着它；色雷斯多一座城角王宫；
 *   · villages 斯巴达：几个村子合成的城，没有方格街；
 *   · forum    罗马：棋盘街坊，广场压在十字街口南侧，正对神庙，圆形剧场在城角；
 *   · market   西欧：集市广场居中，教堂在旁，民居临街、后面是园子，领主厅堂在城角；
 *   · rynek    波希米亚、波兰、德意志东部：正方集市广场，四面一圈民居，规整街坊；
 *   · piazza   意大利、伊比利亚：小广场连着教堂，街坊密，塔楼多；
 *   · abbey    爱尔兰式修院城：教堂居中，房屋围成同心圆；
 *   · krom     罗斯、立陶宛：城堡占一角，集市在堡门前，民居一圈圈朝它排；
 *   · gables   北欧：一条长街，木屋一户挨一户，城里留着牧场；
 *   · medina   伊斯兰城：大寺居中，巴扎长街通到寺前，内堡占一角，巷子曲折；
 *   · round    萨珊圆城：火庙居中，八条放射街，房屋成环；
 *   · oasis    西域：一条中央大道通到城北大寺，两边是土屋街坊；
 *   · mandala  印度、高棉、缅甸：庙宇居中，街道一圈圈方形套着；
 *   · alun     马来、爪哇：大草坪居中，王宫、寺庙、市场各占一面，村舍散在树下；
 *   · barkhor  青藏：寺居中，转经的环街围着它，宗堡占一头；
 *   · plaza    中南美：祭祀广场居中，金字塔、宫殿临着广场，民居三五间围成院；
 *   · twin     西非：清真寺与市场居中，王家圆屋自成一片；
 *   · hamlet   埃塞俄比亚：石碑与教堂居中，圆屋一院一院散开；
 *   · nile     古埃及（640 年前）：中轴圣道通向城北神庙圣域与圣湖，南面为正交泥砖排屋；
 *   · ziggurat 古巴比伦（640 年前）：偏轴游行大道旁立阶梯塔庙大院，其余为曲巷合院民居；
 *   · khuree   漠北：大帐或寺居中，毡帐成环；
 *   · halfcamp 漠南、库曼、匈人：北半是宫署和帐圈，南半是街坊。
 *
 * 坐标是相对城心的等轴格；占地单数的中心落 .5，双数落整数。main 前 9 栋是出兵口。
 */
type TownLayout = 'county' | 'lanes' | 'castle' | 'hippo' | 'villages' | 'forum' | 'market' | 'rynek' | 'piazza' | 'abbey' | 'krom' | 'gables'
    | 'medina' | 'round' | 'oasis' | 'mandala' | 'alun' | 'barkhor' | 'plaza' | 'twin' | 'hamlet' | 'nile' | 'ziggurat' | 'khuree' | 'halfcamp';

interface TownStyle {
    layout: TownLayout;
    /** 城里的树 */
    trees: readonly string[];
    /** 寺庙、教堂、神庙：取起始年不晚于战斗年的最近一条，不限年份的模式取第一条；素材名带时代的是别的风格的整套素材 */
    shrine?: ReadonlyArray<readonly [from: number, asset: string]>;
    /** 陪衬的小型建筑：塔、圆亭、雕像 */
    ornaments?: readonly string[];
    huts?: readonly string[];
}

const ALWAYS = -9999;
const PAGODAS = [[68, 'SCEN_PAGODA_E'], [ALWAYS, 'MILL']] as const;
const MOSQUE = [[640, 'MONASTERY'], [ALWAYS, 'PERSIAN_MONASTERY_AGE3']] as const;
/** 基督教传入以前是林中圣所 */
const church = (from: number) => [[from, 'MONASTERY'], [ALWAYS, 'PAGAN_SHRINE']] as const;
const TEMPLE_THEN_CHURCH = [[400, 'MONASTERY'], [ALWAYS, 'GREEK_MONASTERY_AGE3']] as const;
const TEMPLE = [[ALWAYS, 'MONASTERY']] as const;
const ROUND_HUTS = ['HUT_D', 'HUT_E', 'HUT_F', 'HUT_G'];
const TENTS = ['YURT_E', 'YURT_F', 'YURT_G', 'YURT_I', 'YURT_J', 'YURT_K'];

const NORTH_CHINA = ['OAK', 'WILLOW', 'PINE'], SOUTH_CHINA = ['BAMBOO', 'WILLOW', 'PEACH_BLOSSOM'], WEST_EUROPE = ['OAK', 'GREEN_OAK', 'BUSH_TREE_A'];
const MEDITERRANEAN = ['CYPRESS', 'OLIVE', 'ITALIAN_PINE'], NORTH_WOODS = ['PINE', 'BIRCH_GREEN', 'SPRUCE'], DESERT = ['PALM', 'BUSH_TREE_B'];
const TROPICS = ['PALM', 'JUNGLE', 'RAINFOREST'], STEPPE_TREES = ['BUSH_TREE_A', 'BUSH_TREE_B'], SAVANNA = ['ACACIA', 'BAOBAB'];

const TOWN_STYLES: Readonly<Record<string, TownStyle>> = {
    CENTRAL: { layout: 'county', trees: NORTH_CHINA, shrine: PAGODAS },
    WEI: { layout: 'county', trees: NORTH_CHINA, shrine: PAGODAS },
    HEXI: { layout: 'county', trees: ['WILLOW', 'BUSH_TREE_B'], shrine: [[300, 'SCEN_BUDDHA_STATUE'], [ALWAYS, 'MILL']] },
    NORTHEAST: { layout: 'county', trees: ['PINE', 'BIRCH_GREEN'], shrine: [[400, 'SCEN_PAGODA_E'], [ALWAYS, 'MILL']] },
    KOREA: { layout: 'county', trees: ['ASIAN_PINE', 'ASIAN_MAPLE_GREEN'], shrine: [[372, 'SCEN_PAGODA_E'], [ALWAYS, 'MILL']] },
    JIANGNAN: { layout: 'lanes', trees: SOUTH_CHINA, shrine: PAGODAS },
    HUGUANG: { layout: 'lanes', trees: SOUTH_CHINA, shrine: PAGODAS },
    BASHU: { layout: 'lanes', trees: ['BAMBOO', 'LUSH_BAMBOO'], shrine: [[68, 'SCEN_PAGODA_D'], [ALWAYS, 'MILL']] },
    VIETNAMESE: { layout: 'lanes', trees: ['LUSH_BAMBOO', 'PALM'], shrine: [[200, 'SCEN_PAGODA_D'], [ALWAYS, 'MILL']] },
    JAPAN: { layout: 'castle', trees: ['ASIAN_PINE', 'ASIAN_MAPLE_GREEN', 'PEACH_BLOSSOM'], shrine: TEMPLE, ornaments: ['SCEN_TORII_GATE'] },
    TIBET: { layout: 'barkhor', trees: ['BUSH_TREE_B'], shrine: TEMPLE, ornaments: ['SCEN_BUDDHA_STATUE'] },
    WESTERN: { layout: 'oasis', trees: ['WILLOW', 'BUSH_TREE_B'], shrine: [[100, 'PURU_MONASTERY_AGE3'], [1000, 'MONASTERY'], [ALWAYS, 'MARKET']] },

    GREECE: { layout: 'hippo', trees: ['OLIVE', 'CYPRESS'], shrine: TEMPLE, ornaments: ['SCEN_ARCHAIC_THOLOS', 'SCEN_STATUE_GREEK_HERO'] },
    ATHENIANS: { layout: 'hippo', trees: ['OLIVE', 'CYPRESS'], shrine: TEMPLE, ornaments: ['SCEN_ARCHAIC_THOLOS', 'SCEN_STATUE_GREEK_HERO'] },
    MACEDONIAN: { layout: 'hippo', trees: ['OLIVE', 'OAK'], shrine: TEMPLE, ornaments: ['SCEN_ARCHAIC_THOLOS', 'SCEN_HERO_SHRINE'] },
    THRACIAN: { layout: 'hippo', trees: ['OAK', 'BUSH_TREE_A'], shrine: TEMPLE, ornaments: ['SCEN_HERO_SHRINE'] },
    PURU: { layout: 'hippo', trees: ['BUSH_TREE_B', 'PALM'], shrine: TEMPLE, ornaments: ['SANCHI_STUPA'] },
    SPARTANS: { layout: 'villages', trees: ['OLIVE'], shrine: TEMPLE, ornaments: ['SCEN_HERO_SHRINE', 'SCEN_STATUE_ARES_MARBLE'] },
    ROMA: { layout: 'forum', trees: MEDITERRANEAN, shrine: [[600, 'MONASTERY'], [ALWAYS, 'MONASTERY']], ornaments: ['AMPHITHEATRE'] },
    BYZANTINE: { layout: 'forum', trees: MEDITERRANEAN, shrine: TEMPLE_THEN_CHURCH },

    FRANKS: { layout: 'market', trees: WEST_EUROPE, shrine: church(496) },
    BURGUNDIANS: { layout: 'market', trees: WEST_EUROPE, shrine: church(496) },
    BRITONS: { layout: 'market', trees: WEST_EUROPE, shrine: church(597) },
    SAXONS: { layout: 'market', trees: ['OAK', 'PINE'], shrine: church(785) },
    GOTHS: { layout: 'market', trees: ['OAK', 'ITALIAN_PINE'], shrine: church(376) },
    MAGYAR: { layout: 'market', trees: ['OAK', 'BIRCH_GREEN'], shrine: church(1000) },
    BULGARIANS: { layout: 'market', trees: ['OAK', 'PINE'], shrine: church(864) },
    GERMANIC: { layout: 'rynek', trees: ['OAK', 'PINE'], shrine: church(500) },
    BOHEMIANS: { layout: 'rynek', trees: ['OAK', 'PINE'], shrine: church(900) },
    POLES: { layout: 'rynek', trees: ['BIRCH_GREEN', 'PINE'], shrine: church(966) },
    LATIN: { layout: 'piazza', trees: MEDITERRANEAN, shrine: TEMPLE_THEN_CHURCH },
    SICILIANS: { layout: 'piazza', trees: MEDITERRANEAN, shrine: TEMPLE_THEN_CHURCH },
    SPANISH: { layout: 'piazza', trees: ['OLIVE', 'OAK'], shrine: TEMPLE_THEN_CHURCH },
    PORTUGUESE: { layout: 'piazza', trees: ['OLIVE', 'ITALIAN_PINE'], shrine: TEMPLE_THEN_CHURCH },
    ARMENIANS: { layout: 'piazza', trees: ['CYPRESS', 'BUSH_TREE_B'], shrine: [[301, 'MONASTERY'], [ALWAYS, 'GREEK_MONASTERY_AGE3']] },
    GEORGIANS: { layout: 'piazza', trees: ['CYPRESS', 'OAK'], shrine: [[337, 'MONASTERY'], [ALWAYS, 'GREEK_MONASTERY_AGE3']] },
    CELTS: { layout: 'abbey', trees: WEST_EUROPE, shrine: church(450) },
    SLAVIC: { layout: 'krom', trees: NORTH_WOODS, shrine: church(988) },
    LITHUANIANS: { layout: 'krom', trees: NORTH_WOODS, shrine: church(1387) },
    VIKINGS: { layout: 'gables', trees: NORTH_WOODS, shrine: church(1000) },
    DANES: { layout: 'gables', trees: NORTH_WOODS, shrine: church(965) },
    VARANGIANS: { layout: 'gables', trees: NORTH_WOODS, shrine: church(988) },

    ORIE: { layout: 'medina', trees: DESERT, shrine: MOSQUE },
    EGYPT: { layout: 'nile', trees: DESERT, shrine: [[640, 'ORIE_MONASTERY_AGE3'], [ALWAYS, 'MONASTERY']] },
    BABYLON: { layout: 'ziggurat', trees: ['PALM', 'WILLOW'], shrine: [[640, 'ORIE_MONASTERY_AGE3'], [ALWAYS, 'MONASTERY']] },
    BERBER: { layout: 'medina', trees: DESERT, shrine: [[680, 'ORIE_MONASTERY_AGE3'], [ALWAYS, 'GREEK_MONASTERY_AGE3']] },
    TURKS: { layout: 'medina', trees: ['CYPRESS', 'BUSH_TREE_B'], shrine: [[1071, 'MONASTERY'], [ALWAYS, 'GREEK_MONASTERY_AGE3']] },
    PERSIAN: { layout: 'medina', trees: ['CYPRESS', 'BUSH_TREE_B'], shrine: [[640, 'ORIE_MONASTERY_AGE3'], [ALWAYS, 'MONASTERY']], ornaments: ['SCEN_FIRE_SHRINE'] },
    CENTRAL_ASIA: { layout: 'medina', trees: ['WILLOW', 'BUSH_TREE_B'], shrine: [[750, 'MONASTERY'], [ALWAYS, 'PERSIAN_MONASTERY_AGE3']] },
    MUGHAL: { layout: 'medina', trees: ['CYPRESS', 'PALM'], shrine: [[1200, 'ORIE_MONASTERY_AGE3'], [ALWAYS, 'INDI_MONASTERY_AGE3']] },
    SASANIAN: { layout: 'round', trees: ['CYPRESS', 'BUSH_TREE_B'], shrine: TEMPLE, ornaments: ['SCEN_FIRE_SHRINE'] },

    INDIA: { layout: 'mandala', trees: ['PALM'], shrine: TEMPLE, ornaments: ['SCEN_REKHADEUL_TEMPLE'] },
    GURJARAS: { layout: 'mandala', trees: ['BUSH_TREE_B', 'ACACIA'], shrine: TEMPLE, ornaments: ['SCEN_REKHADEUL_TEMPLE'] },
    BENGALIS: { layout: 'mandala', trees: ['PALM', 'LUSH_BAMBOO'], shrine: TEMPLE, ornaments: ['SCEN_REKHADEUL_TEMPLE'] },
    BURMESE: { layout: 'mandala', trees: TROPICS, shrine: TEMPLE, ornaments: ['SCEN_BUDDHA_STATUE'] },
    KHMER: { layout: 'mandala', trees: TROPICS, shrine: TEMPLE, ornaments: ['SCEN_BUDDHA_STATUE'] },
    MALAY: { layout: 'alun', trees: TROPICS, shrine: TEMPLE, ornaments: ['SCEN_PAGODA_A', 'SCEN_PAGODA_B'] },

    MAYANS: { layout: 'plaza', trees: ['JUNGLE', 'RAINFOREST'], shrine: TEMPLE },
    AMERICA: { layout: 'plaza', trees: ['BUSH_TREE_B', 'CACTUS'], shrine: TEMPLE },
    INCA: { layout: 'plaza', trees: ['BUSH_TREE_B'], shrine: TEMPLE },
    MUISCA: { layout: 'plaza', trees: ['WAX_PALM', 'BUSH_TREE_A'], shrine: TEMPLE },
    TUPI: { layout: 'plaza', trees: TROPICS, shrine: TEMPLE },
    MAPUCHE: { layout: 'plaza', trees: ['MONKEY_PUZZLE'], shrine: TEMPLE },

    AFRICA: { layout: 'twin', trees: SAVANNA, shrine: [[1000, 'MONASTERY'], [ALWAYS, 'TOWN_CENTER']], huts: ROUND_HUTS },
    ETHIOPIANS: { layout: 'hamlet', trees: ['ACACIA', 'BUSH_TREE_B'], shrine: [[330, 'EAST_MONASTERY_AGE3'], [ALWAYS, 'SCEN_CUSHITE_PYRAMIDS']], huts: ROUND_HUTS },

    MONGOL: { layout: 'khuree', trees: STEPPE_TREES },
    XIANBEI: { layout: 'halfcamp', trees: STEPPE_TREES, shrine: [[400, 'SCEN_PAGODA_E'], [ALWAYS, 'MILL']] },
    CUMAN: { layout: 'halfcamp', trees: STEPPE_TREES, shrine: [[922, 'MONASTERY'], [ALWAYS, 'MILL']] },
    HUNS: { layout: 'halfcamp', trees: STEPPE_TREES, shrine: [[ALWAYS, 'MILL']] },
};

const SEG = SIEGE_CITY_SEG.small_city, HALF = SEG + 2.5;
/** 房屋离墙留两格 */
const EDGE = SEG;

export function townFootprint(b: string): number {
    return DE_BUILDING_FOOTPRINT[b]?.[0] ?? DE_BUILDING_FOOTPRINT[`WEST_${b}_AGE2`]?.[0] ?? DE_BUILDING_FOOTPRINT[`WEST_${b}_AGE3`]?.[0] ?? 2;
}

export function siegeTownPlan(o: { style: string; rnd: () => number; year?: number | null; castle?: string | null }): SiegeCityPlan {
    const { rnd } = o;
    const baseStyle: TownStyle = TOWN_STYLES[o.style] ?? { layout: 'market', trees: WEST_EUROPE, shrine: TEMPLE };
    const islamicNow = (o.style === 'EGYPT' || o.style === 'BABYLON') && o.year != null && o.year >= 640;
    const s: TownStyle = islamicNow ? { ...baseStyle, layout: 'medina' } : baseStyle;
    const plan: SiegeCityPlan = { seg: SEG, main: [], aux: [], decor: [], props: [] };
    // 整座城沿两条街互换方向；东方的城北面永远朝画面上方，其余再随机左右、上下翻
    const eastern = ['county', 'lanes', 'oasis', 'halfcamp', 'nile', 'ziggurat'].includes(s.layout);
    const swap = rnd() < 0.5, fx = rnd() < 0.5 ? -1 : 1, fy = !eastern && rnd() < 0.5 ? -1 : 1;
    const world = (x: number, y: number): [number, number] => swap ? [fy * y, fx * x] : [fx * x, fy * y];

    // 地面：街道、广场、菜园，写成格坐标的 SVG 图形
    const roads: string[] = [], fields: string[] = [], waters: string[] = [];
    const rect = (x0: number, x1: number, y0: number, y1: number): string => {
        const [a0, b0] = world(x0, y0), [a1, b1] = world(x1, y1);
        return `<rect x="${Math.min(a0, a1).toFixed(2)}" y="${Math.min(b0, b1).toFixed(2)}" width="${Math.abs(a1 - a0).toFixed(2)}" height="${Math.abs(b1 - b0).toFixed(2)}" fill="#fff"/>`;
    };
    const ringRoad = (x: number, y: number, r: number, w = 1.3): void => {
        const [a, bb] = world(x, y);
        roads.push(`<circle cx="${a}" cy="${bb}" r="${r}" fill="none" stroke="#fff" stroke-width="${w}"/>`);
    };
    const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)];
    const taken: Array<[x0: number, x1: number, y0: number, y1: number]> = [];
    const clear = (x0: number, x1: number, y0: number, y1: number): boolean =>
        Math.max(-x0, x1, -y0, y1) <= EDGE + 0.5 && taken.every(([a0, a1, b0, b1]) => x0 >= a1 || x1 <= a0 || y0 >= b1 || y1 <= b0);
    const snap = (v: number, size: number): number => size % 2 ? Math.floor(v) + 0.5 : Math.round(v);
    const put = (list: PlanBuilding[], b: string, x: number, y: number, age = b === 'MONASTERY' || b === 'UNIVERSITY' ? 'AGE3' : 'AGE2'): boolean => {
        const size = townFootprint(b), h = size / 2, cx = snap(x, size), cy = snap(y, size);
        if (!clear(cx - h, cx + h, cy - h, cy + h)) return false;
        taken.push([cx - h, cx + h, cy - h, cy + h]);
        const [a, bb] = world(cx, cy);
        list.push({ b, age, a, bb });
        return true;
    };
    /** 大建筑：原位放不下就近挪 */
    const site = (b: string, x: number, y: number, list = plan.main): void => {
        for (let r = 0; r <= 6; r += 0.5) for (let k = 0; k < (r ? 12 : 1); k++) {
            const t = k / 12 * Math.PI * 2;
            if (put(list, b, x + Math.cos(t) * r, y + Math.sin(t) * r)) return;
        }
    };
    /** 留空：街道、广场、院子 */
    const keep = (x0: number, x1: number, y0: number, y1: number): void => { taken.push([x0, x1, y0, y1]); };
    /** 街道、广场：留空并铺路面 */
    const road = (x0: number, x1: number, y0: number, y1: number): void => {
        keep(x0, x1, y0, y1);
        const m = Math.min(x1 - x0, y1 - y0) >= 2 ? 0.35 : 0;
        const inside = (v: number): number => Math.max(-HALF - 0.5, Math.min(HALF + 0.5, v));
        roads.push(rect(inside(x0 + m), inside(x1 - m), inside(y0 + m), inside(y1 - m)));
    };
    const prop = (asset: string, x: number, y: number, scale = 1, more: Partial<PlanProp> = {}): void => {
        const [a, bb] = world(x, y);
        plan.props.push({ asset, a, bb, scale, ...more });
    };
    /** 种树：只种在没有房屋的空地 */
    const tree = (x: number, y: number): void => {
        if (!clear(x - 0.6, x + 0.6, y - 0.6, y + 0.6)) return;
        taken.push([x - 0.6, x + 0.6, y - 0.6, y + 0.6]);
        prop(pick(s.trees), x, y, 0.8 + rnd() * 0.2);
    };
    const pasture = (x: number, y: number): void => {
        if (!clear(x - 2, x + 2, y - 2, y + 2)) return;
        keep(x - 2, x + 2, y - 2, y + 2);
        prop('RESOURCE:PASTURE_SUMMER', x, y, 1, { flat: true });
    };
    const dwellings = s.huts;
    const home = (x: number, y: number, b = 'HOUSE'): boolean => put(plan.decor, b, x, y);
    const year = o.year ?? null;
    const shrine = (s.shrine ?? TEMPLE).filter(([from]) => year === null || year >= from).sort((p, q) => year === null ? 0 : q[0] - p[0])[0]?.[1] ?? 'MONASTERY';
    /** 四座城门通到城心的大街 */
    const cross = (w = 2): void => { road(-w, w, -HALF, HALF); road(-HALF, HALF, -w, w); };

    /** 一块街坊：房屋沿四边，中间剩下的种树；missing＝空宅地比例 */
    const block = (x0: number, x1: number, y0: number, y1: number, missing: number, garden = 0.5): void => {
        for (let x = x0 + 1; x <= x1 - 1; x += 2) for (const y of y1 - y0 >= 4 ? [y0 + 1, y1 - 1] : [y0 + 1]) if (rnd() >= missing) home(x, y);
        for (let y = y0 + 3; y <= y1 - 3; y += 2) for (const x of x1 - x0 >= 4 ? [x0 + 1, x1 - 1] : [x0 + 1]) if (rnd() >= missing) home(x, y);
        // 院子够大就辟一块菜园，小院只种树
        if (garden >= 0.5 && x1 - x0 >= 7 && y1 - y0 >= 6) fields.push(rect(x0 + 2.3, x1 - 2.3, y0 + 2.3, y1 - 2.3));
        else for (let x = x0 + 3; x <= x1 - 3; x += 1.7) for (let y = y0 + 3; y <= y1 - 3; y += 1.7) if (rnd() < garden) tree(x, y);
    };
    /** 方格街坊：从大街往外数，每块 wu×wv，块间留巷 */
    const grid = (wu: number, wv: number, lane: number, missing = 0.03, garden = 0.4, southOnly = false): void => {
        const start = 2;
        for (const e of [-1, 1]) {
            for (let u = start + wu; u < EDGE - 1; u += wu + lane) roads.push(rect(e * (u + 0.4), e * (u + lane - 0.4), southOnly ? 0 : -EDGE, EDGE));
            for (let v = start + wv; v < EDGE - 1; v += wv + lane) if (e > 0 || !southOnly) roads.push(rect(-EDGE, EDGE, e * (v + 0.4), e * (v + lane - 0.4)));
        }
        for (const sx of [-1, 1]) for (const sy of [-1, 1])
            for (let u = start; u + 2 <= EDGE; u += wu + lane) for (let v = start; v + 2 <= EDGE; v += wv + lane) {
                const u1 = Math.min(EDGE, u + wu), v1 = Math.min(EDGE, v + wv);
                block(sx > 0 ? u : -u1, sx > 0 ? u1 : -u, sy > 0 ? v : -v1, sy > 0 ? v1 : -v, missing, garden);
            }
    };
    /** 自然长成的街坊：一层层错开着劈，街巷宽窄不齐 */
    const grown = (leaf: number, lane: number, missing: number, garden: number): void => {
        const split = (x0: number, x1: number, y0: number, y1: number, depth: number): void => {
            const w = x1 - x0, h = y1 - y0;
            if (w < 2 || h < 2) return;
            if (Math.max(w, h) <= leaf) return block(x0, x1, y0, y1, missing, garden);
            const gap = depth < 2 ? lane : Math.max(1, lane - 1);
            const cut = 2 * Math.round(Math.max(w, h) * (0.35 + rnd() * 0.3) / 2);
            const m = gap > 1 ? 0.35 : 0.1;
            roads.push(w >= h ? rect(x0 + cut + m, x0 + cut + gap - m, y0, y1) : rect(x0, x1, y0 + cut + m, y0 + cut + gap - m));
            if (w >= h) { split(x0, x0 + cut, y0, y1, depth + 1); split(x0 + cut + gap, x1, y0, y1, depth + 1); }
            else { split(x0, x1, y0, y0 + cut, depth + 1); split(x0, x1, y0 + cut + gap, y1, depth + 1); }
        };
        for (const [x0, x1] of [[-EDGE, -2], [2, EDGE]]) for (const [y0, y1] of [[-EDGE, -2], [2, EDGE]]) split(x0, x1, y0, y1, 0);
    };
    /** 房屋围着一点排成圆弧 */
    const arc = (cx: number, cy: number, r: number, step: number, missing: number, what: readonly string[] = ['HOUSE'], spokes = 0): void => {
        const count = Math.floor(2 * Math.PI * r / step);
        for (let k = 0; k < count; k++) {
            const t = (k + 0.5) / count * Math.PI * 2;
            if (rnd() < missing) continue;
            // 放射街：每条街的中线两侧各让一格半
            if (spokes) { const off = Math.abs(((t / (Math.PI * 2) * spokes) % 1 + 1.5) % 1 - 0.5) / spokes * Math.PI * 2; if (off * r < 1.6) continue; }
            home(cx + Math.cos(t) * r, cy + Math.sin(t) * r, pick(what));
        }
    };
    /** 方形环街两侧的房屋 */
    const squareRow = (r: number, missing: number, step = 2): void => {
        for (let u = -r; u <= r; u += step) for (const e of [-1, 1]) {
            if (rnd() >= missing) home(u, e * r);
            if (Math.abs(u) < r && rnd() >= missing) home(e * r, u);
        }
    };
    const orchard = (n: number): void => { for (let k = 0; k < n; k++) tree((rnd() * 2 - 1) * EDGE, (rnd() * 2 - 1) * EDGE); };

    /** 北面衙署：大堂、两厢、前庭，庭前一对谯楼 */
    const yamen = (y: number): void => {
        put(plan.main, o.castle ?? 'TOWN_CENTER', 0, y);
        for (const e of [-1, 1]) {
            home(e * 5, y - 1); home(e * 5, y + 1); home(e * 5, y + 4);
            put(plan.aux, 'TOWER', e * 3.5, y + 6.5);
        }
        road(-4, 4, y + 2, y + 9);
        keep(-7.6, 7.6, y - 4, y + 7);
    };
    /** 寺院：主塔或主殿居中，三面廊房，院里有树 */
    const cloister = (b: string, x: number, y: number): void => {
        const size = townFootprint(b), r = size / 2 + 2.4;
        site(b, x, y);
        for (const e of [-1, 1]) for (const f of [-1, 1]) tree(x + e * (size / 2 + 1), y + f * (size / 2 + 1));
        keep(x - r, x + r, y - r, y + r);
    };

    switch (s.layout) {
        case 'county':
        case 'lanes': {
            yamen(-12);
            cross();
            site('MARKET', -5, 5);
            cloister(shrine, 13, 13);
            site('BARRACKS', -11.5, -15.5);
            site('STABLE', -11.5, -10.5);
            site('ARCHERY_RANGE', -16.5, -15.5);
            road(-19, -14, -13, -8);                      // 校场
            site('BLACKSMITH', 11.5, -6.5);
            if (shrine !== 'MILL') site('MILL', 17, -17);
            if (s.layout === 'county') grid(8, 4, 2, 0.04, 0);
            else {
                // 一排排长屋，巷子全朝一个方向
                for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (let v = 3; v <= EDGE - 1; v += 4)
                    for (let u = 3; u <= EDGE - 1; u += 2) if (u !== 11 && rnd() > 0.06) home(sx * u, sy * v);
                for (const e of [-1, 1]) for (let v = 5; v < EDGE; v += 4) roads.push(rect(-EDGE, EDGE, e * (v - 0.6), e * (v + 0.6)));
                for (const e of [-1, 1]) for (let v = 5; v < EDGE; v += 4) for (let u = 4; u < EDGE; u += 3) if (rnd() < 0.4) tree(e * u, (rnd() < 0.5 ? -1 : 1) * v);
            }
            orchard(26);
            break;
        }
        case 'castle': {
            put(plan.main, o.castle ?? 'TOWN_CENTER', 0, 0);
            for (const e of [-1, 1]) for (const f of [-1, 1]) { put(plan.aux, 'TOWER', e * 4.5, f * 4.5); tree(e * 3.2, f * 3.2); }
            keep(-5.5, 5.5, -5.5, 5.5);
            // 武家宅：各有园子，屋距放宽
            road(-1.5, 1.5, 5, HALF); road(5, HALF, -1.5, 1.5); road(-HALF, -5, -1.5, 1.5); road(-1.5, 1.5, -HALF, -5);
            for (const e of [-1, 1]) roads.push(rect(-5.6, 5.6, e * 5.2, e * 6.6), rect(e * 5.2, e * 6.6, -6.6, 6.6), rect(-12, 12, e * 11, e * 12.2), rect(e * 11, e * 12.2, -12, 12));
            roads.push(rect(-EDGE, EDGE, 15.8, 16.8));
            site('BARRACKS', -8.5, -7.5); site('STABLE', 8.5, -7.5); site('ARCHERY_RANGE', -8.5, 7.5);
            for (const u of [-10, -7, -4, 4, 7, 10]) for (const e of [-1, 1]) { home(u, e * 8); home(e * 8, u); }
            for (const u of [-9, -5.5, 5.5, 9]) for (const e of [-1, 1]) { tree(u, e * 10); tree(e * 10, u); }
            // 寺社集在城北一线
            cloister(shrine, -12, -16);
            for (const b of s.ornaments ?? []) site(b, -12, -12.5, plan.decor);
            cloister(shrine, 9, -16);
            keep(-13, 13, -13, -11);
            // 町屋：临街长排
            site('MARKET', 5, 14); site('BLACKSMITH', -14.5, 5.5); site('MILL', 16, -6);
            for (const v of [12, 14, 18]) for (let u = -18; u <= 18; u += 2) if (u % 12 !== 0 && rnd() > 0.05) home(u, v);
            for (const v of [13, 15, 18]) for (let u = -8; u <= 9; u += 2) for (const e of [-1, 1]) if (rnd() > 0.1) home(e * v, u);
            orchard(36);
            break;
        }
        case 'hippo': {
            cross();
            const stupa = s.ornaments?.[0] === 'SANCHI_STUPA';
            // 广场：东南角贴着十字街，四边是柱廊、神庙、议事厅
            if (stupa) { site('SANCHI_STUPA', -7, 7); keep(-12, -2, 2, 12); }
            else (s.ornaments ?? []).forEach((b, k) => put(plan.decor, b, k ? 10.5 : 6, 5));
            road(2, 13, 2, 8);
            site('MARKET', 5, 10); site('TOWN_CENTER', 15, 5); site(shrine, 10.5, 10.5);
            if (o.style === 'THRACIAN') {
                // 塞乌托波利：设防的王宫占城角
                site('TOWN_CENTER', -15, -15);
                for (const [x, y] of [[-11.5, -18.5], [-11.5, -11.5], [-18.5, -11.5]]) put(plan.aux, 'TOWER', x, y);
                keep(-EDGE, -11, -EDGE, -11);
            }
            site('BARRACKS', -15.5, 15.5); site('STABLE', -15.5, 10.5); site('ARCHERY_RANGE', -10.5, 16.5); site('BLACKSMITH', 15.5, -15.5); site('MILL', 17, 17);
            grid(8, 4, 2, 0.03, 0);
            orchard(24);
            break;
        }
        case 'villages': {
            site(shrine, 0.5, 0.5); site('TOWN_CENTER', 5, -1);
            for (const [k, b] of (s.ornaments ?? []).entries()) site(b, -4 - k * 2, 3, plan.decor);
            road(-7, 7, -4, 5); cross(1.5);
            const camps = ['BARRACKS', 'STABLE', 'MARKET', 'ARCHERY_RANGE'];
            ([[-11, -11], [11.5, -11], [11, 11.5], [-11.5, 11]] as const).forEach(([x, y], k) => {
                site(camps[k], x, y);
                ringRoad(x, y, 5.7); arc(x, y, 4.2, 2.9, 0.08); arc(x, y, 7.2, 3.2, 0.25);
            });
            site('BLACKSMITH', 0.5, -10.5); site('MILL', 0, 12);
            orchard(70);
            break;
        }
        case 'forum': {
            const roman = o.style === 'ROMA';
            // 南北大街到广场为止，正对神庙
            road(-2, 2, -HALF, 2); road(-HALF, HALF, -2, 2); road(-2, 2, 15, HALF);
            site(shrine, 0.5, 12.5); site('TOWN_CENTER', -9, 5); site('MARKET', 9, 5);
            road(-7, 7, 2, 11);
            if (roman) {
                site('AMPHITHEATRE', 15.5, 15.5, plan.decor); keep(12, EDGE, 12, EDGE);
                site('BARRACKS', -15.5, -15.5); site('STABLE', -9.5, -15.5);
            } else {
                site('BARRACKS', 15.5, 15.5); site('STABLE', 9.5, 15.5);
                cloister('MONASTERY', -10, -10);
            }
            site('BLACKSMITH', 15.5, -9.5); site('ARCHERY_RANGE', -15.5, -9.5); site('MILL', -17, 17);
            if (roman) grid(4, 4, 2, 0.02, 0);
            else grown(8, 2, 0.12, 0.6);
            orchard(roman ? 14 : 40);
            break;
        }
        case 'market': {
            // 集市广场：街在这里放宽，一头市集，一头教堂带墓园
            site('MARKET', -6, 0); site(shrine, 7.5, -4.5);
            for (const [x, y] of [[4.5, -7], [10.5, -6.5], [10.5, -2.5]]) tree(x, y);
            keep(3.5, 11, -8, -1.5); road(-4, 8, -2, 5); road(-9, 3, 2, 5);
            cross(1.5);
            site('TOWN_CENTER', -15, -15); site('STABLE', -10.5, -16.5); site('BARRACKS', -16.5, -10.5);
            put(plan.aux, 'TOWER', -12.5, -12.5); keep(-14, -11, -14, -11);
            site('BLACKSMITH', 15.5, 4.5); site('MILL', 16, 16); site('ARCHERY_RANGE', -4.5, 17.5);
            grown(9, 2, 0.12, 0.75);
            orchard(46);
            break;
        }
        case 'rynek': {
            // 正方广场，四面一圈连排民居，八条街从四角四边出去
            put(plan.main, 'MARKET', 0, 0); road(-6, 6, -6, 6);
            cross(1.5);
            for (let u = -7; u <= 7; u += 2) for (const e of [-1, 1]) for (const r of [7, 9]) { home(u, e * r); home(e * r, u); }
            road(-12, 12, -12, -10); road(-12, 12, 10, 12); road(-12, -10, -12, 12); road(10, 12, -12, 12);
            cloister(shrine, 15, -15);
            site(o.castle ?? 'TOWN_CENTER', -15, -15); site('BARRACKS', -15.5, 15.5); site('STABLE', -15.5, 4.5); site('BLACKSMITH', 15.5, 15.5); site('ARCHERY_RANGE', 4.5, 15.5); site('MILL', -4, -16);
            for (const e of [-1, 1]) for (const r of [13, 18]) for (let u = -18; u <= 18; u += 2) {
                if (Math.abs(u) % 8 === 2 && r === 13) continue;
                if (rnd() > 0.1) home(u, e * r);
                if (rnd() > 0.1) home(e * r, u);
            }
            orchard(40);
            break;
        }
        case 'piazza': {
            site(shrine, 5.5, -4.5); site('TOWN_CENTER', -5, -5); site('MARKET', 6, 6);
            road(-3, 4, -7, -2); road(-7, 3.5, -2, 7);
            cross(1.5);
            site('BARRACKS', -15.5, 15.5); site('STABLE', -10.5, 16.5); site('BLACKSMITH', 15.5, 12.5); site('ARCHERY_RANGE', 14.5, -16.5); site('MILL', -17, -8);
            // 城里豪门的塔楼
            for (const [x, y] of [[-9, -10], [10, -9], [12, 5], [-10, 8], [4, 13], [-5, -14]]) if (rnd() > 0.2) put(plan.aux, 'TOWER', x, y);
            grown(6, 2, 0.05, 0.3);
            orchard(22);
            break;
        }
        case 'abbey': {
            site(shrine, 0.5, 0.5);
            for (let k = 0; k < 9; k++) tree(Math.cos(k * 0.7) * 3.6, Math.sin(k * 0.7) * 3.6);
            put(plan.aux, 'TOWER', 3.5, -2.5);
            keep(-4.5, 4.5, -4.5, 4.5); road(5, HALF, -1.5, 1.5); road(-HALF, -5, -1.5, 1.5); road(-1.5, 1.5, 5, HALF); road(-1.5, 1.5, -HALF, -5);
            ringRoad(0, 0, 5.2); ringRoad(0, 0, 9.2); ringRoad(0, 0, 16.5);
            site('MARKET', 13, 3.5); site('TOWN_CENTER', -10, -11); site('BARRACKS', -15.5, 13.5); site('STABLE', -11.5, 16.5); site('BLACKSMITH', 9.5, -9.5); site('ARCHERY_RANGE', 15.5, -15.5); site('MILL', 8, 14);
            arc(0, 0, 7, 2.9, 0.04); arc(0, 0, 11.4, 2.9, 0.06); arc(0, 0, 14.6, 3, 0.12); arc(0, 0, 18.4, 3.2, 0.2);
            pasture(17, 17); pasture(-17, -17);
            orchard(60);
            break;
        }
        case 'krom': {
            // 堡占一角：堡、教堂、兵营在一处，箭楼围着；堡门前是集市
            const k = -14.5;
            put(plan.main, o.castle ?? 'TOWN_CENTER', k - 1, k - 1);
            site(shrine, -9.5, -15.5); site('BARRACKS', -15.5, -9.5);
            for (const [x, y] of [[-6.5, -18.5], [-6.5, -12.5], [-6.5, -6.5], [-12.5, -6.5], [-18.5, -6.5]]) put(plan.aux, 'TOWER', x, y);
            for (const [x, y] of [[-10, -11], [-11, -9], [-9, -8], [-17, -8], [-8, -17]]) home(x, y);
            keep(-HALF, -6, -HALF, -6);
            site('MARKET', -2, -2); road(-6, 2, -6, 2);
            cross(1.5);
            site('STABLE', 8.5, -15.5); site('BLACKSMITH', -14.5, 9.5); site('MILL', 16, 16); site('ARCHERY_RANGE', 14.5, 3.5);
            // 民居围着堡一弯弯排开，每户带园子
            for (const r of [23.5, 30.9]) ringRoad(k, k, r, 1.4);
            for (const r of [18.6, 21, 26, 28.4, 33.4, 35.8]) arc(k, k, r, 2.7, 0.14);
            pasture(17, 11);
            orchard(60);
            break;
        }
        case 'gables': {
            // 一条长街贯通两门，木屋山墙临街，屋后是作坊和园地
            cross(1.5); road(-HALF, HALF, 9, 11.4);
            for (const e of [-1, 1]) for (const y of [15, -12]) fields.push(rect(e * 3, e * 7.5, y - 1.2, y + 1.2));
            site('TOWN_CENTER', -6, -5); site('MARKET', 6, 4); site(shrine, 8.5, -11.5);
            for (let k = 0; k < 6; k++) tree(8.5 + Math.cos(k) * 3, -11.5 + Math.sin(k) * 3);
            site('BARRACKS', -15.5, -9.5); site('BLACKSMITH', -9.5, 13.5); site('STABLE', 15.5, -9.5); site('ARCHERY_RANGE', -9.5, -11.5); site('MILL', 17, 17);
            for (const y of [-3, 3, 7, 13]) for (let u = -18; u <= 18; u += 2.5) if (rnd() > 0.05) home(u, y);
            for (const y of [-7, 17]) for (let u = -18; u <= 18; u += 3) if (rnd() > 0.45) home(u, y);
            for (const x of [-16, -11, -5, 3.6, 13, 17]) pasture(x, -16.8);
            orchard(60);
            break;
        }
        case 'medina': {
            const arch = shrine;
            site(arch, 0.5, -4.5); road(-4, 5, -7, -2.6);
            // 巴扎：一条街两边铺面不断
            road(-HALF, HALF, -1, 1); road(-1, 1, 1, HALF); road(-1, 1, -HALF, -7);
            keep(-2, 3, -3, 0);
            site('MARKET', -6, 3); site('BLACKSMITH', 8.5, 2.5);
            for (let u = -18; u <= 18; u += 2) { home(u, 2); home(u, -2); }
            // 内堡占一角
            site('TOWN_CENTER', 16, -16); site('BARRACKS', 11.5, -17.5); site('STABLE', 17.5, -11.5);
            for (const [x, y] of [[9.5, -9.5], [9.5, -14.5], [14.5, -9.5]]) put(plan.aux, 'TOWER', x, y);
            road(9, 19.5, -19.5, -9);
            site('ARCHERY_RANGE', -16.5, 15.5); site('MILL', -16, -16);
            if (s.ornaments && (year ?? 0) < 900 && year !== null) for (const b of s.ornaments) site(b, 6, 9, plan.decor);
            // 庭园
            for (let x = 8; x <= 12; x += 1.4) for (let y = 11; y <= 15; y += 1.4) if (rnd() < 0.8) tree(x, y);
            keep(7, 13, 10, 16);
            grown(6, 1, 0.04, 0.12);
            orchard(16);
            break;
        }
        case 'round': {
            site(shrine, 0.5, 0.5);
            for (const [k, b] of (s.ornaments ?? []).entries()) site(b, 4 + k, -3.5, plan.decor);
            keep(-5, 5, -5, 5);
            ringRoad(0, 0, 4.6, 1.8); ringRoad(0, 0, 12); ringRoad(0, 0, 18.6);
            for (let k = 0; k < 4; k++) roads.push(`<rect x="-19" y="-0.9" width="38" height="1.8" fill="#fff" transform="rotate(${k * 45})"/>`);
            site('TOWN_CENTER', -4, -10); site('MARKET', 10, 5); site('BARRACKS', -10.5, 5.5); site('STABLE', 5.5, 11.5); site('BLACKSMITH', 10.5, -5.5);
            site('ARCHERY_RANGE', -5.5, 11.5); site('MILL', -11, -4);
            for (const r of [7.4, 9.9, 14, 16.6]) arc(0, 0, r, 2.7, 0.03, ['HOUSE'], 8);
            // 圆城外、方墙内的四角是园圃
            for (const e of [-1, 1]) for (const f of [-1, 1]) for (let u = 15; u < 19; u += 1.5) for (let v = 15; v < 19; v += 1.5) tree(e * u, f * v);
            break;
        }
        case 'oasis': {
            site(shrine, 0.5, -15.5); road(-4.5, 5.5, -19.5, -12);
            road(-2.5, 2.5, -13, HALF); road(-HALF, HALF, -1.5, 1.5);
            // 官署在街东，作坊和市集在街西
            site('TOWN_CENTER', 7, -7); site('BARRACKS', 12.5, -6.5); site('STABLE', 12.5, -11.5); road(3, 15, -13, -4);
            site('MARKET', -6, 5); site('BLACKSMITH', -6.5, -6.5); site('ARCHERY_RANGE', 15.5, 15.5); site('MILL', -17, 16);
            if (shrine === 'PURU_MONASTERY_AGE3') { site('SCEN_BUDDHA_STATUE', 6, 12, plan.decor); keep(3.5, 8.5, 9.5, 14.5); }
            grown(7, 1, 0.06, 0.15);
            orchard(24);
            break;
        }
        case 'mandala': {
            const lush = o.style === 'KHMER' || o.style === 'BURMESE' || o.style === 'BENGALIS';
            site(shrine, 0.5, 0.5);
            for (const b of s.ornaments ?? []) for (const [x, y] of [[-4, -4], [4, 4], [4, -4], [-4, 4]]) if (b !== 'SCEN_BUDDHA_STATUE' || x < 0 && y < 0) put(plan.decor, b, x, y);
            keep(-5.6, 5.6, -5.6, 5.6);
            cross(1.5);
            for (const r of [5.9, 10.4, 16.5]) roads.push(`<rect x="${-r}" y="${-r}" width="${r * 2}" height="${r * 2}" fill="none" stroke="#fff" stroke-width="1.3"/>`);
            // 庙前大街两边是市集和官署
            site('TOWN_CENTER', -9, -9); site('MARKET', 9, 9); site('BARRACKS', 15.5, -15.5); site('STABLE', 15.5, -10.5); site('ARCHERY_RANGE', -15.5, 15.5); site('BLACKSMITH', -10.5, 15.5); site('MILL', 17, 17);
            // 环街：7 内排，9.5～11.5 街，13、15 两排背靠背，17 街，外排
            squareRow(8, lush ? 0.3 : 0.05); squareRow(13, lush ? 0.35 : 0.06);
            squareRow(18, lush ? 0.4 : 0.15);
            if (!lush) squareRow(15, 0.12);
            orchard(lush ? 110 : 26);
            break;
        }
        case 'alun': {
            // 广场中央两棵大树；王宫在南，寺在西，市集在北
            for (const e of [-1, 1]) tree(e * 1.8, 0.5);
            keep(-6, 6, -5, 6);
            site('TOWN_CENTER', 0, 9); for (const e of [-1, 1]) { home(e * 4, 9); home(e * 4, 12); home(e, 13); }
            keep(-6, 6, 6, 15);
            site(shrine, -8.5, 0.5); site('MARKET', 0, -8);
            (s.ornaments ?? []).forEach((b, k) => site(b, -8, 4 + k * 3, plan.decor));
            cross(1.5);
            site('BARRACKS', 9.5, 5.5); site('STABLE', 9.5, -5.5); site('BLACKSMITH', 6.5, -13.5); site('ARCHERY_RANGE', 14.5, 14.5); site('MILL', -16, -16);
            for (const [x, y] of [[-12, -11], [13, -13], [15, 5], [-13, 13], [-4, -15], [10, 16], [-16, -3]]) { arc(x, y, 2.9, 2.9, 0.1); arc(x, y, 5.8, 3.6, 0.35); }
            orchard(120);
            break;
        }
        case 'barkhor': {
            site(shrine, 0.5, 0.5);
            for (const b of s.ornaments ?? []) site(b, 3.4, 0, plan.decor);
            keep(-4.6, 4.6, -4.6, 4.6);
            // 宗堡据城北，官署、兵营靠着它
            site('TOWN_CENTER', 0, -16); site('BARRACKS', -5.5, -16.5); site('STABLE', 6.5, -16.5);
            for (const e of [-1, 1]) put(plan.aux, 'TOWER', e * 9.5, -13.5);
            keep(-10, 10, -HALF, -13);
            arc(0, 0, 7, 2.6, 0.02, ['HOUSE'], 4);
            ringRoad(0, 0, 5.2, 1.5); ringRoad(0, 0, 9.2, 1.5);
            road(-1.5, 1.5, 4, HALF); road(-1.5, 1.5, -13, -4); road(4, HALF, -1.5, 1.5); road(-HALF, -4, -1.5, 1.5);
            site('MARKET', 11, 5); site('BLACKSMITH', -11.5, 4.5); site('MILL', 12, -6); site('ARCHERY_RANGE', -15.5, 15.5);
            arc(0, 0, 11.6, 2.8, 0.08); arc(0, 0, 14.4, 2.9, 0.15);
            grown(7, 2, 0.35, 0.3);
            orchard(24);
            break;
        }
        case 'plaza': {
            const andean = o.style === 'INCA', huts = o.style === 'TUPI' || o.style === 'MAPUCHE' || o.style === 'MUISCA';
            site(shrine, 8.5, 0.5);
            if (!huts) site(shrine, 0.5, -8.5, plan.aux);
            site('TOWN_CENTER', -8, 0); site('MARKET', 0, 9);
            road(-6, 7, -7, 7); keep(-10, 11, -11, 11);
            cross(1.5);
            site('BARRACKS', 14.5, -14.5); site('ARCHERY_RANGE', -14.5, 14.5); site('BLACKSMITH', 14.5, 13.5); site('MILL', -15, -15);
            if (huts) { arc(0, 0, 14, 3, 0.05); arc(0, 0, 18, 3.2, 0.15); }
            else if (andean || o.style === 'AMERICA') {
                // 印加的院落、中墨西哥的方格城区：四面房围一院，成行成列
                for (let x = -16; x <= 16; x += 8) for (let y = -16; y <= 16; y += 8) block(x - 3, x + 3, y - 3, y + 3, andean ? 0.04 : 0.12, 0.3);
            } else {
                // 玛雅院落：三四间围一小院，彼此散开
                for (let x = -16; x <= 16; x += 6.4) for (let y = -16; y <= 16; y += 6.4) {
                    const cx = x + rnd() * 1.6 - 0.8, cy = y + rnd() * 1.6 - 0.8, gone = Math.floor(rnd() * 5);
                    ([[0, -2], [2, 0], [0, 2], [-2, 0]] as const).forEach(([dx, dy], k) => { if (k !== gone) home(cx + dx, cy + dy); });
                }
            }
            orchard(andean ? 16 : 80);
            break;
        }
        case 'twin': {
            site(shrine, 5.5, -4.5); site('MARKET', -5, 5);
            road(-7, 3, -7, 3); road(-3, 8, -2, 8);
            cross(1.5);
            // 王家的一片：圆屋围着大屋，四周是林子
            const [x, y] = [-12.5, -12.5];
            site('TOWN_CENTER', x, y);
            arc(x, y, 4.6, 2.9, 0.05, dwellings); for (let k = 0; k < 18; k++) tree(x + Math.cos(k * 0.35) * 6.9, y + Math.sin(k * 0.35) * 6.9);
            keep(-HALF, -5.5, -HALF, -5.5);
            site('BARRACKS', 15.5, -15.5); site('STABLE', 15.5, -10.5); site('BLACKSMITH', -15.5, 12.5); site('ARCHERY_RANGE', 14.5, 15.5); site('MILL', 5, 16);
            grown(6, 2, 0.05, 0.1);
            orchard(16);
            break;
        }
        case 'hamlet': {
            site(shrine, 0.5, 0.5); road(-4, 5, -4, 5);
            site('TOWN_CENTER', -8, -7); site('MARKET', 8, 7);
            cross(1.5);
            const jobs = ['BARRACKS', 'STABLE', 'BLACKSMITH', 'ARCHERY_RANGE'];
            ([[-15, 6], [8, -14], [15.5, -5], [-7, 15]] as const).forEach(([x, y], k) => site(jobs[k], x, y));
            site('MILL', 16, 16);
            for (const [x, y] of [[-15, -14], [-7, 7], [14, 13], [15, -14], [-15, 14], [6, 15], [7, -7], [-6, -15], [-14, -3]]) arc(x, y, 3, 2.7, 0.12, rnd() < 0.7 ? dwellings : ['HOUSE']);
            orchard(80);
            break;
        }
        case 'nile': {
            // 古埃及神庙州城（据卡洪城、阿玛纳、埃勒凡丁）：中轴圣道通城北围合神庙圣域与圣湖，两翼与南面为正交泥砖排屋
            cross(2);
            // 长方形圣湖先留水，再把神庙与生命之屋落入圣域内，最后铺石板与锁禁建区
            keep(8, 16, -15, -9);
            waters.push(rect(8.5, 15.5, -14.5, -9.5));
            site(shrine, -3.5, -13.5);
            site('UNIVERSITY', 4.5, -13.5);
            put(plan.aux, 'TOWER', -3.5, -7.5);
            put(plan.aux, 'TOWER', 3.5, -7.5);
            roads.push(rect(-7.5, 7.5, -17.5, -8.5));
            // 圣湖北岸两排泥砖附屋，湖边仍留通道，神庙前庭不进民居。
            block(8, 16, -19, -15, 0, 0);
            keep(-7.5, 16.5, -17.5, -8.5);
            for (const y of [-5, 3, 8, 13, 17]) { tree(-3.2, y); tree(3.2, y); }
            // 州署官邸、皇家粮仓与北翼祭司/工匠泥砖街坊
            site('TOWN_CENTER', -12, -13);
            site('MILL', -16, -16); site('MILL', -16, -12);
            site('MARKET', -5, 5);
            site('BARRACKS', 13.5, -3.5); site('STABLE', 15.5, 5.5); site('BLACKSMITH', 10.5, 5.5);
            site('ARCHERY_RANGE', -14.5, 5.5);
            roads.push(rect(-19, -8, -8.2, -7.0), rect(2.2, 19, -8.2, -7.0));
            block(-19, -9, -19, -9, 0.04, 0);
            block(-19, -9, -8, -2, 0.04, 0);
            block(-9, -2, -7.5, -2, 0.04, 0);
            block(2.5, 19, -7.5, -2, 0.04, 0);
            block(16.5, 19.5, -19, -9, 0.06, 0);
            grid(8, 4, 2, 0.04, 0, true);
            for (const sx of [-1, 1]) for (let u = 4; u <= 18; u += 4) for (let v = 4; v <= 18; v += 4) if (rnd() < 0.12) tree(sx * u, v);
            orchard(10);
            break;
        }
        case 'ziggurat': {
            // 两河流域神庙小城（据乌尔城、亚述城考古平面）：偏轴游行大道旁立高台塔庙大院，其余为密集曲巷内院
            road(-1.5, 2.5, -HALF, HALF);
            road(-HALF, HALF, -1.5, 1.5);
            // 先落塔庙、主神殿、三角塔楼、神庙库房与祭司居舍，再铺紧致圣域石板地面并锁住禁建区
            site('BABYLON_CASTLE_AGE3', -10, -11);
            site(shrine, -15.5, -15.5);
            site('MILL', -15.5, -9);
            for (const [x, y] of [[-17.5, -4.5], [-3.5, -4.5], [-3.5, -17.5]]) put(plan.aux, 'TOWER', x, y);
            home(-10, -16); home(-6, -15); home(-6, -7); home(-11, -7);
            roads.push(rect(-16.5, -3.5, -17.5, -5.5));
            keep(-16.5, -3.5, -17.5, -5.5);
            // 王室官署、兵营与马厩
            site('TOWN_CENTER', 9, -9);
            site('BARRACKS', 15.5, -14.5); site('STABLE', 15.5, -8.5);
            site('MARKET', 7, 6);
            site('BLACKSMITH', -6.5, 5.5); site('ARCHERY_RANGE', -14.5, 14.5); site('MILL', 16, 16);
            // 城内引水渠
            keep(12, 16, 2, 18);
            waters.push(rect(12.6, 14.4, 2, 17.5));
            for (let y = 4; y <= 16; y += 3) tree(15.5, y);
            grown(6, 1, 0.03, 0.06);
            orchard(12);
            break;
        }
        case 'khuree': {
            put(plan.main, 'YURT_L', 0.5, 0.5);
            keep(-4, 4, -4, 4);
            cross();
            // 固定房屋只有库房、作坊、市集几座
            for (const [b, x, y] of [['MARKET', 16, 16], ['STABLE', -16.5, 16.5], ['BLACKSMITH', 16.5, -16.5], ['MILL', -17, -17]] as const) site(b, x, y);
            for (const e of [-1, 1]) for (const f of [-1, 1]) put(plan.main, 'YURT_H', e * 4.5, f * 4.5);
            for (const [r, gap] of [[8.6, 2.9], [11.6, 2.9], [15.2, 3], [18.2, 3]]) arc(0, 0, r, gap, 0.02, TENTS);
            orchard(10);
            break;
        }
        case 'halfcamp': {
            yamen(-14); cross();
            for (const e of [-1, 1]) {
                put(plan.main, 'YURT_H', e * 13.5, -11.5);
                arc(e * 13, -11, 3.6, 2.9, 0, TENTS); arc(e * 13, -11, 6.5, 2.9, 0.08, TENTS);
            }
            keep(-HALF, HALF, -HALF, -2);
            site('MARKET', -5, 5); site('BARRACKS', 4.5, 4.5); cloister(shrine, 13, 13);
            site('STABLE', -16.5, 16.5); site('BLACKSMITH', -10.5, 16.5); pasture(-16, 11);
            grid(8, 4, 2, 0.08, 0, true);
            orchard(20);
            break;
        }
    }

    const paved = s.layout === 'hippo' || s.layout === 'forum' || s.layout === 'piazza' || s.layout === 'nile' || s.layout === 'ziggurat';
    plan.paths = [
        { tile: 'rm2', svg: fields.join('') },
        { tile: paved ? 'rd1' : 'ds5', svg: roads.join('') },
        { tile: 'wt5', svg: waters.join('') },
    ].filter((p) => p.svg);
    if (['medina', 'round', 'oasis', 'twin', 'nile', 'ziggurat'].includes(s.layout)) plan.ground = 'ds3';

    // 四角、四门内侧的箭塔
    for (const e of [-1, 1]) {
        for (const f of [-1, 1]) { const [a, bb] = world(e * 19.5, f * 19.5); plan.aux.push({ b: 'TOWER', age: 'AGE2', a, bb }); }
        for (const [x, y] of [[e * 19.5, e * 2.5], [e * -2.5, e * 19.5]]) { const [a, bb] = world(x, y); plan.aux.push({ b: 'TOWER', age: 'AGE2', a, bb }); }
    }
    // 出兵口定为 9 个：多的改作可攻打的房屋，少的由离城心不远不近的民居补
    if (plan.main.length > 9) plan.aux.push(...plan.main.splice(9));
    const byRing = plan.decor.filter((p) => /HOUSE|HUT|YURT/.test(p.b)).sort((p, q) => Math.abs(Math.hypot(p.a, p.bb) - 11) - Math.abs(Math.hypot(q.a, q.bb) - 11));
    for (const p of byRing) {
        if (plan.main.length >= 9) break;
        if (plan.main.every((m) => Math.hypot(m.a - p.a, m.bb - p.bb) > 7)) { plan.main.push(p); plan.decor.splice(plan.decor.indexOf(p), 1); }
    }
    plan.spots = planFreeSpots(plan, rnd, EDGE, clear, world);
    return plan;
}
