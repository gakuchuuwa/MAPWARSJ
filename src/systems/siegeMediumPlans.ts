import { SIEGE_CITY_SEG, resolveSiegeModPrefix, type SiegeCityPlan } from './siegeCityPlans';
import { createPlanKit, planBuildingFootprint } from './siegePlanKit';
import { cultureBridgeFamily } from './siegePlanBridges';

/**
 * 战术攻城战中城（47 格见方，seg = 21），覆盖全部 69 文化（含 53 个实有中城文化）。
 * 按真实历史与考古城市形态分 25 种格局设计：
 *   · zhoufu        华夏北方州府子城制（中原/河朔/河西）
 *   · watertown     江南水陆双棋盘（平江图：一纵两横城内运河）
 *   · shancheng     江汉藩镇与西南山城（湖广/巴蜀）
 *   · shangjing     东北井字都城（盛京/金上京）
 *   · eupseong      朝鲜六曹街与钟路（汉阳都城）
 *   · jokamachi     日本本丸内濠城下町（天守绕内濠、武家屋敷、寺町）
 *   · hoangthanh    越南皇城与三十六行街
 *   · temenos       古埃及神庙王都（640 年前：圣道、塔门神庙圣域、圣湖、法老宫苑）
 *   · babylon       两河游行大道与神庙塔大城（640 年前：游行大街、塔庙圣域、王宫要塞）
 *   · acropolis     古希腊卫城—阿戈拉城邦
 *   · colonia       古罗马行省首府（十字石板道、广场神庙、军团堡区、圆形剧场）
 *   · mese          拜占庭与高加索石堡名城
 *   · cite          西欧主教座堂与封君内堡都会
 *   · grachten      低地与汉萨运河商都（两条穿城运河＋坝广场）
 *   · hrad          中欧王宫山与正方大广场（Rynek）
 *   · royal_mile    凯尔特皇家一英里脊线城（爱丁堡/都柏林）
 *   · comune        意大利公社双广场与贵族塔楼（威尼斯另辟弯曲大运河）
 *   · alcazar       伊比利亚阿尔卡萨与武器大广场
 *   · kreml         东欧克里姆林双城与红场商市
 *   · holm          北欧王城长街港都（北端护城水道）
 *   · medina_grand  伊斯兰大麦地那（卡斯巴内堡、大寺库利耶、拱顶巴扎）
 *   · registan      中亚/波斯/西域雷吉斯坦名城（雅克内堡、大广场、波斯四分水渠花园）
 *   · gopuram       南亚曼荼罗神庙城（圣水池、三层同心方环街）
 *   · charbagh      莫卧儿红堡与皇家四分水景花园
 *   · angkor        高棉/缅甸曼荼罗水城（皇家蓄水池 Baray）
 *   · kraton        马来/爪哇克拉顿王城（中央阿伦草坪）
 *   · lhasa         青藏逻些圣城（北端宗堡群、大昭寺与八廓转经环街）
 *   · altepetl      美洲帝国都城（阿兹特克/玛雅浮田神圣围城、印加院落、雨林环屋）
 *   · sahel         非洲大城（西非大寺巴扎与王家圆屋、埃塞石墙皇苑）
 *   · karakorum     漠北哈拉和林（万安宫、回回巴扎、汉人作坊、毡帐营群）或纯游牧古列延大营
 *   · liao_shangjing 漠南辽上京（南北「日」字双城：皇城毡帐＋汉城里坊）
 */
type MediumLayout =
    | 'zhoufu' | 'watertown' | 'shancheng' | 'shangjing' | 'eupseong' | 'jokamachi' | 'hoangthanh'
    | 'temenos' | 'babylon' | 'acropolis' | 'colonia' | 'mese' | 'cite' | 'grachten' | 'hrad'
    | 'royal_mile' | 'comune' | 'alcazar' | 'kreml' | 'holm' | 'medina_grand' | 'registan'
    | 'gopuram' | 'charbagh' | 'angkor' | 'kraton' | 'lhasa' | 'altepetl' | 'sahel'
    | 'karakorum' | 'liao_shangjing';

interface MediumStyle {
    layout: MediumLayout;
    trees: readonly string[];
    shrine?: ReadonlyArray<readonly [from: number, asset: string]>;
    ornaments?: readonly string[];
    huts?: readonly string[];
    ground?: string;
    paved?: boolean;
}

const ALWAYS = -9999;
const PAGODA_E = [[300, 'SCEN_PAGODA_E'], [ALWAYS, 'MONASTERY']] as const;
const PAGODA_D = [[300, 'SCEN_PAGODA_D'], [ALWAYS, 'MONASTERY']] as const;
const TEMPLE = [[ALWAYS, 'MONASTERY']] as const;
const MOSQUE_ORIE = [[640, 'ORIE_MONASTERY_AGE3'], [ALWAYS, 'PERSIAN_MONASTERY_AGE3']] as const;
const church = (from: number) => [[from, 'MONASTERY'], [ALWAYS, 'PAGAN_SHRINE']] as const;
const TEMPLE_THEN_CHURCH = [[400, 'MONASTERY'], [ALWAYS, 'GREEK_MONASTERY_AGE3']] as const;
const ROUND_HUTS = ['HUT_D', 'HUT_E', 'HUT_F', 'HUT_G'];
const TENTS = ['YURT_E', 'YURT_F', 'YURT_G', 'YURT_I', 'YURT_J', 'YURT_K'];

const NORTH_CHINA = ['OAK', 'WILLOW', 'PINE'];
const SOUTH_CHINA = ['BAMBOO', 'WILLOW', 'PEACH_BLOSSOM'];
const WEST_EUROPE = ['OAK', 'GREEN_OAK', 'BUSH_TREE_A'];
const MEDITERRANEAN = ['CYPRESS', 'OLIVE', 'ITALIAN_PINE'];
const NORTH_WOODS = ['PINE', 'BIRCH_GREEN', 'SPRUCE'];
const DESERT = ['PALM', 'BUSH_TREE_B'];
const TROPICS = ['PALM', 'JUNGLE', 'RAINFOREST'];
const STEPPE_TREES = ['BUSH_TREE_A', 'BUSH_TREE_B'];
const SAVANNA = ['ACACIA', 'BAOBAB'];

const MEDIUM_STYLES: Readonly<Record<string, MediumStyle>> = {
    // 东亚与青藏、西域
    CENTRAL: { layout: 'zhoufu', trees: NORTH_CHINA, shrine: PAGODA_E, ornaments: ['SCEN_HALL_OF_HEROES'] },
    WEI: { layout: 'zhoufu', trees: NORTH_CHINA, shrine: PAGODA_E, ornaments: ['SCEN_HALL_OF_HEROES'] },
    HEXI: { layout: 'zhoufu', trees: ['WILLOW', 'BUSH_TREE_B'], shrine: [[300, 'SCEN_PAGODA_E'], [ALWAYS, 'MONASTERY']], ornaments: ['SCEN_BUDDHA_STATUE'] },
    JIANGNAN: { layout: 'watertown', trees: SOUTH_CHINA, shrine: PAGODA_D, ornaments: ['SCEN_PAGODA_E'] },
    HUGUANG: { layout: 'shancheng', trees: SOUTH_CHINA, shrine: PAGODA_D, ornaments: ['SCEN_PAGODA_E'] },
    BASHU: { layout: 'shancheng', trees: ['BAMBOO', 'LUSH_BAMBOO'], shrine: PAGODA_D, ornaments: ['SCEN_BUDDHA_STATUE'] },
    NORTHEAST: { layout: 'shangjing', trees: ['PINE', 'BIRCH_GREEN'], shrine: [[400, 'SCEN_PAGODA_E'], [ALWAYS, 'MONASTERY']] },
    KOREA: { layout: 'eupseong', trees: ['ASIAN_PINE', 'ASIAN_MAPLE_GREEN'], shrine: [[372, 'SCEN_PAGODA_E'], [ALWAYS, 'MONASTERY']] },
    JAPAN: { layout: 'jokamachi', trees: ['ASIAN_PINE', 'ASIAN_MAPLE_GREEN', 'PEACH_BLOSSOM'], shrine: TEMPLE, ornaments: ['SCEN_TORII_GATE'] },
    VIETNAMESE: { layout: 'hoangthanh', trees: ['LUSH_BAMBOO', 'PALM'], shrine: [[200, 'SCEN_PAGODA_D'], [ALWAYS, 'MONASTERY']] },
    TIBET: { layout: 'lhasa', trees: ['BUSH_TREE_B'], shrine: TEMPLE, ornaments: ['SCEN_BUDDHA_STATUE'] },
    WESTERN: { layout: 'registan', trees: ['WILLOW', 'BUSH_TREE_B'], shrine: [[1000, 'ORIE_MONASTERY_AGE3'], [100, 'PURU_MONASTERY_AGE3'], [ALWAYS, 'MARKET']], ornaments: ['SCEN_BUDDHA_STATUE'], ground: 'ds3' },

    // 古典地中海
    GREECE: { layout: 'acropolis', trees: ['OLIVE', 'CYPRESS'], shrine: TEMPLE, ornaments: ['SCEN_ARCHAIC_THOLOS', 'SCEN_STATUE_GREEK_HERO'], paved: true },
    ATHENIANS: { layout: 'acropolis', trees: ['OLIVE', 'CYPRESS'], shrine: TEMPLE, ornaments: ['SCEN_ARCHAIC_THOLOS', 'SCEN_STATUE_GREEK_HERO'], paved: true },
    SPARTANS: { layout: 'acropolis', trees: ['OLIVE', 'CYPRESS'], shrine: TEMPLE, ornaments: ['SCEN_STATUE_ARES_MARBLE', 'SCEN_HERO_SHRINE'], paved: true },
    MACEDONIAN: { layout: 'acropolis', trees: ['OLIVE', 'OAK'], shrine: TEMPLE, ornaments: ['SCEN_ARCHAIC_THOLOS', 'SCEN_STATUE_ALEXANDER'], paved: true },
    THRACIAN: { layout: 'acropolis', trees: ['OAK', 'BUSH_TREE_A'], shrine: TEMPLE, ornaments: ['SCEN_HERO_SHRINE', 'SCEN_STATUE_ARES_MARBLE'], paved: true },
    ROMA: { layout: 'colonia', trees: MEDITERRANEAN, shrine: [[600, 'MONASTERY'], [ALWAYS, 'MONASTERY']], ornaments: ['AMPHITHEATRE'], paved: true },
    BYZANTINE: { layout: 'mese', trees: MEDITERRANEAN, shrine: TEMPLE_THEN_CHURCH, ornaments: ['AMPHITHEATRE'], paved: true },

    // 西欧、中欧、北欧、东欧、高加索
    FRANKS: { layout: 'cite', trees: WEST_EUROPE, shrine: church(496) },
    BURGUNDIANS: { layout: 'cite', trees: WEST_EUROPE, shrine: church(496) },
    BRITONS: { layout: 'cite', trees: WEST_EUROPE, shrine: church(597) },
    GOTHS: { layout: 'cite', trees: ['OAK', 'ITALIAN_PINE'], shrine: church(376) },
    GERMANIC: { layout: 'grachten', trees: ['OAK', 'PINE'], shrine: church(500) },
    SAXONS: { layout: 'grachten', trees: ['OAK', 'PINE'], shrine: church(785) },
    BOHEMIANS: { layout: 'hrad', trees: ['OAK', 'PINE'], shrine: church(900) },
    POLES: { layout: 'hrad', trees: ['BIRCH_GREEN', 'PINE'], shrine: church(966), ornaments: ['FOLWARK'] },
    MAGYAR: { layout: 'hrad', trees: ['OAK', 'BIRCH_GREEN'], shrine: church(1000) },
    CELTS: { layout: 'royal_mile', trees: WEST_EUROPE, shrine: church(450) },
    LATIN: { layout: 'comune', trees: MEDITERRANEAN, shrine: TEMPLE_THEN_CHURCH, paved: true },
    SICILIANS: { layout: 'comune', trees: MEDITERRANEAN, shrine: TEMPLE_THEN_CHURCH, paved: true },
    SPANISH: { layout: 'alcazar', trees: ['OLIVE', 'OAK'], shrine: TEMPLE_THEN_CHURCH, paved: true },
    PORTUGUESE: { layout: 'alcazar', trees: ['OLIVE', 'ITALIAN_PINE'], shrine: TEMPLE_THEN_CHURCH, paved: true },
    ARMENIANS: { layout: 'mese', trees: ['CYPRESS', 'BUSH_TREE_B'], shrine: [[301, 'MONASTERY'], [ALWAYS, 'GREEK_MONASTERY_AGE3']], ornaments: ['SCEN_ARCHAIC_THOLOS'], paved: true },
    GEORGIANS: { layout: 'mese', trees: ['CYPRESS', 'OAK'], shrine: [[337, 'MONASTERY'], [ALWAYS, 'GREEK_MONASTERY_AGE3']], ornaments: ['POENARI_CASTLE'], paved: true },
    SLAVIC: { layout: 'kreml', trees: NORTH_WOODS, shrine: church(988), ornaments: ['WOODEN_FORT'] },
    LITHUANIANS: { layout: 'kreml', trees: NORTH_WOODS, shrine: church(1387), ornaments: ['WOODEN_FORT'] },
    BULGARIANS: { layout: 'kreml', trees: ['OAK', 'PINE'], shrine: church(864) },
    VIKINGS: { layout: 'holm', trees: NORTH_WOODS, shrine: church(1000), ornaments: ['WOODEN_FORT'] },
    DANES: { layout: 'holm', trees: NORTH_WOODS, shrine: church(965), ornaments: ['WOODEN_FORT'] },
    VARANGIANS: { layout: 'holm', trees: NORTH_WOODS, shrine: church(988), ornaments: ['WOODEN_FORT'] },

    // 近东、北非、波斯与中亚
    ORIE: { layout: 'medina_grand', trees: DESERT, shrine: [[640, 'MONASTERY'], [ALWAYS, 'PERSIAN_MONASTERY_AGE3']], ground: 'ds3' },
    EGYPT: { layout: 'temenos', trees: DESERT, shrine: [[640, 'ORIE_MONASTERY_AGE3'], [ALWAYS, 'MONASTERY']], ground: 'ds3', paved: true },
    BABYLON: { layout: 'babylon', trees: ['PALM', 'WILLOW'], shrine: [[640, 'ORIE_MONASTERY_AGE3'], [ALWAYS, 'MONASTERY']], ground: 'ds3', paved: true },
    BERBER: { layout: 'medina_grand', trees: DESERT, shrine: [[680, 'ORIE_MONASTERY_AGE3'], [ALWAYS, 'GREEK_MONASTERY_AGE3']], ground: 'ds3' },
    TURKS: { layout: 'medina_grand', trees: ['CYPRESS', 'BUSH_TREE_B'], shrine: [[1071, 'MONASTERY'], [ALWAYS, 'GREEK_MONASTERY_AGE3']], ground: 'ds3' },
    PERSIAN: { layout: 'registan', trees: ['CYPRESS', 'BUSH_TREE_B'], shrine: [[640, 'ORIE_MONASTERY_AGE3'], [ALWAYS, 'MONASTERY']], ornaments: ['SCEN_FIRE_SHRINE'], ground: 'ds3' },
    SASANIAN: { layout: 'registan', trees: ['CYPRESS', 'BUSH_TREE_B'], shrine: [[640, 'ORIE_MONASTERY_AGE3'], [ALWAYS, 'MONASTERY']], ornaments: ['SCEN_FIRE_SHRINE'], ground: 'ds3' },
    CENTRAL_ASIA: { layout: 'registan', trees: ['WILLOW', 'BUSH_TREE_B'], shrine: [[750, 'MONASTERY'], [ALWAYS, 'PERSIAN_MONASTERY_AGE3']], ground: 'ds3' },

    // 南亚与东南亚
    INDIA: { layout: 'gopuram', trees: ['PALM'], shrine: TEMPLE, ornaments: ['SCEN_REKHADEUL_TEMPLE'] },
    GURJARAS: { layout: 'gopuram', trees: ['BUSH_TREE_B', 'ACACIA'], shrine: TEMPLE, ornaments: ['SCEN_REKHADEUL_TEMPLE'] },
    BENGALIS: { layout: 'gopuram', trees: ['PALM', 'LUSH_BAMBOO'], shrine: TEMPLE, ornaments: ['SCEN_REKHADEUL_TEMPLE'] },
    PURU: { layout: 'gopuram', trees: ['BUSH_TREE_B', 'PALM'], shrine: TEMPLE, ornaments: ['SCEN_BUDDHA_STATUE'] },
    MUGHAL: { layout: 'charbagh', trees: ['CYPRESS', 'PALM'], shrine: MOSQUE_ORIE, ground: 'ds3' },
    KHMER: { layout: 'angkor', trees: TROPICS, shrine: TEMPLE, ornaments: ['SCEN_BUDDHA_STATUE'] },
    BURMESE: { layout: 'angkor', trees: TROPICS, shrine: TEMPLE, ornaments: ['SCEN_BUDDHA_STATUE'] },
    MALAY: { layout: 'kraton', trees: TROPICS, shrine: TEMPLE, ornaments: ['SCEN_PAGODA_A', 'SCEN_PAGODA_B'] },

    // 美洲
    AMERICA: { layout: 'altepetl', trees: ['BUSH_TREE_B', 'CACTUS'], shrine: TEMPLE },
    MAYANS: { layout: 'altepetl', trees: ['JUNGLE', 'RAINFOREST'], shrine: TEMPLE },
    INCA: { layout: 'altepetl', trees: ['BUSH_TREE_B'], shrine: TEMPLE },
    MUISCA: { layout: 'altepetl', trees: ['WAX_PALM', 'BUSH_TREE_A'], shrine: TEMPLE },
    TUPI: { layout: 'altepetl', trees: TROPICS, shrine: TEMPLE },
    MAPUCHE: { layout: 'altepetl', trees: ['MONKEY_PUZZLE'], shrine: TEMPLE },

    // 非洲
    AFRICA: { layout: 'sahel', trees: SAVANNA, shrine: [[1000, 'MONASTERY'], [ALWAYS, 'TOWN_CENTER']], huts: ROUND_HUTS, ground: 'ds3' },
    ETHIOPIANS: { layout: 'sahel', trees: ['ACACIA', 'BUSH_TREE_B'], shrine: [[330, 'EAST_MONASTERY_AGE3'], [ALWAYS, 'SCEN_CUSHITE_PYRAMIDS']], huts: ROUND_HUTS },

    // 草原游牧与半游牧
    MONGOL: { layout: 'karakorum', trees: STEPPE_TREES, ground: 'gr7' },
    XIANBEI: { layout: 'liao_shangjing', trees: STEPPE_TREES, shrine: [[400, 'SCEN_PAGODA_E'], [ALWAYS, 'MONASTERY']] },
    CUMAN: { layout: 'liao_shangjing', trees: STEPPE_TREES, shrine: [[922, 'MONASTERY'], [ALWAYS, 'MILL']] },
    HUNS: { layout: 'liao_shangjing', trees: STEPPE_TREES, shrine: [[ALWAYS, 'MILL']] },
};

/** 漠北半游牧半定居固定城镇（与 TerritorySystem.MOBEI_HALF_YURT_CITIES 同源） */
const MOBEI_HALF_YURT_CITIES = new Set([
    'city_karakorum', 'city_woluduobali', 'city_kulun', 'city_kobdo',
    'city_merkit', 'city_wuliyasutai', 'city_kerulen',
]);

/** 某文化某年的树种、主寺庙与地面，大城共用 */
export function siegeCultureLook(style: string, year: number | null): { trees: readonly string[]; shrine: string; ground?: string; paved?: boolean } {
    const s = MEDIUM_STYLES[style] ?? { layout: 'cite', trees: WEST_EUROPE, shrine: TEMPLE };
    const shrine = (s.shrine ?? TEMPLE)
        .filter(([from]) => year === null || year >= from)
        .sort((p, q) => year === null ? 0 : q[0] - p[0])[0]?.[1] ?? 'MONASTERY';
    return { trees: s.trees, shrine, ground: s.ground, paved: s.paved };
}

/** 通用文化布局也供无专属布局的大城与漠北险要使用，街道、水道和外墙同用本次的格数。 */
export function siegeMediumPlan(o: {
    style: string;
    rnd: () => number;
    year?: number | null;
    castle?: string | null;
    cityId?: string;
}, seg = SIEGE_CITY_SEG.medium_city): SiegeCityPlan {
    const { rnd } = o;
    const baseStyle: MediumStyle = MEDIUM_STYLES[o.style] ?? { layout: 'cite', trees: WEST_EUROPE, shrine: TEMPLE };
    const islamicNow = (o.style === 'EGYPT' || o.style === 'BABYLON') && o.year != null && o.year >= 640;
    const s: MediumStyle = islamicNow
        ? { ...baseStyle, layout: 'medina_grand', ground: 'ds3', paved: false }
        : baseStyle;

    // 东向/北向严整都城保持北面朝上；其余随机旋转/翻转增加多样性
    const northUp = [
        'zhoufu', 'watertown', 'shancheng', 'shangjing', 'eupseong', 'hoangthanh',
        'temenos', 'babylon', 'lhasa', 'charbagh', 'liao_shangjing', 'karakorum', 'holm',
    ].includes(s.layout);
    const kit = createPlanKit({ seg, rnd, northUp, trees: s.trees });
    const { HALF, EDGE, plan, roads, fields, turf, waters, rect, ringRoad, pick, put, site, keep, road, water, prop, tree, pasture, home, cross, orchard, citadelRing, gridZone, grid, infillGrid, grown, arc, squareRow, cloister } = kit;
    if (s.ground) plan.ground = s.ground;

    const year = o.year ?? null;
    const { shrine } = siegeCultureLook(o.style, year);
    const mod = resolveSiegeModPrefix(o.style, year);
    const castleKey = mod === 'EGYPT' || mod === 'BABYLON' || mod === 'ROMAN'
        ? 'CASTLE'
        : (o.castle ?? 'CASTLE');
    const isSemiNomadMongol = o.style === 'MONGOL' && (!o.cityId || MOBEI_HALF_YURT_CITIES.has(o.cityId));

    // 纯游牧漠北大营（非半定居都城）：木栅四门＋无地基草地＋大型古列延同心毡帐环＋勒勒车圈
    if (s.layout === 'karakorum' && !isSemiNomadMongol) {
        plan.noGround = true;
        plan.palisadeWall = true;
        put(plan.main, 'YURT_L', 0.5, 0.5, 'AGE3');
        keep(-3, 3, -3, 3);
        const ring = (r: number, count: number, tents: readonly string[], ports: number): void => {
            for (let k = 0; k < count; k++) {
                const t = (k + 0.5) / count * Math.PI * 2;
                const b = pick(tents);
                const x = Math.cos(t) * r, y = Math.sin(t) * r;
                if (Math.min(Math.abs(x), Math.abs(y)) < 2.2) continue;
                const step = Math.max(1, Math.round(count / Math.max(1, ports)));
                const isPort = ports > 0 && plan.main.length < 9 && k % step === Math.floor(step / 2);
                put(isPort ? plan.main : plan.decor, b, x, y, 'AGE3');
            }
        };
        ring(5.8, 4, ['YURT_H'], 4);
        ring(9.2, 20, TENTS, 4);
        ring(12.6, 28, TENTS, 0);
        ring(16.0, 34, TENTS, 0);
        for (let k = 0; k < 54; k++) {
            const t = (k + 0.5) / 54 * Math.PI * 2;
            const a = Math.cos(t) * 19.3, bb = Math.sin(t) * 19.3;
            if (Math.min(Math.abs(a), Math.abs(bb)) < 2.6) continue;
            const sx = (-Math.sin(t) - Math.cos(t)) * 2, sy = Math.cos(t) - Math.sin(t);
            const dir = ((Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) % 8) + 8) % 8;
            prop(`TRADE:TRADE_CART_ORIE_EMPTY/move_${(dir + 6) % 8}`, a, bb, 1);
        }
        for (const e of [-1, 1]) for (const f of [-1, 1]) pasture(e * 17.5, f * 17.5);
        return plan;
    }

    switch (s.layout) {
        case 'zhoufu': {
            // 华夏北方州府子城制：北轴石墙子城（衙署/城堡/太学），紧致前庭双谯楼与十字御街，南设东西市与宝塔名刹
            const ci = citadelRing(0, -12, 6, 4);
            site(castleKey, ci.cx, ci.cy - 1);
            site('TOWN_CENTER', ci.cx - 4.5, ci.cy + 2);
            site('UNIVERSITY', ci.cx + 4.5, ci.cy + 2);
            road(-3.5, 3.5, ci.cy + ci.hy - 0.5, -2);
            road(-2, 2, -2, HALF);
            road(-HALF, HALF, -2, 2);
            put(plan.aux, 'TOWER', -3.5, ci.cy + ci.hy + 2.5);
            put(plan.aux, 'TOWER', 3.5, ci.cy + ci.hy + 2.5);
            // 两翼军营校场
            site('BARRACKS', -13.5, -13.5); site('STABLE', -13.5, -8.5);
            site('ARCHERY_RANGE', -18.5, -13.5); site('SIEGE_WORKSHOP', 14, -14);
            site('BLACKSMITH', 13.5, -7.5);
            // 城南东/西大市与名刹
            site('MARKET', -10, 7);
            cloister(shrine, 12, 12);
            for (const b of s.ornaments ?? []) site(b, -12, 14, plan.decor);
            site('MILL', 18, 18);
            grid(8, 4, 2, 0.03, 0.15);
            infillGrid(2, 2, 0, 0, 0.06, () => 'HOUSE', -20, -10, -20, -3);
            infillGrid(2, 2, 0, 0, 0.06, () => 'HOUSE', 10, 20, -20, -3);
            orchard(26);
            break;
        }
        case 'watertown': {
            // 江南水陆双棋盘（平江图）：一纵两横城内运河水巷，临河排屋连绵不断，北设子城牙署
            const ci = citadelRing(0, -13, 5, 3);
            site(castleKey, ci.cx, ci.cy - 0.5);
            site('TOWN_CENTER', ci.cx - 4, ci.cy + 1);
            site('UNIVERSITY', ci.cx + 4, ci.cy + 1);
            cross(1.8);
            // 一纵两横城内运河（wt5）与临河石驳街（拉出 y=3 临河街排，消除中轴与运河间的空腰）
            water(-10.5, -8.5, -HALF, HALF, [[0, 'asian_stone', 0.66], [4.8, 'asian_stone', 0.43]]);
            water(-HALF, HALF, 5.5, 7.3, [[0, 'asian_stone', 0.64], [-11.6, 'asian_stone', 0.46]]);
            water(-HALF, HALF, 13.5, 15.1, [[0, 'asian_stone', 0.62], [-11.6, 'asian_stone', 0.46]]);
            road(-12.5, -10.6, -HALF, HALF);
            road(-HALF, HALF, 4.2, 5.4);
            site('MARKET', -4, 10);
            site('MILL', -15, 10);
            site('BARRACKS', 13.5, -13.5); site('STABLE', 13.5, -7.5);
            site('ARCHERY_RANGE', -16.5, -13.5); site('BLACKSMITH', 13.5, -2.5);
            site('SIEGE_WORKSHOP', -15, 18);
            cloister(shrine, 12, 18);
            for (const b of s.ornaments ?? []) site(b, 6, 10, plan.decor);
            // 沿三段河岸逐排铺砌临河民居（避开纵横运河与纤道），保留平行小巷
            const wtRows = [-19, -17, -15, -12, -10, -7, -5, -3, 3, 9, 12, 17, 19];
            const wtXs = [-20, -18, -16, -14, -7, -5, -3, 3, 5, 7, 9, 11, 13, 15, 17, 19];
            for (const y of [-13.5, -8.5, 10.5]) roads.push(rect(-EDGE, EDGE, y - 0.4, y + 0.4));
            for (const y of wtRows) for (const x of wtXs) {
                home(x, y);
            }
            // 沿水夹岸种柳竹
            for (let y = -18; y <= 18; y += 3) tree(-7.6, y);
            for (let x = -18; x <= 18; x += 3) { tree(x, 7.8); tree(x, 15.8); }
            orchard(24);
            break;
        }
        case 'shancheng': {
            // 江汉藩镇与西南山城：重兵内城居北偏中，水陆大商市与军营分居两翼，名刹双塔/大佛
            const ci = citadelRing(0, -8, 6, 5);
            site(castleKey, ci.cx, ci.cy - 1);
            site('TOWN_CENTER', ci.cx - 4, ci.cy + 2.5);
            site('SIEGE_WORKSHOP', ci.cx + 4, ci.cy + 2.5);
            cross(1.8);
            site('MARKET', -13, 9); site('UNIVERSITY', 12, 9);
            cloister(shrine, 13, 16);
            for (const b of s.ornaments ?? []) site(b, -13, 16, plan.decor);
            site('BARRACKS', -14.5, -14.5); site('STABLE', -14.5, -8.5);
            site('ARCHERY_RANGE', 14.5, -14.5); site('BLACKSMITH', 14.5, -8.5);
            site('MILL', -17, 3);
            grown(8, 2, 0.08, 0.35);
            orchard(46);
            break;
        }
        case 'shangjing': {
            // 东北井字都城（盛京/金上京）：北中宫城，井字四宽街围出中央方城，八旗营厩分列
            const ci = citadelRing(0, -10, 5, 4);
            site(castleKey, ci.cx, ci.cy);
            site('TOWN_CENTER', ci.cx, ci.cy + 3.5);
            // 井字宽街
            for (const u of [-7, 7]) { road(u - 1.3, u + 1.3, -HALF, HALF); road(-HALF, HALF, u - 1.3, u + 1.3); }
            road(-1.6, 1.6, ci.cy + ci.hy, HALF);
            site('BARRACKS', -14.5, -14.5); site('STABLE', -14.5, -2.5);
            site('ARCHERY_RANGE', 14.5, -14.5); site('SIEGE_WORKSHOP', 14, -2);
            site('MARKET', -12, 13); site('UNIVERSITY', 0, 12); site('BLACKSMITH', 14.5, 13.5);
            cloister(shrine, 13, 18); site('MILL', -18, 18);
            // 中央方城两翼补齐里坊，避开御街 [-1.6, 1.6]
            infillGrid(2, 2, 0, 0, 0.04, () => 'HOUSE', -5, -2, -2, 5);
            infillGrid(2, 2, 0, 0, 0.04, () => 'HOUSE', 2, 5, -2, 5);
            // 对齐井字九宫格其余八坊逐坊排满
            for (const [x0, x1] of [[-20, -9], [-5, 5], [9, 20]]) {
                for (const [y0, y1] of [[-20, -9], [-5, 5], [9, 20]]) {
                    if (x0 === -5 && y0 === -5) continue;
                    gridZone(x0, x1, y0, y1, 6, 4, 1.0, 0.03, 0.06);
                }
            }
            orchard(32);
            break;
        }
        case 'eupseong': {
            // 朝鲜汉阳六曹街与钟路：北中宫城，南出宽阔六曹御街并列六曹衙舍，东西钟路辟云从街市廛
            const ci = citadelRing(0, -12, 6, 4);
            site(castleKey, ci.cx, ci.cy - 0.5);
            site('TOWN_CENTER', ci.cx - 4.5, ci.cy + 1.5);
            site('UNIVERSITY', ci.cx + 4.5, ci.cy + 1.5);
            // 六曹宽阔御街＋东西钟路
            road(-2.8, 2.8, ci.cy + ci.hy - 1, 3);
            road(-1.8, 1.8, 3, HALF);
            road(-HALF, HALF, -1.8, 1.8);
            site('BARRACKS', -7.5, -3.5); site('STABLE', 7.5, -3.5);
            site('ARCHERY_RANGE', -14.5, -12.5); site('SIEGE_WORKSHOP', 14, -12);
            site('MARKET', -7, 6); site('BLACKSMITH', 7.5, 6.5);
            cloister(shrine, 13, 14); site('MILL', -16, 16);
            // 夹道对称列置六曹官署与韩屋排坊
            for (const y of [-4, 4, 8, 12, 16]) { home(-4, y); home(4, y); }
            grid(8, 4, 2, 0.04, 0.2);
            orchard(32);
            break;
        }
        case 'jokamachi': {
            // 日本大名本丸内濠城下町：天守居中，绕方形内护城水濠，中圈武家屋敷，四门大道町屋长排，北设寺町
            site(castleKey, 0, 0);
            for (const e of [-1, 1]) for (const f of [-1, 1]) put(plan.aux, 'TOWER', e * 4.5, f * 4.5);
            keep(-5.5, 5.5, -5.5, 5.5);
            // 方形内护城水濠（wt5）＋四面引桥
            for (const e of [-1, 1]) {
                water(e * 6 - 0.9, e * 6 + 0.9, -6.9, 6.9, [[0, 'wood', 1.18]]);
                water(-6.9, 6.9, e * 6 - 0.9, e * 6 + 0.9, [[0, 'wood', 1.18]]);
            }
            cross(1.8);
            // 北一线紧致寺町
            cloister(shrine, -12, -16); cloister(shrine, 10, -16);
            for (const b of s.ornaments ?? []) site(b, 0, -15, plan.decor);
            // 武家屋敷＋町屋
            site('TOWN_CENTER', -11, 0); site('MARKET', 12, 11);
            site('BARRACKS', -12.5, 11.5); site('STABLE', 12.5, -10.5);
            site('ARCHERY_RANGE', -12.5, -9.5); site('BLACKSMITH', 16.5, 4.5);
            site('SIEGE_WORKSHOP', -16, 17); site('UNIVERSITY', 17, -17); site('MILL', -18, 5);
            // 四条出城大道夹道町屋连排
            for (const e of [-1, 1]) {
                for (let u = 8; u <= 19; u += 2) { home(e * 3, u); home(e * 3, -u); home(u, e * 3); home(-u, e * 3); }
            }
            // 武家屋敷区（北翼与东西两厢带庭木）
            for (const y of [-13, -10, -7]) for (let u = -19; u <= 19; u += 2.5) {
                if (Math.abs(u) < 4) continue;
                if (rnd() > 0.08) home(u, y);
            }
            for (const u of [-19, -16, -13, -10, 10, 13, 16, 19]) for (let v = -8; v <= 8; v += 2.2) {
                if (Math.abs(v) < 2.5) continue;
                if (rnd() > 0.08) home(u, v);
            }
            for (const v of [10, 13, 16, 19]) for (let u = -19; u <= 19; u += 2) {
                if (Math.abs(u) < 2.5) continue;
                if (rnd() > 0.06) home(u, v);
            }
            // 寺町两侧与北角町屋补齐
            for (const x of [-19, -17, -15, -7, -5, -3, 3, 5, 15, 17, 19]) { home(x, -16); home(x, -19); }
            orchard(48);
            break;
        }
        case 'hoangthanh': {
            // 越南皇城与三十六行街：偏西/北方形皇城内垣，东侧紧密平行行街，南设文庙与莲池
            const ci = citadelRing(-8, -8, 6, 5);
            site(castleKey, ci.cx, ci.cy - 1);
            site('TOWN_CENTER', ci.cx, ci.cy + 3);
            cross(1.8);
            // 莲池
            water(-15, -9, 10, 16);
            cloister(shrine, -3, 14); site('UNIVERSITY', 5, 14);
            site('MARKET', 10, -4); site('BLACKSMITH', 15.5, -4.5);
            site('BARRACKS', 12.5, -14.5); site('STABLE', 12.5, -9.5);
            site('ARCHERY_RANGE', -16.5, 5.5); site('SIEGE_WORKSHOP', 16, 16); site('MILL', -18, 18);
            // 三十六行街（紧致 3 格排距：2 格屋面＋1 格窄巷）
            for (const v of [-19, -16, -13, -10, -7, -4, 3, 6, 9, 12, 15, 18]) {
                roads.push(rect(2.5, EDGE, v - 1.5, v - 1.1));
                for (let u = 4; u <= 19; u += 2) if (rnd() > 0.05) home(u, v);
            }
            for (const v of [3, 6, 9, 12, 15, 18]) {
                roads.push(rect(-EDGE, -2.5, v - 1.5, v - 1.1));
                for (let u = -19; u <= -3; u += 2) if (rnd() > 0.06) home(u, v);
            }
            infillGrid(2, 2, 0, 0, 0.08, () => 'HOUSE', -20, -16, -19, -2);
            orchard(34);
            break;
        }
        case 'temenos': {
            // 古埃及神庙王都（640 年前）：皇家神道＋围合神庙圣域＋圣湖＋圣域谷仓与祭司房＋两翼与南城正交泥砖排屋
            road(-2.5, 2.5, -HALF, HALF);
            road(-HALF, HALF, -1.8, 1.8);
            const ci = citadelRing(0, -10, 8, 5);
            site(shrine, ci.cx - 4.5, ci.cy - 1);
            site('UNIVERSITY', ci.cx + 3.5, ci.cy - 1);
            water(ci.cx + 1, ci.cx + 6, ci.cy + 1.5, ci.cy + 5.5);
            site('TOWN_CENTER', ci.cx - 4, ci.cy + 3.5);
            // 圣域东西两翼神庙谷仓与祭司书吏舍
            site('MILL', ci.cx - 8, ci.cy - 4);
            site('MILL', ci.cx + 8, ci.cy - 4);
            home(ci.cx - 8, ci.cy - 1); home(ci.cx - 8, ci.cy + 2);
            home(ci.cx + 8, ci.cy - 1); home(ci.cx + 8, ci.cy + 2);
            // 皇家神道两侧枣椰行道树
            for (let y = -1; y <= 19; y += 3) { tree(-3.6, y); tree(3.6, y); }
            // 西侧法老堡院与皇家谷仓排阵
            site(castleKey, -15, -10);
            site('MILL', -18, -16); site('MILL', -14, -16); site('MILL', -18, -4);
            site('BARRACKS', 15.5, -14.5); site('STABLE', 15.5, -8.5);
            site('ARCHERY_RANGE', 15.5, 7.5); site('SIEGE_WORKSHOP', -14, 14);
            site('MARKET', 8, 8); site('BLACKSMITH', -8.5, 7.5);
            gridZone(-20, -12, -20, 1, 4, 4, 1.0, 0.03, 0);
            gridZone(12, 20, -20, 1, 4, 4, 1.0, 0.03, 0);
            grid(6, 4, 1.0, 0.03, 0, -EDGE, EDGE, 3, EDGE);
            orchard(14);
            break;
        }
        case 'babylon': {
            // 两河游行大道与神庙塔大城（640 年前）：石板游行大街、北侧王宫要塞院、埃特门安吉神庙塔圣域、引水河渠
            road(-2, 2.5, -HALF, HALF);
            road(-HALF, HALF, -1.8, 1.8);
            // 圣域内城（阶梯塔庙＋主神殿＋书吏学院）
            const ci = citadelRing(-9, 8, 6, 5);
            site(castleKey, ci.cx, ci.cy - 1);
            site(shrine, ci.cx - 4.5, ci.cy + 2.5);
            site('UNIVERSITY', ci.cx + 3.5, ci.cy + 2.5);
            // 北门王宫与军事区
            // 先留河渠和桥头，王宫不能压到西岸水面。
            water(11.5, 13.7, -HALF, HALF, [[0, 'wood', 1.32]]);
            site('TOWN_CENTER', 9, -14);
            site('BARRACKS', 15.5, -14.5); site('STABLE', 15.5, -8.5);
            site('SIEGE_WORKSHOP', -11, -14); site('ARCHERY_RANGE', -16.5, -8.5);
            for (let y = -18; y <= 18; y += 3.5) tree(10.6, y);
            site('MARKET', 6, 7); site('BLACKSMITH', 6.5, 15.5); site('MILL', 18, 17);
            // 河渠西岸北端与王宫外围梅尔克斯密排合院
            gridZone(3, 10.5, -20, -3, 4, 4, 1.5, 0.03, 0);
            gridZone(14.5, 20.5, -20, -3, 4, 4, 1.5, 0.03, 0);
            grown(5, 1, 0, 0.02);
            orchard(12);
            break;
        }
        case 'acropolis': {
            // 古希腊卫城—阿戈拉城邦：城隅卫城内堡，紧致阿戈拉广场环列议事厅/学园/圆亭，长条棋盘街坊
            const ci = citadelRing(-12, -12, 5, 5);
            site(castleKey, ci.cx, ci.cy);
            site(shrine, ci.cx + 3.5, ci.cy - 3);
            for (const b of s.ornaments ?? []) site(b, ci.cx - 3.5, ci.cy + 3.5, plan.decor);
            cross(1.8);
            // 阿戈拉市民广场（紧致留空）
            road(2, 11, 2, 8);
            site('TOWN_CENTER', 5, 11); site('MARKET', 12, 11); site('UNIVERSITY', 14, 5);
            site('BARRACKS', -14.5, 14.5); site('STABLE', -14.5, 9.5);
            site('ARCHERY_RANGE', 14.5, -14.5); site('SIEGE_WORKSHOP', -14, 4);
            site('BLACKSMITH', 15.5, -8.5); site('MILL', 18, 18);
            // 奥林索斯北丘的完整街坊为两排各五户，地形和公共建筑处截短。
            grid(10, 4, 1, 0.02, 0);
            orchard(22);
            break;
        }
        case 'colonia': {
            // 古罗马行省首府（Cardo/Decumanus 十字大道＋紧致大广场＋军团堡区＋圆形剧场＋方形公寓街区）
            cross(2);
            road(-5, 5, 2, 8);
            site(shrine, 0.5, 11.5);
            site('TOWN_CENTER', -8.5, 5.5);
            site('MARKET', 8.5, 5.5);
            site('UNIVERSITY', 0, -9);
            // 一隅军团城堡营区
            const ci = citadelRing(-12, -12, 5, 5);
            site(castleKey, ci.cx, ci.cy);
            site('BARRACKS', -14.5, 15.5); site('STABLE', -9.5, 16.5);
            site('SIEGE_WORKSHOP', 14, -14); site('ARCHERY_RANGE', 15.5, -7.5);
            site('BLACKSMITH', 16.5, 12.5); site('MILL', -18, 18);
            for (const b of s.ornaments ?? []) site(b, 14, 15, plan.decor);
            // 十字主街宽度不变，支巷一格，公寓围合内院。
            grid(6, 6, 1, 0.02, 0.08);
            infillGrid(2, 2, 0, 0, 0.04, () => 'HOUSE', -20, -2, -20, -2);
            orchard(16);
            break;
        }
        case 'mese': {
            // 拜占庭与高加索石堡名城：城角内堡，梅塞石板大道串联紧致奥古斯都广场、主教堂与大市集
            const ci = citadelRing(-12, -12, 5, 5);
            site(castleKey, ci.cx, ci.cy);
            site('STABLE', ci.cx + 3.5, ci.cy + 3);
            cross(2);
            road(-4, 4, -4, 4);
            site(shrine, 6, -5); site('UNIVERSITY', 6, 6);
            site('TOWN_CENTER', -5, 6); site('MARKET', 14, 6);
            for (const b of s.ornaments ?? []) site(b, 14, -14, plan.decor);
            site('BARRACKS', -14.5, 14.5); site('SIEGE_WORKSHOP', 14, 15);
            site('ARCHERY_RANGE', -9.5, 16.5); site('BLACKSMITH', 16.5, -5.5); site('MILL', -18, 5);
            grown(6, 2, 0.04, 0.2);
            orchard(26);
            break;
        }
        case 'cite': {
            // 西欧主教座堂与封君内堡都会：城角独立石墙城堡，城心紧致双核广场（主教座堂＋行会集市）
            const ci = citadelRing(-12, -12, 5, 5);
            site(castleKey, ci.cx, ci.cy);
            site('BARRACKS', ci.cx - 3.5, ci.cy + 3.5);
            cross(1.8);
            road(-4.5, 4.5, -2, 5);
            cloister(shrine, 6, -6);
            site('UNIVERSITY', 14, -6);
            site('MARKET', -6, 7); site('TOWN_CENTER', 5, 8);
            site('STABLE', 14.5, 14.5); site('SIEGE_WORKSHOP', -14, 14);
            site('ARCHERY_RANGE', -8.5, 16.5); site('BLACKSMITH', 16.5, 5.5); site('MILL', 18, -18);
            grown(6, 2, 0.04, 0.25);
            orchard(38);
            break;
        }
        case 'grachten': {
            // 低地与汉萨运河商都（阿姆斯特丹/汉堡）：两条穿城运河＋紧致河心坝广场＋四岸连排山墙宅邸
            cross(1.8);
            for (const e of [-1, 1]) {
                water(e * 9.5 - 1, e * 9.5 + 1, -HALF, HALF,
                    [[0, 'medieval_stone', 0.68], [e * 10.5, 'wood', 1.13]]);
                road(e * 5, e * 14, e * 10.5 - 0.5, e * 10.5 + 0.5);
            }
            road(-3.5, 3.5, -3.5, 3.5);
            site('TOWN_CENTER', -4, -4); site('MARKET', 4, -4);
            cloister(shrine, 4, 5); site('UNIVERSITY', -4, 5);
            site(castleKey, -15, -14); site('SIEGE_WORKSHOP', -15, 14);
            site('BARRACKS', 15.5, -14.5); site('STABLE', 15.5, -8.5);
            site('ARCHERY_RANGE', 15.5, 13.5); site('BLACKSMITH', -15.5, 5.5); site('MILL', 17, 19);
            // 四道运河驳岸连排山墙宅邸（x = -12, -7, +7, +12）
            for (const x of [-12, -7, 7, 12]) for (const e of [-1, 1]) {
                for (const y of [3, 5, 7, 9, 12, 14, 16, 18, 20]) home(x, e * y);
            }
            // 坝广场两端按主街分四块，房屋与运河边的窄宅共用横巷。
            for (const x of [-5, -3, 3, 5]) for (const e of [-1, 1]) {
                for (const y of [4, 7, 9, 12, 14, 17, 19]) home(x, e * y);
            }
            gridZone(-20, -13.5, -19, 19, 6, 4, 1.0, 0.03, 0.08);
            gridZone(13.5, 20, -19, 19, 6, 4, 1.0, 0.03, 0.08);
            for (let y = -18; y <= 18; y += 4) { tree(-10.9, y); tree(10.9, y); }
            orchard(32);
            break;
        }
        case 'hrad': {
            // 中欧王宫山与正方集市大广场（布拉格/华沙/布达佩斯）
            const ci = citadelRing(-12, -12, 5, 5);
            site(castleKey, ci.cx, ci.cy);
            site('BARRACKS', ci.cx + 3.5, ci.cy + 3.5);
            // 正方大广场（Rynek）居中
            put(plan.main, 'MARKET', 0, 0);
            road(-6, 6, -6, 6);
            cross(1.6);
            for (let u = -7; u <= 7; u += 2) for (const e of [-1, 1]) { home(u, e * 7); home(e * 7, u); }
            road(-10.5, 10.5, -10.2, -8.8); road(-10.5, 10.5, 8.8, 10.2); road(-10.2, -8.8, -10.5, 10.5); road(8.8, 10.2, -10.5, 10.5);
            cloister(shrine, 14, -14); site('TOWN_CENTER', 14, 13); site('UNIVERSITY', -13, 13);
            for (const b of s.ornaments ?? []) site(b, -17, 17, plan.decor);
            site('STABLE', 15.5, 4.5); site('SIEGE_WORKSHOP', 5, -15);
            site('ARCHERY_RANGE', -4.5, 16.5); site('BLACKSMITH', 16.5, -5.5); site('MILL', -4, -17);
            for (const e of [-1, 1]) for (const r of [12, 14, 17, 19]) for (let u = -20; u <= 20; u += 2) {
                if (Math.abs(u) < 2.2) continue;
                if (r === 14 && Math.abs(u) % 10 === 2) continue;
                if (rnd() > 0.06) { home(u, e * r); home(e * r, u); }
            }
            orchard(32);
            break;
        }
        case 'royal_mile': {
            // 凯尔特皇家一英里脊线城（爱丁堡/都柏林）：西端高台石堡，皇家大道夹道连屋直贯东端大修道院，两侧紧致鱼骨窄巷
            const early = mod === 'CELTIC';
            const ci = citadelRing(-13, 0, 5, 5);
            site(castleKey, ci.cx - 1, ci.cy);
            site(early ? 'DARK_BARRACKS_AGE1' : 'BARRACKS', ci.cx + 3, ci.cy + 3);
            road(ci.cx + ci.hx - 0.5, HALF, -2, 2);
            road(-1.6, 1.6, -HALF, HALF);
            // 东端大修道院与学府
            cloister(shrine, 14, 0);
            site(early ? 'DARK_SETTLEMENT_AGE1' : 'UNIVERSITY', 14, -8);
            // 中段紧致草市广场
            road(-2, 4, -3.5, 3.5);
            site('MARKET', 2, -6); site(early ? 'DARK_TOWN_CENTER_AGE1' : 'TOWN_CENTER', 2, 6);
            site('STABLE', -8.5, 12.5);
            if (early) {
                // 早期在堡外集中低矮木作院、粮仓和铁匠铺；民居统一由 applySiegeModBuildings 按年选图。
                site('DARK_MILL_AGE1', -17, 15);
                site('WEST_BLACKSMITH_AGE2', -13.5, -13.5);
                site('CAMP_ARCHERY_RANGE', -8.5, -13.5);
                site('DARK_SETTLEMENT_AGE1', -17.5, -13.5);
            } else {
                site('SIEGE_WORKSHOP', -14, -14);
                site('ARCHERY_RANGE', 14.5, 14.5); site('BLACKSMITH', 6.5, 15.5); site('MILL', -17, 15);
            }
            // 皇家大道自堡门至修道院夹道连排（绕过紧致草市 [-2, 4]）
            for (let u = -5; u <= 11; u += 2) {
                if (u >= -2 && u <= 4) continue;
                home(u, -3); home(u, 3);
            }
            // 紧致鱼骨状窄巷（Closes：2 格排屋＋1 格窄巷）
            for (let u = -5; u <= 19; u += 3) for (const e of [-1, 1]) {
                roads.push(rect(u - 1.4, u - 0.6, e * 3, e * 19.5));
                for (let v = 5; v <= 19; v += 2) if (rnd() > 0.06) home(u, e * v);
            }
            // 西半外坊与修道院南北两侧补满
            gridZone(-20, -7, -20, -8, 6, 4, 1.5, 0.05, 0.15);
            gridZone(-20, -7, 8, 20, 6, 4, 1.5, 0.05, 0.15);
            gridZone(12, 20, 4, 20, 4, 4, 1.5, 0.06, 0.15);
            gridZone(12, 20, -20, -11, 4, 4, 1.5, 0.06, 0.15);
            pasture(-17, -17); pasture(16, -16);
            orchard(42);
            break;
        }
        case 'comune': {
            // 意大利公社紧致双广场与贵族高塔（威尼斯另辟弯曲大运河）
            const isVenice = o.cityId === 'city_venice';
            const ci = citadelRing(13, -13, 4, 4);
            site(castleKey, ci.cx, ci.cy);
            if (isVenice) {
                // 里亚托曾是大运河唯一的桥。南北两街沿各自河岸折向同一个桥头。
                const wood = year != null && year < 1591;
                water(-16, -12, -HALF, -3.5);
                water(-16, 1.8, -7, -3.5);
                water(-1.8, 1.8, -7, 7, [[0, wood ? 'wood' : 'roman_stone', wood ? 1.6 : 0.94]]);
                water(-1.8, 16, 3.5, 7);
                water(12, 16, 3.5, HALF);
                road(-HALF, HALF, -1.8, 1.8);
                for (const e of [-1, 1]) {
                    road(-1.5, 1.5, -e * HALF, -e * 7.5);
                    road(-e * 1.5, e * 5, -e * 10.5, -e * 7.5);
                    road(e * 2, e * 5, -e * 10, 0);
                }
            } else {
                cross(1.8);
                road(-3.5, 4.5, -4, 1); road(-2, 5.5, 1, 5.5);
            }
            site(shrine, 5, -5.5); site('UNIVERSITY', -5, -7);
            site('TOWN_CENTER', -5, 6); site('MARKET', 6, 6);
            site('SIEGE_WORKSHOP', -14, -14); site('BARRACKS', -14.5, 14.5);
            site('STABLE', -9.5, 16.5); site('BLACKSMITH', 15.5, 14.5); site('ARCHERY_RANGE', 14.5, -4.5); site('MILL', -18, 5);
            // 豪门贵族高塔群
            for (const [x, y] of [[-8, -2], [8, -1], [-10, 10], [10, 11], [2, -13], [-1, 14], [12, 1], [-11, -9]]) {
                if (rnd() > 0.15) put(plan.aux, 'TOWER', x, y);
            }
            grown(6, 2, 0.04, 0.2);
            orchard(20);
            break;
        }
        case 'alcazar': {
            // 伊比利亚阿尔卡萨与紧致武器大广场（Plaza Mayor）
            const ci = citadelRing(-12, -12, 5, 5);
            site(castleKey, ci.cx, ci.cy);
            site('STABLE', ci.cx + 3.5, ci.cy + 3.5);
            cross(1.8);
            road(-5, 5, -5, 5);
            site('TOWN_CENTER', 0, -5); site('MARKET', 0, 6);
            site(shrine, -6, 0); site('UNIVERSITY', 6, 0);
            site('BARRACKS', 14.5, -14.5); site('SIEGE_WORKSHOP', 14, 14);
            site('ARCHERY_RANGE', -14.5, 14.5); site('BLACKSMITH', 15.5, -6.5); site('MILL', -18, 17);
            grid(6, 4, 2, 0.04, 0.25);
            orchard(24);
            break;
        }
        case 'kreml': {
            // 东欧克里姆林双城与红场商市
            const ci = citadelRing(-11, -11, 6, 6);
            site(castleKey, ci.cx - 1.5, ci.cy - 1.5);
            site(shrine, ci.cx + 3, ci.cy - 2.5);
            site('BARRACKS', ci.cx + 2.5, ci.cy + 3.5);
            // 门外紧致红场商市（Torg）
            road(-2.5, 4.5, -8, 8);
            site('MARKET', 2, -2); site('TOWN_CENTER', 6, 6); site('UNIVERSITY', 12, -6);
            cross(1.6);
            for (const b of s.ornaments ?? []) site(b, 14, 14, plan.decor);
            site('STABLE', -14.5, 12.5); site('SIEGE_WORKSHOP', -14, 17);
            site('ARCHERY_RANGE', 14.5, -14.5); site('BLACKSMITH', 6.5, 15.5); site('MILL', 18, 18);
            for (const r of [21.8, 27.8, 33.8, 39.8]) ringRoad(-11, -11, r, 1.4);
            for (const r of [17.5, 20, 23.5, 26, 29.5, 32, 35.5, 38, 41.5]) arc(-11, -11, r, 2.6, 0.06);
            pasture(17, 10);
            orchard(48);
            break;
        }
        case 'holm': {
            // 北欧王城长街港都：北端横渠水道护卫王宫堡区与船坞仓舍，中央大广场＋密排长街木石屋
            water(-HALF, HALF, -11.5, -9.5, [[0, 'wood', 1.24]]);
            cross(1.8);
            site(castleKey, -2, -16); site('BARRACKS', 6.5, -16.5); site('STABLE', -10.5, -16.5);
            for (const b of s.ornaments ?? []) site(b, 14, -16, plan.decor);
            road(-4, 4, -4, 4);
            site('TOWN_CENTER', -5, -4); site('MARKET', 5, -4);
            cloister(shrine, 6, 6); site('UNIVERSITY', -6, 6);
            site('BLACKSMITH', -15.5, 4.5); site('ARCHERY_RANGE', 15.5, 4.5);
            site('SIEGE_WORKSHOP', 14, 15); site('MILL', -17, 16);
            // 水道以北王城岛两翼船坞仓舍与卫队营房
            site('MILL', -18, -14); site('MILL', 18, -14);
            gridZone(-20, -12, -20, -13, 4, 4, 1.5, 0.04, 0.1);
            gridZone(12, 20, -20, -13, 4, 4, 1.5, 0.04, 0.1);
            for (const y of [-7, -4, 3, 6, 9, 12, 15, 18]) for (let u = -19; u <= 19; u += 2) {
                if (Math.abs(u) < 2.4) continue;
                if (rnd() > 0.06) home(u, y);
            }
            orchard(44);
            break;
        }
        case 'medina_grand': {
            // 伊斯兰大麦地那（大马士革/非斯/格拉纳达）：城角卡斯巴内堡、紧致大寺庭院、拱顶大巴扎长街
            const ci = citadelRing(12, -12, 5, 5);
            site(castleKey, ci.cx, ci.cy);
            site('BARRACKS', ci.cx - 3.5, ci.cy + 3.5);
            site(shrine, 0, -4); road(-3.5, 4.5, -7, -2.5);
            road(-HALF, HALF, -1.3, 1.3); road(-1.3, 1.3, -HALF, HALF);
            // 拱顶大巴扎铺面沿主街
            site('MARKET', -7, 4); site('UNIVERSITY', 7, 6); site('TOWN_CENTER', -8, -8);
            for (let u = -19; u <= 19; u += 2) { if (Math.abs(u) > 4) { home(u, 2.5); home(u, -2.5); } }
            site('STABLE', -15.5, -14.5); site('SIEGE_WORKSHOP', -15, 14);
            site('ARCHERY_RANGE', 14.5, 14.5); site('BLACKSMITH', 10.5, 3.5); site('MILL', -18, 5);
            grown(5, 1, 0.02, 0.06);
            orchard(16);
            break;
        }
        case 'registan': {
            // 中亚/波斯/萨珊/西域雷吉斯坦名城：一侧雅克内堡、紧致雷吉斯坦大广场、青绿波斯四分花园（Charbagh）
            const ci = citadelRing(-13, -11, 5, 5);
            site(castleKey, ci.cx, ci.cy);
            site('TOWN_CENTER', ci.cx + 3.5, ci.cy + 3.5);
            cross(1.8);
            // 雷吉斯坦大广场（三面环列经学院、大寺、大巴扎）
            road(-4, 4, -4, 4);
            site(shrine, 0, -8); site('UNIVERSITY', 8, 0); site('MARKET', -8, 0);
            for (const b of s.ornaments ?? []) site(b, 0, 8, plan.decor);
            // 东南象限：十字水渠波斯四分花园（gr2 绿圃＋柏树果木）
            turf.push(
                rect(7.3, 13.0, 4.3, 10.3), rect(15.0, 19.8, 4.3, 10.3),
                rect(7.3, 13.0, 12.3, 18.5), rect(15.0, 19.8, 12.3, 18.5),
            );
            water(13.3, 14.7, 4, 18.5);
            water(7, 20, 10.6, 12);
            for (let x = 8; x <= 19; x += 1.9) for (let y = 5; y <= 18; y += 2.0) {
                if (rnd() < 0.72) tree(x, y);
            }
            keep(7, 20, 4, 19);
            site('BARRACKS', 14.5, -14.5); site('STABLE', 14.5, -8.5);
            site('SIEGE_WORKSHOP', -14, 14); site('ARCHERY_RANGE', -7.5, 16.5);
            site('BLACKSMITH', 6.5, -16.5); site('MILL', -18, 6);
            grown(5, 1, 0.01, 0.02);
            orchard(20);
            break;
        }
        case 'gopuram': {
            // 南亚曼荼罗神庙城（马杜赖/坦贾武尔/白沙瓦）：紧致圣庙圣水池＋双排背靠背同心方环街
            site(shrine, -2, -2);
            water(1.5, 5.5, -4.5, 0.5);
            for (const b of s.ornaments ?? []) {
                for (const [x, y] of [[-4.5, -4.5], [4.5, 4.5], [-4.5, 4.5]]) put(plan.decor, b, x, y);
            }
            keep(-6.5, 6.5, -6.5, 6.5);
            cross(1.6);
            for (const r of [11.5, 16.5]) {
                roads.push(rect(-r, r, -r - 0.5, -r + 0.5), rect(-r, r, r - 0.5, r + 0.5), rect(-r - 0.5, -r + 0.5, -r, r), rect(r - 0.5, r + 0.5, -r, r));
            }
            site(castleKey, -14, -14); site('TOWN_CENTER', 14, -14);
            site('MARKET', 14, 14); site('UNIVERSITY', -14, 14);
            site('BARRACKS', 15.5, -6.5); site('STABLE', 15.5, 5.5);
            site('ARCHERY_RANGE', -15.5, 5.5); site('BLACKSMITH', -6.5, 15.5); site('MILL', 6, 17);
            for (const r of [8, 10, 13, 15, 18, 20]) squareRow(r, r >= 18 ? 0.12 : 0.04);
            orchard(28);
            break;
        }
        case 'charbagh': {
            // 莫卧儿红堡与皇家四分水景花园（Charbagh）：绿圃水渠居中，两翼与南城密排里坊
            const ci = citadelRing(0, -12, 7, 4);
            site(castleKey, ci.cx - 4, ci.cy);
            site('TOWN_CENTER', ci.cx + 3, ci.cy);
            site('SIEGE_WORKSHOP', ci.cx + 6.5, ci.cy - 2);
            // 堡前十字水景四分花园（gr2 绿圃＋柏树果木）＋月光大道
            road(-2, 2, -6, HALF);
            turf.push(
                rect(-11.5, -2.3, -4.6, 1.9), rect(2.3, 11.5, -4.6, 1.9),
                rect(-11.5, -2.3, 4.5, 9.8), rect(2.3, 11.5, 4.5, 9.8),
            );
            water(-1.1, 1.1, -5, 11);
            water(-12, 12, 2.2, 4.2);
            for (const sx of [-1, 1]) for (let u = 3; u <= 11; u += 2.3) { tree(sx * u, -1.5); tree(sx * u, 1.2); tree(sx * u, 5.2); tree(sx * u, 8.2); }
            site(shrine, -12, -2); site('MARKET', 11, 10); site('UNIVERSITY', -11, 10);
            site('BARRACKS', -15.5, -13.5); site('STABLE', 15.5, -13.5);
            site('ARCHERY_RANGE', 15.5, -3.5); site('BLACKSMITH', -15.5, 15.5); site('MILL', 18, 18);
            gridZone(-20, -11.5, -20, 6, 6, 4, 2, 0.04, 0.15);
            gridZone(11.5, 20, -20, 6, 6, 4, 2, 0.04, 0.15);
            grid(6, 4, 2, 0.04, 0.18, -EDGE, EDGE, 7, EDGE);
            orchard(30);
            break;
        }
        case 'angkor': {
            // 高棉/缅甸曼荼罗水城：国寺居中，北有王宫象台与皇家蓄水池（Baray），正交聚落街坊与热带林木
            water(6, 18, -17, -9);
            site(shrine, 0, 0);
            for (const b of s.ornaments ?? []) site(b, -4.5, -4.5, plan.decor);
            keep(-5.8, 5.8, -5.8, 5.8);
            cross(1.6);
            for (const r of [7, 13, 18.5]) {
                roads.push(rect(-r, r, -r - 0.5, -r + 0.5), rect(-r, r, r - 0.5, r + 0.5), rect(-r - 0.5, -r + 0.5, -r, r), rect(r - 0.5, r + 0.5, -r, r));
            }
            site(castleKey, -12, -12); site('TOWN_CENTER', -12, 12); site('MARKET', 12, 12);
            site('UNIVERSITY', -4, -12); site('BARRACKS', 14.5, 4.5); site('STABLE', -14.5, 4.5);
            site('ARCHERY_RANGE', 4.5, 14.5); site('BLACKSMITH', -4.5, 15.5); site('MILL', 18, 18);
            for (const r of [8, 11, 15, 19]) squareRow(r, r >= 19 ? 0.14 : 0.1);
            grid(6, 4, 2, 0.14, 0.25);
            orchard(88);
            break;
        }
        case 'kraton': {
            // 马来/爪哇克拉顿王城：中央阿伦阿伦青草大广场（gr2＋双大树），正南层院王宫，周边密排甘榜聚落
            turf.push(rect(-5.4, 5.4, -5.4, 5.4));
            for (const e of [-1, 1]) tree(e * 2, 0.5);
            keep(-5.5, 5.5, -5.5, 5.5);
            site(castleKey, 0, 11); site('TOWN_CENTER', -6, 13);
            site(shrine, -10, 0); site('MARKET', 0, -10);
            (s.ornaments ?? []).forEach((b, k) => site(b, -10, 5 + k * 3.5, plan.decor));
            cross(1.6);
            site('BARRACKS', 11.5, 7.5); site('STABLE', 11.5, -7.5);
            site('UNIVERSITY', 11, 15); site('ARCHERY_RANGE', 15.5, -14.5);
            site('BLACKSMITH', -15.5, -12.5); site('MILL', -17, 17);
            for (const [x, y] of [[-14, -14], [14, -14], [16, 12], [-14, 13], [4, -16], [10, 17], [-17, -2], [-5, -16], [16, -4], [-17, 6]]) {
                arc(x, y, 2.8, 2.6, 0.04); arc(x, y, 5.6, 2.9, 0.12);
            }
            grid(6, 4, 2, 0.16, 0.25);
            orchard(92);
            break;
        }
        case 'lhasa': {
            // 青藏逻些圣城：北端宗山王宫堡群与两翼僧院学舍，城心大昭寺与八廓转经环街
            const ci = citadelRing(0, -13, 6, 4);
            site(castleKey, ci.cx, ci.cy);
            site('TOWN_CENTER', ci.cx - 4.5, ci.cy + 1);
            site('UNIVERSITY', ci.cx + 4.5, ci.cy + 1);
            site(shrine, 0, 2);
            for (const b of s.ornaments ?? []) site(b, 3.8, 2, plan.decor);
            keep(-4.6, 4.6, -2.6, 6.6);
            ringRoad(0, 2, 5.8, 1.6); ringRoad(0, 2, 10.2, 1.6);
            cross(1.6);
            arc(0, 2, 7.9, 2.7, 0.03, ['HOUSE'], 4);
            arc(0, 2, 12.6, 2.8, 0.08);
            site('MARKET', 12, 11); site('BARRACKS', -13.5, -12.5);
            site('STABLE', 13.5, -12.5); site('BLACKSMITH', -13.5, 11.5);
            site('ARCHERY_RANGE', -16.5, 17.5); site('MILL', 17, 17);
            gridZone(-20, -9, -20, -3, 6, 4, 2, 0.06, 0.15);
            gridZone(9, 20, -20, -3, 6, 4, 2, 0.06, 0.15);
            grown(6, 2, 0.12, 0.2);
            orchard(22);
            break;
        }
        case 'altepetl': {
            // 美洲帝国都城（阿兹特克/玛雅浮田神圣围城、印加紧致院落、雨林环屋）
            const isInca = o.style === 'INCA';
            const isHuts = o.style === 'TUPI' || o.style === 'MAPUCHE' || o.style === 'MUISCA';
            if (!isHuts && !isInca) {
                const ci = citadelRing(0, 0, 6, 6);
                site(shrine, ci.cx + 2.5, ci.cy - 2);
                site(castleKey, ci.cx - 3, ci.cy + 2);
                site('UNIVERSITY', ci.cx + 3, ci.cy + 3.5);
                // 浮田绿圃与水道
                for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
                    const y0 = sy > 0 ? 4 : -18, y1 = sy > 0 ? 18 : -4;
                    turf.push(rect(sx > 0 ? 11.2 : -13.8, sx > 0 ? 13.8 : -11.2, y0, y1));
                    turf.push(rect(sx > 0 ? 16.2 : -19.2, sx > 0 ? 19.2 : -16.2, y0, y1));
                }
                water(-16, -14, 4, 18); water(14, 16, 4, 18);
                water(-16, -14, -18, -4); water(14, 16, -18, -4);
            } else if (isInca) {
                road(-5, 5, -4.5, 4.5);
                site(castleKey, -8.5, -1); site(shrine, 8.5, -1); site('UNIVERSITY', 0, -9);
            } else {
                ringRoad(0, 0, 7.2, 1.4);
                keep(-6.5, 6.5, -6.5, 6.5);
                site(castleKey, -9, -1); site(shrine, 9, -1); site('UNIVERSITY', 0, -10);
            }
            cross(1.8);
            site('MARKET', 0, 12); site('TOWN_CENTER', -10, 11);
            site('BARRACKS', 11.5, -11.5); site('ARCHERY_RANGE', -11.5, -11.5);
            site('BLACKSMITH', 10.5, 11.5); site('MILL', -18, 18);
            if (isHuts) {
                for (const [r, miss] of [[9.0, 0.04], [12.2, 0.04], [15.6, 0.06], [19.0, 0.1]] as const) {
                    arc(0, 0, r, 2.6, miss);
                }
            } else if (isInca) {
                // 库斯科 kancha：各院三面围屋，一侧留入口，院心和中央广场不填房。
                for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
                    for (const x of [5, 12, 18]) for (const y of [5, 12, 18]) {
                        for (const dx of [-2, 0, 2]) {
                            home(sx * (x + dx), sy * (y + 2));
                            if (dx) home(sx * (x + dx), sy * (y - 2));
                        }
                        home(sx * (x - 2), sy * y); home(sx * (x + 2), sy * y);
                    }
                }
            } else if (o.style === 'AMERICA') {
                // 浮田水道两岸堤屋＋神圣围城四周对称卡普利街坊
                for (const y of [-19, -17, -15, -13, -11, -9, -7, -5, 5, 7, 9, 11, 13, 15, 17, 19]) {
                    for (const x of [-19, -12, 12, 19]) if (rnd() > 0.04) home(x, y);
                }
                for (const y of [-19, -17, -15, -13, -11, 11, 13, 15, 17, 19]) {
                    for (const x of [-9, -7, -5, -3, 3, 5, 7, 9]) if (rnd() > 0.04) home(x, y);
                }
                for (const x of [-19, -17, -12, 12, 17, 19]) {
                    for (const y of [-3, 3]) if (rnd() > 0.06) home(x, y);
                }
            } else {
                for (let x = -19.5; x <= 19.5; x += 4.2) for (let y = -19.5; y <= 19.5; y += 4.2) {
                    const cx = x + rnd() * 0.6 - 0.3, cy = y + rnd() * 0.6 - 0.3;
                    ([[0, -2], [2, 0], [0, 2], [-2, 0]] as const).forEach(([dx, dy]) => { if (rnd() > 0.1) home(cx + dx, cy + dy); });
                }
            }
            orchard(isInca ? 16 : 68);
            break;
        }
        case 'sahel': {
            // 非洲大城：西非大寺巴扎＋王家圆屋禁苑；埃塞俄比亚贡德尔式石墙皇苑
            const ci = citadelRing(-12, -12, 5, 5);
            site(castleKey, ci.cx, ci.cy);
            site('TOWN_CENTER', ci.cx + 3.5, ci.cy + 3.5);
            cross(1.8);
            road(-4.5, 4.5, -4.5, 4.5);
            site(shrine, 5.5, -5); site('MARKET', -4, 6); site('UNIVERSITY', 8, 8);
            site('BARRACKS', 14.5, -14.5); site('STABLE', 14.5, -8.5);
            site('BLACKSMITH', -15.5, 11.5); site('ARCHERY_RANGE', 14.5, 14.5); site('MILL', 5, 17);
            if (o.style === 'ETHIOPIANS') {
                for (const [x, y] of [[-14, 6], [15, -2], [14, 6], [-13, 16], [5, -15], [1, 15], [-5, -16], [17, -14], [-17, 17], [-7, 13], [10, -4]]) {
                    arc(x, y, 2.8, 2.5, 0.04, s.huts ?? ROUND_HUTS);
                    arc(x, y, 5.2, 2.8, 0.12, s.huts ?? ROUND_HUTS);
                }
                orchard(64);
            } else {
                arc(-12, 12, 4.5, 2.8, 0.04, s.huts ?? ROUND_HUTS);
                grown(5, 1, 0.03, 0.08);
                orchard(20);
            }
            break;
        }
        case 'karakorum': {
            // 漠北哈拉和林（半游牧半定居）：万安宫内城、回回巴扎、汉人工匠街坊、佛寺与四角宗王毡帐大营
            const ci = citadelRing(0, -13, 5, 4);
            site(castleKey, ci.cx, ci.cy);
            site('TOWN_CENTER', ci.cx + 3.5, ci.cy + 1);
            cross(1.8);
            // 东门回回巴扎、北侧佛寺、南门汉人工匠坊
            site('MARKET', 9, 4); site(shrine, 12, -13);
            site('BLACKSMITH', -5.5, 11.5); site('SIEGE_WORKSHOP', 5, 12); site('MILL', -11, 13);
            for (const v of [5, 8, 11, 14, 17, 19]) for (let u = -10; u <= 10; u += 2) {
                if (Math.abs(u) < 2.4) continue;
                if (rnd() > 0.06) home(u, v);
            }
            // 回回巴扎铺面沿东侧商街扩展
            for (const v of [-5, -3, 3, 6, 9]) for (const u of [4, 6, 8, 10]) {
                if (rnd() > 0.15) home(u, v);
            }
            // 西北/东北/西南/东南：蒙古宗王毡帐圈与草场
            for (const [cx, cy] of [[-14, -14], [15, -14], [-14, 7], [14, 13]]) {
                put(plan.main, 'YURT_H', cx, cy, 'AGE3');
                arc(cx, cy, 4.0, 2.8, 0.05, TENTS);
                arc(cx, cy, 6.6, 2.9, 0.12, TENTS);
            }
            pasture(-17, 17); pasture(17, -5); pasture(-17, -4);
            for (let k = 0; k < 10; k++) {
                const a = -19 + (k % 5) * 2.2, bb = k < 5 ? -18.5 : 18.5;
                if (Math.abs(a) < 2.5) continue;
                prop('TRADE:TRADE_CART_ORIE_EMPTY/move_0', a, bb, 1);
            }
            orchard(14);
            break;
        }
        case 'liao_shangjing': {
            // 漠南辽上京「日」字双城：横街以北皇城（大内＋四角契丹毡帐圈＋佛塔），以南汉城（对称棋盘里坊＋市肆＋官学）
            const ci = citadelRing(0, -12, 6, 4);
            // 皇城帐区用草原地表。宫墙以内、佛寺院基、通门大街和南城保留原有铺地。
            turf.push(rect(-HALF, HALF, -HALF, ci.cy - ci.hy),
                rect(-HALF, -ci.hx, ci.cy - ci.hy, -1.8),
                rect(ci.hx, 11, ci.cy - ci.hy, -11), rect(17, HALF, ci.cy - ci.hy, -11),
                rect(ci.hx, HALF, -11, -1.8));
            for (const e of [-1, 1]) turf.push(rect(e * 1.8, e * ci.hx, ci.cy + ci.hy, -1.8));
            site(castleKey, ci.cx, ci.cy - 0.5);
            site('TOWN_CENTER', ci.cx - 4.5, ci.cy + 1);
            // 日字中隔横街；南北大街从内城南门外向南贯通
            road(-HALF, HALF, -1.8, 1.8);
            road(-1.8, 1.8, ci.cy + ci.hy - 0.5, HALF);
            cloister(shrine, 14, -14);
            // 皇城两翼与北角契丹皇族毡帐圈
            for (const [cx, cy] of [[-14, -12], [14, -6], [-14, -5], [15, -16]]) {
                put(plan.main, 'YURT_H', cx, cy, 'AGE3');
                arc(cx, cy, 3.8, 2.8, 0.06, TENTS);
                arc(cx, cy, 6.2, 3.0, 0.2, TENTS);
            }
            pasture(-18, -18); pasture(18, -10);
            // 南半汉城：对称棋盘里坊直抵南墙角
            site('MARKET', -7, 6); site('UNIVERSITY', 8, 6);
            site('BARRACKS', -14.5, 13.5); site('STABLE', -14.5, 8.5);
            site('BLACKSMITH', 14.5, 13.5); site('MILL', 18, 18);
            grid(6, 4, 2, 0.03, 0.08, -EDGE, EDGE, 3, EDGE);
            orchard(18);
            break;
        }
    }

    return kit.finish({ castleKey, bridge: cultureBridgeFamily(o.style), paved: s.paved, turfTile: s.layout === 'liao_shangjing' ? 'gr7' : 'gr2' });
}
