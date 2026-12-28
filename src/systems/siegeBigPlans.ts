import { isWonderFounded } from '../data/wonderFoundedYears';
import type { BridgeFamily } from '../ui/scene13/Scene13SuburbanRoads';
import { SIEGE_CITY_SEG, type SiegeCityPlan } from './siegeCityPlans';
import { siegeCultureLook } from './siegeMediumPlans';
import { bridgeScale, cultureBridgeFamily } from './siegePlanBridges';
import { createPlanKit, type PlanKit } from './siegePlanKit';

/**
 * 战术攻城战的大城，55 格见方。每座名城按自己的史地格局排，年代不同格局也不同（写在 [起始年, 布局] 里）。
 * 方位照实际：x 朝东、y 朝南，画面右上为北；东西不翻，名城一眼认得出。
 * 专门布局尚未启用时返回 null，由调用方按大城尺寸排本文化的通用布局。
 */

interface Ctx extends PlanKit {
    style: string;
    year: number | null;
    /** 主城堡：放在宫城、内堡里 */
    castle(x: number, y: number): void;
    shrine: string;
    /** 地标：战斗那年已经建成才放 */
    landmark(asset: string, x: number, y: number, from?: number): boolean;
    /** 街坊：一块块房屋，块间留巷 */
    fill(x0: number, x1: number, y0: number, y1: number, wu?: number, wv?: number, lane?: number, missing?: number, garden?: number): void;
    /** 城门大街：从城门伸到离城心 inner 处 */
    gates(o: { n?: number; s?: number; w?: number; e?: number; half?: number }): void;
    /** 军营：兵营、马厩、靶场挨着 */
    camp(x: number, y: number): void;
    /** 园林、草场 */
    green(x0: number, x1: number, y0: number, y1: number, trees?: number): void;
    plaza(x0: number, x1: number, y0: number, y1: number): void;
    /** 南北向或东西向直河；bridges 是要紧的桥，其余街口收尾时自动补 */
    canal(dir: 'ns' | 'ew', at: number, from: number, to: number, width: number, bridges: readonly number[], family: BridgeFamily): void;
    /** 方形护城壕，四面正中架桥 */
    moat(x: number, y: number, r: number, width: number, family: BridgeFamily, sides?: string): void;
}
type Layout = (c: Ctx) => void;

/** 州府：子城居中偏北，前有谯楼，南面分市与寺 */
const prefecture: Layout = (c) => {
    const ci = c.citadelRing(0, -13, 7, 5);
    c.castle(0, -15);
    c.site('TOWN_CENTER', -6, -10); c.site('UNIVERSITY', 6, -10);
    for (const e of [-1, 1]) c.put(c.plan.aux, 'TOWER', e * 3.5, ci.cy + ci.hy + 2.5);
    c.gates({ n: -22, s: -4, w: 0, e: 0 });
    c.site('MARKET', -8, 6); c.site('MARKET', 8, 6);
    c.cloister(c.shrine, 14, 16); c.camp(-17, -15); c.site('BLACKSMITH', 16, -10); c.site('SIEGE_WORKSHOP', 18, -18);
    c.site('MILL', -20, 20);
    c.fill(-25, -2, 2, 25, 8, 4, 1); c.fill(2, 25, 2, 25, 8, 4, 1); c.fill(-25, -11, -25, -2, 6, 4, 1); c.fill(11, 25, -25, -2, 6, 4, 1);
    c.orchard(30);
};

/** 伊斯兰大城：大寺与巴扎居中，内堡占一角，巷子自然生长 */
const medina: Layout = (c) => {
    c.citadelRing(-14, -14, 5, 5); c.castle(-14, -15); c.site('TOWN_CENTER', -11, -11);
    c.plaza(-5, 5, -5, 4);
    c.site(c.shrine, 5, 4); c.site('MARKET', -5, 4); c.site('MARKET', 7, -6); c.site('UNIVERSITY', -2, 9);
    c.gates({});
    c.camp(14, -14); c.site('BLACKSMITH', 12, 10); c.cloister(c.shrine, 15, 17); c.cloister(c.shrine, -15, 14); c.site('MILL', 21, -21);
    c.grown(8, 2, 0.05, 0.2); c.orchard(26);
};

/** 罗马行省首府：方格街坊，广场压在十字街口 */
const colonia: Layout = (c) => {
    c.gates({}); c.plaza(-6, 6, 2, 10);
    c.site('ROMAN_BASILICA_AGE3', 9, 6, c.plan.decor); c.site('ROMAN_TEMPLE_AGE3', 0.5, 12.5, c.plan.decor); c.site('MARKET', -9, 6);
    c.citadelRing(-14, -14, 4, 4); c.castle(-14, -14);
    c.site('AMPHITHEATRE', 18, -18, c.plan.decor); c.site('UNIVERSITY', 14, 14); c.site('TOWN_CENTER', -14, 14);
    c.camp(-20, -3); c.site('BLACKSMITH', 20, 6);
    c.grid(6, 6, 1, 0.02, 0.1); c.orchard(16);
};

const LAYOUTS: Readonly<Record<string, ReadonlyArray<readonly [from: number, layout: Layout]>>> = {
    // ── 长安 ──
    city_changan: [
        // 汉长安：未央宫在西南、长乐宫在东南，桂宫北宫在未央以北，东市西市挤在西北角，百姓住北边和东北
        [-202, (c) => {
            c.citadelRing(-13, 12, 7, 7); c.castle(-13, 8);
            if (!c.landmark('ANCIENT_WONDER_WEIYANG', -13, 15)) c.site('TOWN_CENTER', -13, 15);
            c.site('UNIVERSITY', -17, 11);
            c.citadelRing(13, 12, 7, 7); c.site('TOWN_CENTER', 13, 9); c.site('UNIVERSITY', 10, 15); c.site('SCEN_HALL_OF_HEROES', 17, 15, c.plan.decor); c.green(14, 18, 5, 8, 6);
            c.gates({ n: 0, s: 0, w: 0, e: 0 });
            c.road(-15, -11, -27, -2);                                  // 横门大街，直通两市
            c.site('MARKET', -19, -19); c.site('MARKET', -7, -19); c.plaza(-24, -15, -23, -15); c.plaza(-11, -3, -23, -15);
            c.site('SIEGE_WORKSHOP', 0, 14); c.camp(20, -19); c.site('BLACKSMITH', -19, -8); c.site('MILL', 22, -6);
            for (const [x, y] of [[-20, -11], [6, -7]] as const) { c.site('TOWN_CENTER', x, y, c.plan.decor); c.green(x - 4, x + 4, y - 3, y + 3, 6); }
            c.fill(-25, -15, -25, -2, 4, 6, 1); c.fill(-11, -2, -25, -2, 4, 6, 1); c.fill(2, 25, -25, -2, 6, 6, 1);
            c.orchard(30);
        }],
        // 隋唐长安：宫城皇城居北正中，朱雀大街分东西，一坊坊方正整齐，东西两市对称，曲江在东南角
        [582, (c) => {
            c.citadelRing(0, -13, 8, 7); c.castle(0, -18);
            c.road(-7, 7, -14.2, -12.8); c.site('TOWN_CENTER', -5, -9); c.site('UNIVERSITY', 5, -9); c.site('BARRACKS', -6.5, -17.5);
            c.gates({ n: -23, s: -3, w: 0, e: 0, half: 2.5 });
            for (const e of [-1, 1]) { c.site('MARKET', e * 14, 5); c.plaza(e * 14 - 4, e * 14 + 4, 2.5, 9); }
            c.river([[17, 28], [18, 23], [22, 20], [28, 19]], 3.4); c.green(12.5, 25, 15, 25, 16);
            c.landmark('SCEN_PAGODA_E', 9, 18, 652); c.landmark('SCEN_PAGODA_D', -6, 6, 707);
            c.cloister(c.shrine, -17, 18); c.green(19, 25, -7, -2, 10); c.camp(-18, -18); c.site('BLACKSMITH', 17, -18); c.site('MILL', -22, 22);
            c.grid(6, 6, 2, 0.02, 0.2); c.orchard(20);
        }],
        // 明清西安：钟楼居中，秦王府在东北，鼓楼西北连着清真寺，南面文庙碑林
        [904, (c) => {
            c.put(c.plan.main, 'TOWER', 0.5, 0.5, 'AGE4'); c.plaza(-3, 4, -3, 4); c.gates({ n: -3, s: 4, w: -3, e: 4 });
            c.citadelRing(13, -13, 6, 5); c.castle(13, -14); c.site('TOWN_CENTER', 9, -10);
            c.put(c.plan.aux, 'TOWER', -5.5, -4.5, 'AGE4'); c.landmark('ORIE_MONASTERY_AGE3', -10, -9, 1392);
            c.site('MARKET', -7, 6); c.site('MARKET', 8, 6); c.site('UNIVERSITY', 6, 18); c.landmark('SCEN_PAGODA_E', -8, 20, 707);
            c.camp(-18, -18); c.site('BLACKSMITH', -18, 8); c.cloister(c.shrine, 18, 16); c.site('MILL', 22, 22);
            c.grid(8, 4, 1, 0.03, 0.1); c.orchard(26);
        }],
    ],
    // ── 洛阳 ──
    city_luoyang: [
        // 汉魏洛阳：宫城居北，铜驼街两旁列官署，永宁寺在宫南，大市在西、小市在东，金墉城守西北角
        [-1036, (c) => {
            c.citadelRing(0, -12, 7, 7); c.castle(0, -16); c.site('TOWN_CENTER', -5, -9); c.site('BARRACKS', 5.5, -8.5);
            c.citadelRing(-19, -19, 2, 2); c.put(c.plan.aux, 'OUTPOST', -19, -19);
            c.gates({ n: -22, s: -2, w: 0, e: 0, half: 2.5 });
            for (const y of [5, 10]) { c.site('TOWN_CENTER', -5, y, c.plan.decor); c.site('UNIVERSITY', 5, y, y === 5 ? c.plan.main : c.plan.decor); }
            c.landmark('SCEN_PAGODA_E', -10, 5, 516); c.cloister(c.shrine, 12, 16);
            c.site('MARKET', -19, 6); c.plaza(-24, -15, 2.5, 10); c.site('MARKET', 19, 6); c.plaza(15, 24, 2.5, 10);
            c.camp(18, -18); c.site('SIEGE_WORKSHOP', 18, -8); c.site('MILL', -21, 21);
            c.grid(6, 6, 2, 0.03, 0.2); c.orchard(24);
        }],
        // 隋唐洛阳：宫城皇城偏在西北，洛水东西穿城，天津桥接定鼎门大街，里坊排在南面和东面，南市最盛
        [605, (c) => {
            c.citadelRing(-14, -14, 7, 7); c.castle(-14, -18); c.site('TOWN_CENTER', -18, -10); c.site('UNIVERSITY', -9, -10);
            c.canal('ew', 0, -28, 28, 3.6, [-14, 0, 14], 'asian_stone');
            c.road(-16.5, -11.5, 2, 28); c.road(-15.5, -12.5, -4, -2); c.gates({ n: -2, s: 2 });
            c.site('MARKET', 7, 10); c.plaza(3, 12, 6, 15); c.site('MARKET', 12, -8); c.plaza(8, 17, -13, -4);
            c.landmark('SCEN_PAGODA_C', 18, 18); c.cloister(c.shrine, -6, 18); c.camp(20, -20); c.site('BLACKSMITH', -21, 8); c.site('SIEGE_WORKSHOP', 21, 8);
            c.fill(-25, -17, 3, 25, 6, 6, 2); c.fill(-11, -2, 3, 25, 6, 6, 2); c.fill(2, 25, 3, 25, 6, 6, 2); c.fill(2, 25, -25, -3, 6, 6, 2);
            for (let x = -24; x <= 24; x += 3) { c.tree(x, -2.8); c.tree(x + 1.5, 2.8); }
            c.orchard(16);
        }],
        [1127, prefecture],
    ],
    // ── 安阳 ──
    city_anyang: [
        // 殷墟：宫殿宗庙在洹水弯里，族邑一群群散在四周，铸铜作坊在南，没有方格街
        [-1300, (c) => {
            c.river([[-28, -8], [-15, -8], [-8, -17], [10, -17], [17, -9], [28, -9]], 3.2, [[0, -17, 'ns', 'wood', 1.8]]);
            c.gates({ n: -19, s: -2, w: -8, e: 8 });
            c.road(-7, 9, -13, -1, false);
            c.castle(1, -11); c.site('TOWN_CENTER', -6, -7); c.site('UNIVERSITY', 8, -6); c.site(c.shrine, 1, -4);
            c.site('BLACKSMITH', 5, 17); c.site('MARKET', -6, 10); c.camp(-17, 2); c.site('SIEGE_WORKSHOP', 14, 5);
            for (const [x, y] of [[-19, -18], [-18, 11], [-10, 19], [15, 16], [20, 3], [21, -18], [4, 9], [-4, -22]] as const) {
                c.fields.push(c.rect(x - 1.5, x + 1.5, y - 1.5, y + 1.5)); c.keep(x - 1.5, x + 1.5, y - 1.5, y + 1.5);
                c.arc(x, y, 3.2, 2.4, 0.05); c.arc(x, y, 5.9, 2.7, 0.12);
            }
            c.fill(-25, 25, 2, 25, 4, 2, 2, 0.35, 0.3); c.fill(-25, 25, -25, 0, 4, 2, 2, 0.4, 0.3); c.orchard(70);
        }],
        // 邺城：东西大街分南北，北为宫城，西北铜雀三台连着铜雀园，东北住贵戚，南面里坊
        [204, (c) => {
            c.citadelRing(0, -13, 7, 6); c.castle(0, -16); c.site('TOWN_CENTER', -5, -9); c.site('UNIVERSITY', 5, -9);
            for (const y of [-19, -13, -7]) { c.put(c.plan.decor, 'SCEN_HALL_OF_HEROES', -22, y); }
            c.green(-20, -11.5, -25, -2.5, 26);
            c.gates({ n: -21, s: -3, w: 0, e: 0 });
            for (const x of [-13, 13]) c.road(x - 1, x + 1, 2, 28);
            c.canal('ew', 11, -28, 28, 1.6, [-13, 0, 13], 'asian_stone');
            c.site('MARKET', -7, 6); c.site('MARKET', 7, 6); c.camp(-19, 18); c.site('BLACKSMITH', 19, 6); c.cloister(c.shrine, 7, 19); c.site('SIEGE_WORKSHOP', 19, 19);
            c.fill(12, 25, -25, -2, 6, 6, 1, 0.02, 0.2);
            c.fill(-25, -14, 2, 25, 4, 6, 1); c.fill(-12, -2, 2, 25, 4, 6, 1); c.fill(2, 12, 2, 25, 4, 6, 1); c.fill(14, 25, 2, 25, 4, 6, 1);
            c.orchard(16);
        }],
        [577, prefecture],
    ],
    // ── 开封 ──
    city_bianliang: [
        [-364, prefecture],
        // 北宋东京：外城套里城再套大内，御街正对宫门，汴河斜穿，州桥、相国寺一带最热闹，街市临街开店不设坊墙
        [955, (c) => {
            c.citadelRing(0, 0, 13, 13); c.citadelRing(0, -8, 4, 3); c.castle(0, -8);
            c.river([[-28, 9], [7, 9], [18, 17], [28, 17]], 2, [[0, 9, 'ns', 'asian_stone', 0.66]]);
            c.gates({ s: -2, n: -17, w: 0, e: 0 });
            c.site(c.shrine, 5, 5); c.site('TOWN_CENTER', 10, -8); c.site('UNIVERSITY', -10, -8); c.site('MARKET', -5, 5); c.site('MARKET', 6, -21);
            c.landmark('ASIA_WONDER_WEI', 21, -20, 1049); c.camp(-21, -20); c.site('SIEGE_WORKSHOP', 21, 5); c.site('BLACKSMITH', -20, 5); c.cloister(c.shrine, -20, 21);
            c.fill(-13, -2, 2, 13, 5, 2, 1, 0.02, 0); c.fill(2, 13, 2, 13, 5, 2, 1, 0.02, 0); c.fill(-13, -7, -13, -2, 4, 4, 1); c.fill(7, 13, -13, -2, 4, 4, 1);
            c.fill(-25, -17, -25, 25, 8, 4, 1); c.fill(17, 25, -25, 25, 8, 4, 1); c.fill(-16, -2, -25, -17, 6, 4, 1); c.fill(2, 16, -25, -17, 6, 4, 1); c.fill(-16, -2, 17, 25, 6, 4, 1); c.fill(2, 16, 17, 25, 6, 4, 1);
            for (let x = -24; x <= 6; x += 2.4) { c.tree(x, 7.4); c.tree(x, 10.6); }
            c.orchard(16);
        }],
        [1642, prefecture],
    ],
    // ── 成都 ──
    city_chengdu: [
        // 大城居中为宫，少城在西（一条长街、胡同像鱼骨），摩诃池贴宫西，两江从南面绕过，锦官作坊与市集在南
        [-311, (c) => {
            c.citadelRing(2, -5, 7, 7); c.castle(2, -8); c.site('TOWN_CENTER', -2, -1); c.site('UNIVERSITY', 7, -1);
            c.river([[-28, 17], [-10, 17], [4, 20], [28, 20]], 2.4, [[1, 19.4, 'ns', 'asian_stone', 0.85]]);
            c.gates({ n: -16, s: 5, w: -10, e: 13 });
            c.waters.push(c.rect(-10, -8.5, -11, -4)); c.keep(-10.2, -8.3, -11.2, -3.8);
            c.road(-19, -17.4, -25, 14);                                 // 少城长街
            for (let y = -23; y <= 13; y += 4) for (const x of [-24, -22, -20, -16, -14, -12]) c.home(x, y);
            for (let y = -21; y <= 13; y += 4) { c.roads.push(c.rect(-25, -11, y - 0.6, y + 0.6)); c.keep(-25, -11, y - 0.8, y + 0.8); }
            c.site('MARKET', -5, 10); c.site('MARKET', 8, 10); c.cloister(c.shrine, 18, 4); c.landmark('ASIA_WONDER_SHU', -12, 22, 223);
            c.camp(19, -19); c.site('BLACKSMITH', 17, 14); c.site('SIEGE_WORKSHOP', -20, 21); c.site('MILL', 22, 24);
            c.fill(-9, -2, -25, 15, 6, 4, 1); c.fill(2, 25, -25, -15, 6, 4, 1); c.fill(13, 25, -14, 18, 6, 4, 1); c.fill(2, 13, 6, 17, 4, 4, 1); c.fill(-25, 25, 21, 25, 6, 4, 1);
            for (let x = -24; x <= 24; x += 3) c.tree(x, x < -8 ? 15 : 17.6);
            c.orchard(34);
        }],
    ],
    // ── 北京 ──
    city_beijing: [
        [-1045, prefecture],
        // 元大都到明清北京：中轴一线，宫城套在皇城里，西侧太液池，北有钟鼓楼，胡同东西成排，南面是商街与天坛
        [1267, (c) => {
            c.citadelRing(0, -5, 10, 9); c.citadelRing(1, -4, 4, 5);
            c.castle(1, -8); if (!c.landmark('ASIA_WONDER_WU', 1.5, -1.5, 1420)) c.site('TOWN_CENTER', 1, -1);
            c.waters.push(c.rect(-10.5, -7.8, -14, 3)); c.keep(-10.8, -7.5, -14.2, 3.2); c.green(-6, 9, -14.5, -13, 10);
            c.gates({ n: -18, s: 8, w: -14, e: 14, half: 2 });
            c.put(c.plan.aux, 'TOWER', -3.5, -20.5, 'AGE4'); c.put(c.plan.aux, 'TOWER', 3.5, -20.5, 'AGE4');
            c.road(-28, 28, 10, 12);
            c.site('MARKET', -5, 15); c.site('MARKET', 5, 15); c.site('UNIVERSITY', 17, -20); c.landmark('SCEN_PAGODA_C', -20, -7, 1279); c.cloister(c.shrine, 20, -8);
            if (c.landmark('ASIA_WONDER_CHINESE', 16.5, 20.5, 1420)) c.green(11, 22, 15, 25, 22);
            c.green(-22, -12, 17, 25, 18);
            c.camp(-20, -20); c.site('BLACKSMITH', -19, 7); c.site('SIEGE_WORKSHOP', 20, 7);
            c.fill(-25, -15, -25, 10, 10, 2, 1, 0.02, 0); c.fill(15, 25, -25, 10, 10, 2, 1, 0.02, 0); c.fill(-14, -2, -25, -17, 10, 2, 1, 0.02, 0); c.fill(2, 14, -25, -17, 10, 2, 1, 0.02, 0);
            c.fill(-25, -2, 12, 25, 8, 2, 1, 0.04, 0); c.fill(2, 25, 12, 25, 8, 2, 1, 0.04, 0); c.orchard(20);
        }],
    ],
    // ── 金陵 ──
    city_nanjing: [
        // 六朝建康：台城在北，御道直下朱雀航过秦淮河，两岸市肆民居，佛寺遍布
        [229, (c) => {
            c.citadelRing(0, -13, 8, 6); c.castle(0, -16); c.site('TOWN_CENTER', -6, -9); c.site('UNIVERSITY', 6, -9);
            c.gates({ n: -21, s: -4, w: 0, e: 0, half: 2.3 });
            c.river([[-28, 21], [-14, 21], [-6, 14], [8, 14], [16, 9], [28, 9]], 2.4, [[0, 14, 'ns', 'wood', 1.35]]);
            for (const [x, y] of [[-17, -14], [17, -17], [15, 18], [-16, 8]] as const) c.cloister(c.shrine, x, y);
            c.site('MARKET', -8, 7); c.site('MARKET', 7, 19); c.camp(-19, -4); c.site('SIEGE_WORKSHOP', 19, -8); c.site('BLACKSMITH', -20, 15);
            c.grown(8, 2, 0.05, 0.25); c.orchard(50);
        }],
        // 明南京：宫城偏在城东，城西南沿秦淮河是老街市，贡院夫子庙临河，鼓楼居中偏北，西北是军营
        [1366, (c) => {
            c.citadelRing(14, -5, 8, 9); c.citadelRing(14, -4, 4, 4); c.castle(14, -4); c.site('TOWN_CENTER', -7, -5); c.site('UNIVERSITY', -5, -21);
            c.gates({ n: 0, s: 0, w: 0 });
            c.river([[-28, 19], [-16, 19], [-6, 12], [10, 12], [28, 12]], 2.2, [[0, 12, 'ns', 'asian_stone', 0.75], [-20, 19, 'ns', 'asian_stone', 0.75]]);
            c.put(c.plan.aux, 'TOWER', -3.5, -14.5, 'AGE4'); c.site('UNIVERSITY', 5, 9); c.site('MARKET', -7, 7); c.site('MARKET', -14, 11); c.site(c.shrine, 9, 16);
            c.landmark('ASIA_WONDER_WEI', -7, 21, 1428); c.camp(-19, -20); c.site('SIEGE_WORKSHOP', -20, -10); c.site('BLACKSMITH', -20, 6); c.cloister(c.shrine, 8, -21);
            c.fill(-25, -2, 2, 25, 8, 4, 1, 0.02, 0); c.fill(2, 25, 8, 25, 6, 4, 1); c.fill(-25, -2, -25, -2, 6, 4, 2, 0.08, 0.3); c.fill(2, 25, -25, -18, 6, 4, 1);
            c.orchard(30);
        }],
    ],
    // ── 杭州 ──
    city_hangzhou: [
        // 宫城反在南端凤凰山麓，御街一路向北，盐桥河、市河与御街并行，城狭长，临河挨户
        [591, (c) => {
            c.citadelRing(-10, 17, 6, 4); c.castle(-11, 17); c.site('TOWN_CENTER', -6, 18);
            c.canal('ns', 7, -28, 28, 1.8, [-14, 0, 14], 'asian_stone'); c.canal('ns', 17, -28, 28, 1.8, [-14, 0, 14], 'asian_stone');
            c.gates({ n: 0, s: 0, w: 0, e: 0 }); for (const y of [-14, 14]) c.road(2, 28, y - 0.8, y + 0.8);
            c.road(-15, -13, -28, 9);
            c.site('UNIVERSITY', -7, 8); c.site('MARKET', -6, -5); c.site('MARKET', 4, 5); c.cloister(c.shrine, -20, -6); c.landmark('SCEN_PAGODA_D', -21, 10, 977); c.landmark('ASIA_WONDER_KHITANS', 21, 22, 1165);
            c.camp(-20, -20); c.site('SIEGE_WORKSHOP', 21, -20); c.site('BLACKSMITH', 12, -8); c.cloister(c.shrine, 12, 19);
            c.fill(-25, -15, -25, 25, 8, 2, 1, 0.03, 0); c.fill(-13, -2, -25, 11, 10, 2, 1, 0.02, 0); c.fill(2, 6, -25, 25, 4, 2, 1, 0.02, 0); c.fill(8, 16, -25, 25, 8, 2, 1, 0.02, 0); c.fill(18, 25, -25, 25, 6, 2, 1, 0.04, 0);
            for (let y = -24; y <= 24; y += 3) { c.tree(5.7, y); c.tree(18.4, y + 1); }
            c.orchard(30);
        }],
    ],
    // ── 姑苏 ──
    city_gusu: [
        // 平江图：子城居中，河道纵横与街巷并行成双棋盘，家家前街后河，北寺塔、玄妙观、府学各有定处
        [-514, (c) => {
            c.citadelRing(1, 1, 4, 4); c.castle(1, 0);
            for (const x of [-18, -10, 11, 19]) c.canal('ns', x, -28, 28, 1.4, [-14.8, 0, 14.8], 'asian_stone');
            for (const y of [-20, -11, 11, 20]) c.canal('ew', y, -28, 28, 1.4, [-14, 0, 15], 'asian_stone');
            c.gates({ n: -8, s: 9, w: -8, e: 9, half: 1.6 });
            for (const y of [-14.8, 14.8]) c.road(-28, 28, y - 0.7, y + 0.7);
            for (const x of [-14, 15]) c.road(x - 0.7, x + 0.7, -28, 28);
            c.site('MARKET', -5, -6); c.site('TOWN_CENTER', 6, -6); c.site('UNIVERSITY', -6, 17); c.landmark('SCEN_PAGODA_D', -5, -23); c.site(c.shrine, 5, -17);
            c.landmark('SCEN_PAGODA_E', 5, 17, 982); c.camp(23, -23); c.site('BLACKSMITH', 23, 6); c.site('MARKET', -23, -5); c.site('SIEGE_WORKSHOP', 23, 23); c.site('MILL', -22, 23);
            for (const [x0, x1] of [[-25, -19], [-17, -15], [-13, -11], [-9, -2], [2, 10], [12, 14], [16, 18], [20, 25]]) {
                for (const [y0, y1] of [[-25, -21], [-19, -16], [-14, -12], [-10, -2], [2, 10], [12, 14], [16, 19], [21, 25]]) c.fill(x0, x1, y0, y1, 8, 2, 1, 0.03, 0);
            }
            c.orchard(30);
        }],
    ],
    // ── 番禺 ──
    city_panyu: [
        // 子城居中，西城是蕃坊、光塔立在坊里，六脉渠南北通珠江，码头在城南
        [-214, (c) => {
            c.citadelRing(0, -8, 6, 5); c.castle(0, -10); c.site('TOWN_CENTER', -4, -5); c.site('UNIVERSITY', 5, -5);
            c.canal('ew', 23.5, -28, 28, 5, [], 'asian_stone');
            c.canal('ns', -11, -28, 21, 1.6, [0, 12], 'asian_stone'); c.canal('ns', 12, -28, 21, 1.6, [0, 12], 'asian_stone');
            c.gates({ n: -16, s: 0, w: 0, e: 0 }); c.road(-28, 28, 11.2, 12.8); c.road(-25, 25, 19.4, 20.8);
            c.landmark('ORIE_MONASTERY_AGE3', -17, 6, 750); c.site('MARKET', -5, 6); c.site('MARKET', 6, 16); c.landmark('SCEN_PAGODA_D', -17, -10, 537);
            c.cloister(c.shrine, 18, -8); c.camp(19, -19); c.site('BLACKSMITH', 17, 6); c.site('SIEGE_WORKSHOP', -19, -20); c.site('MILL', 22, 17);
            c.fill(-25, -12, -25, 19, 6, 2, 1, 0.04, 0); c.fill(-10, -2, -25, 19, 8, 2, 1, 0.03, 0); c.fill(2, 11, -25, 19, 8, 2, 1, 0.03, 0); c.fill(13, 25, -25, 19, 6, 2, 1, 0.04, 0);
            c.orchard(44);
        }],
    ],
    // ── 江户 ──
    city_edo: [
        // 江户城居中，壕沟一层层绕出去；西面南面是大名宅邸，东面日本桥町屋密集、水路通港，寺社压在东北与南端
        [1590, (c) => {
            c.moat(0, 0, 7, 1.8, 'wood'); c.castle(0, 0); for (const e of [-1, 1]) for (const f of [-1, 1]) c.put(c.plan.aux, 'TOWER', e * 4.5, f * 4.5);
            c.river([[-15, 14.5], [-15, -14.5], [15, -14.5], [15, 28]], 1.8, [[-15, 0, 'ew', 'wood', 1], [0, -14.5, 'ns', 'wood', 1], [15, 0, 'ew', 'wood', 1]]);
            c.canal('ns', 21.5, -28, 28, 1.6, [0], 'wood');
            c.gates({ n: -8, s: 8, w: -8, e: 8, half: 1.6 });
            c.site('TOWN_CENTER', -10, -10); c.site('BARRACKS', 10, -10); c.site('STABLE', -10, 10); c.site('MARKET', 18, 5); c.site('UNIVERSITY', 10, 10);
            c.cloister(c.shrine, 19, -20); c.cloister(c.shrine, 5, 21); c.cloister(c.shrine, 6, -20); c.site('SCEN_TORII_GATE', 18, -15, c.plan.decor);
            c.site('BLACKSMITH', 18, 19); c.site('ARCHERY_RANGE', -20, -20);
            c.fill(-25, -16.5, -25, 25, 8, 6, 1, 0.02, 0.5); c.fill(-14, -2, 16, 25, 6, 6, 1, 0.02, 0.5); c.fill(-14, -2, -25, -16, 6, 6, 1, 0.02, 0.4); c.fill(2, 14, -25, -16, 6, 4, 1); c.fill(2, 14, 16, 25, 6, 4, 1);
            c.fill(16.4, 20.4, -25, 25, 4, 2, 1, 0.02, 0); c.fill(22.6, 25, -25, 25, 2, 2, 1, 0.02, 0);
            c.fill(-13.5, 14, -13, 13.5, 4, 4, 1, 0.02, 0.2); c.orchard(40);
        }],
    ],
    // ── 京都 ──
    city_kyoto: [
        // 平安京：大内里居北正中，朱雀大路分左右京，条坊方正，东寺西寺对称，东市西市各占一边，神泉苑贴宫南
        [794, (c) => {
            c.citadelRing(0, -15, 8, 5); c.castle(0, -17); c.site('TOWN_CENTER', -6, -12); c.site('UNIVERSITY', 6, -12);
            c.gates({ n: -23, s: -6, w: 0, e: 0, half: 2.5 });
            for (const e of [-1, 1]) { c.cloister(c.shrine, e * 7, 21); c.site('MARKET', e * 14, 13); c.plaza(e * 14 - 3.5, e * 14 + 3.5, 10, 16); }
            c.waters.push(c.rect(4.5, 9, -5, -3)); c.green(3.5, 10, -6, -2.6, 8);
            c.camp(-19, -19); c.site('BLACKSMITH', 19, -19); c.site('MILL', -22, 22);
            c.grid(6, 6, 2, 0.04, 0.3); c.orchard(30);
        }],
        // 近世京都：御所在东北，二条城在西带内濠，寺町沿东缘一字排开，鸭川从东面流过，町屋窄长成排
        [1392, (c) => {
            c.citadelRing(10, -14, 4, 5); c.site('TOWN_CENTER', 10, -16); c.site('UNIVERSITY', 9, -11);
            c.moat(-11, -8, 5.5, 1.6, 'wood', 'es'); c.castle(-11, -8);
            c.canal('ns', 24, -28, 28, 2.6, [0, 12], 'wood'); c.gates({ n: 0, s: 0, w: 0, e: 0, half: 1.6 }); c.road(2, 28, 11.2, 12.8);
            for (const y of [-21, -14, -7, 7, 18]) c.cloister(c.shrine, 20.5, y);
            c.site('MARKET', -5, 6); c.site('MARKET', 6, 6); c.cloister(c.shrine, -7, 21); c.landmark('SCEN_PAGODA_C', -12, 22); c.site('SCEN_TORII_GATE', 15, 14, c.plan.decor);
            c.camp(-20, -20); c.site('BLACKSMITH', -19, 7);
            c.fill(-25, -2, -25, 25, 4, 6, 1, 0.02, 0.15); c.fill(2, 18, -25, 25, 4, 6, 1, 0.02, 0.15); c.infillGrid(2, 2, 0, 0, 0.3, () => 'HOUSE', 3, 17, -24, 24); c.orchard(40);
        }],
    ],
    // ── 大阪 ──
    city_osaka: [
        // 天守在东北台地，两重壕沟；西面船场町屋方格、堀川通船，大川横过城北，寺町排在南面
        [1583, (c) => {
            c.canal('ew', -23.5, -28, 28, 2.6, [0], 'wood');
            c.moat(11, -8, 5.5, 1.8, 'wood', 'ws'); c.castle(11, -8); c.moat(11, -8, 10.5, 1.8, 'wood', 'ws');
            for (const e of [-1, 1]) for (const f of [-1, 1]) c.put(c.plan.aux, 'TOWER', 11 + e * 8.5, -8 + f * 8.5);
            c.canal('ns', -4.5, -22, 28, 1.8, [0, 12], 'wood'); c.canal('ns', -19, -22, 28, 1.6, [0, 12], 'wood');
            c.gates({ w: 2, s: 4, n: -21, half: 1.6 }); c.road(13, 28, 4, 5.6); c.road(-28, 28, 11.2, 12.8);
            c.site('MARKET', -9, 5); c.site('MARKET', -10, -6); c.site('UNIVERSITY', 6, 7); c.site('TOWN_CENTER', 16, 9); c.camp(18, -19);
            for (const x of [6, 12, 18]) c.cloister(c.shrine, x, 16); c.landmark('SCEN_PAGODA_C', 11, 22, 593); c.site('SCEN_TORII_GATE', 22, 22, c.plan.decor); c.site('BLACKSMITH', -22, -8);
            c.fill(-18, -5.6, -21.5, 25, 4, 4, 1, 0.02, 0.1); c.fill(-25, -20, -21.5, 25, 4, 4, 1, 0.03, 0.1); c.fill(-3.4, 25, 5.8, 25, 4, 4, 1, 0.04, 0.2); c.fill(-3.4, 0.4, -21.5, 25, 2, 4, 1);
            c.infillGrid(2, 2, 0, 0, 0.15, () => 'HOUSE', 1, 24, -20, 3);   // 二之丸、三之丸的武家宅
            c.orchard(36);
        }],
    ],
    // ── 迦太基 ──
    city_jiataji: [
        // 布匿迦太基：比尔萨山卫城居中，三条大道直下海边，圆形军港连着长方商港在东南
        [-814, (c) => {
            c.citadelRing(-6, -8, 6, 5); c.castle(-8, -9); c.site(c.shrine, -2, -9);
            c.waters.push(`<circle cx="${c.world(17, 13)[0]}" cy="${c.world(17, 13)[1]}" r="5.6" fill="#fff"/>`); c.landmark('ROMAN_COTHON_AGE3', 17, 13); c.keep(11, 23, 7, 19);
            c.waters.push(c.rect(15, 20, 18, 28)); c.keep(14.8, 20.2, 18, 28); c.canal('ns', 26, -28, 28, 3, [], 'wood');
            c.gates({ n: -17, s: 0, w: 0, e: 0 }); c.plaza(2, 10, 2, 9);
            c.site('MARKET', 5, 12); c.site('TOWN_CENTER', -6, 5); c.site('UNIVERSITY', 8, -6); c.camp(-19, -19); c.site('SIEGE_WORKSHOP', 10, 21); c.site('BLACKSMITH', -20, 6); c.cloister(c.shrine, -12, 19); c.site('MILL', -21, 21);
            c.fill(-25, -2, 2, 25, 6, 4, 1, 0.02, 0); c.fill(2, 24, 2, 25, 6, 4, 1, 0.02, 0); c.fill(-25, -16, -25, -2, 4, 6, 1); c.fill(4, 24, -25, -2, 6, 4, 1, 0.02, 0); c.fill(-15, -2, -25, -16, 4, 6, 1);
            c.orchard(26);
        }],
        // 罗马迦太基：比尔萨山顶改作广场，方格街坊，圆形剧场与赛车场在西边
        [-44, (c) => {
            c.gates({}); c.plaza(-8, 5, -9, -2.2); c.citadelRing(14, -14, 4, 4); c.castle(14, -14);
            c.site('ROMAN_BASILICA_AGE3', -6, -12, c.plan.decor); c.site('ROMAN_TEMPLE_AGE3', 3, -12, c.plan.decor);
            c.waters.push(`<circle cx="${c.world(17, 13)[0]}" cy="${c.world(17, 13)[1]}" r="5.6" fill="#fff"/>`); c.landmark('ROMAN_COTHON_AGE3', 17, 13); c.waters.push(c.rect(15, 20, 18, 28)); c.keep(11, 23, 7, 28); c.canal('ns', 26, -28, 28, 3, [], 'wood');
            c.site('AMPHITHEATRE', -20, -8, c.plan.decor); c.site('ROMAN_CIRCUS_AGE3', -18, 19, c.plan.decor); c.site('UNIVERSITY', 21, -4); c.site('MARKET', 6, 5); c.site('TOWN_CENTER', -6, 5);
            c.camp(-19, -20); c.site('BLACKSMITH', -20, 5); c.cloister(c.shrine, 5, 18);
            c.grid(6, 4, 1, 0.02, 0); c.orchard(20);
        }],
        [698, medina],
    ],
    // ── 那不勒斯 ──
    city_naples: [
        // 希腊老城的三条横街一直没变，窄巷竖切成长条街坊；新堡在西南临海，大教堂在东北
        [-470, (c) => {
            c.canal('ew', 25, -28, 28, 4, [], 'wood');
            c.citadelRing(-16, 14, 4, 4); c.castle(-16, 14);
            c.gates({ n: 0, s: 0, w: 0, e: 0, half: 1.6 }); for (const y of [-9.5, 9.5]) c.road(-28, 28, y - 1, y + 1);
            c.plaza(2, 8, 1.6, 7); c.site('MARKET', 5, 4); c.site('TOWN_CENTER', -5, 4); c.site(c.shrine, 9, -5);
            if (c.year !== null && c.year < 500) { c.site('ROMAN_CIRCUS_AGE3', -7, -14, c.plan.decor); c.site('ROMAN_TEMPLE_AGE3', 8, -14, c.plan.decor); }
            else { c.landmark('MEDI_WONDER_SICILIANS', 9, -14, 1313); c.site('UNIVERSITY', -7, -13); }
            c.cloister(c.shrine, -15, -5); c.camp(-19, -19); c.site('BLACKSMITH', 17, 18); c.site('SIEGE_WORKSHOP', 18, -19); c.road(-25, 25, 20.6, 22.4);
            for (const [y0, y1] of [[-25, -10.5], [-8.5, -1.6], [1.6, 8.5], [10.5, 20.5]]) { c.fill(-25, -1.6, y0, y1, 2, 14, 1, 0.02, 0); c.fill(1.6, 25, y0, y1, 2, 14, 1, 0.02, 0); }
            c.orchard(20);
        }],
    ],
    // ── 科尔多瓦 ──
    city_cordoba: [
        [-169, (c) => { c.canal('ew', 23, -28, 28, 4, [0], 'roman_stone'); colonia(c); }],
        // 倭马亚都城：大清真寺与王宫并列在桥头，瓜达尔基维尔河横在城南，桥是罗马旧桥
        [711, (c) => {
            c.canal('ew', 23, -28, 28, 4, [0], 'roman_stone');
            c.citadelRing(-11, 13, 5, 4); c.castle(-11, 13); c.gates({});
            c.site('ORIE_MONASTERY_AGE3', 5, 14); c.site('ORIE_MONASTERY_AGE3', 9, 14, c.plan.decor); c.plaza(3, 11, 11, 18);
            c.site('MARKET', 5, 5); c.site('MARKET', 16, 15); c.site('UNIVERSITY', -6, 5); c.site('TOWN_CENTER', 6, -7);
            for (const [x, y] of [[-15, -12], [15, -15], [-4, -18]] as const) c.cloister(c.shrine, x, y);
            c.camp(-20, -20); c.site('BLACKSMITH', 20, -5); c.site('MILL', -21, 19);
            c.fill(-25, -2, -25, 20, 4, 2, 1, 0.04, 0.1); c.fill(2, 25, -25, 20, 4, 2, 1, 0.04, 0.1); c.orchard(40);
        }],
    ],
    // ── 安提俄基亚 ──
    city_antiejiya: [
        // 柱廊大街南北直贯，奥龙特斯河在西北分成两股抱着王宫岛，卫城在东面山坡
        [-300, (c) => {
            c.river([[-28, 14], [-23, 6], [-23, -4], [-15, -12], [-7, -16], [-7, -28]], 2.4, [[-23, 0, 'ew', 'roman_stone', 0.8]]);
            c.river([[-22, -6], [-22, -17], [-16, -24], [-7, -24]], 2);
            c.site('TOWN_CENTER', -15, -18); c.site('AMPHITHEATRE', -11, -21, c.plan.decor);
            c.citadelRing(17, -10, 4, 5); c.castle(17, -10);
            c.gates({ half: 2.5 }); for (let y = -22; y <= 22; y += 4) if (Math.abs(y) > 3) for (const e of [-1, 1]) c.tree(e * 3.1, y);
            c.plaza(3, 11, 3, 9); c.site('MARKET', 7, 12); c.site('UNIVERSITY', -7, 7); c.site(c.shrine, 7, -7); c.cloister(c.shrine, -14, 16); c.cloister(c.shrine, 15, 18);
            c.camp(18, 6); c.site('BLACKSMITH', -17, 5); c.site('SIEGE_WORKSHOP', 8, -21); c.site('MILL', -21, 21);
            c.fill(-25, -2.5, 2.5, 25, 6, 4, 1, 0.03, 0); c.fill(2.5, 25, 2.5, 25, 6, 4, 1, 0.03, 0); c.fill(-22, -2.5, -25, -2.5, 6, 4, 1, 0.03, 0); c.fill(2.5, 11, -25, -2.5, 4, 4, 1); c.fill(11, 25, -25, -18, 4, 4, 1);
            c.orchard(30);
        }],
    ],
    // ── 巴格达 ──
    city_bageda: [
        [640, medina],
        // 曼苏尔团城：金门宫与大寺正居圆心，四门大道直射出去，官署民居排成圆环，城外四角是卡尔赫等市镇，底格里斯河在东
        [762, (c) => {
            c.canal('ns', 25.6, -28, 28, 3.6, [0], 'wood');
            c.plaza(-5, 5, -5, 5); c.taken.pop(); c.castle(0, -1.5); c.site(c.shrine, 0.5, 2.5); c.keep(-5, 5, -5, 5); c.gates({ n: -5, s: 5, w: -5, e: 5, half: 1.8 });
            for (const r of [7.6, 14.4, 19.2]) c.ringRoad(0, 0, r, r > 19 ? 1.6 : 1.2);
            for (let k = 0; k < 24; k++) { const t = (k + 0.5) / 24 * Math.PI * 2; c.put(c.plan.aux, 'TOWER', Math.cos(t) * 20.8, Math.sin(t) * 20.8); }
            c.river(Array.from({ length: 49 }, (_, k) => [Math.cos(k / 24 * Math.PI) * 22.8, Math.sin(k / 24 * Math.PI) * 22.8] as [number, number]), 1.2,
                [[-22.8, 0, 'ew', 'wood', 0.8], [22.8, 0, 'ew', 'wood', 0.8], [0, -22.8, 'ns', 'wood', 0.8], [0, 22.8, 'ns', 'wood', 0.8]]);
            for (const [b, t] of [['TOWN_CENTER', 0.8], ['UNIVERSITY', 2.4], ['BARRACKS', 3.9], ['STABLE', 5.5]] as const) c.site(b, Math.cos(t) * 11, Math.sin(t) * 11);
            c.arc(0, 0, 9.6, 2.35, 0.02); c.arc(0, 0, 12, 2.3, 0.02); c.arc(0, 0, 16.6, 2.2, 0.02);
            c.site('MARKET', -20, 21); c.site('MARKET', 19, 21); c.cloister(c.shrine, -21, -21); c.site('BLACKSMITH', 20, -21);
            for (const e of [-1, 1]) for (const f of [-1, 1]) for (let x = 12; x <= 24; x += 2) for (let y = 12; y <= 24; y += 2) if (Math.hypot(x, y) > 25.2) c.home(e * x, f * y);
            c.orchard(60);
        }],
        // 东岸新城：哈里发宫压在河边，巴扎与学宫围着它长开，城西就是河与浮桥
        [946, (c) => {
            c.canal('ns', -23, -28, 28, 4.4, [0], 'wood');
            c.citadelRing(-10, 9, 6, 5); c.castle(-12, 9); c.site('TOWN_CENTER', -6, 10); c.green(-14, -5, 13, 14.4, 6); c.gates({});
            c.site(c.shrine, 5, 5); c.site('MARKET', 6, -6); c.site('MARKET', -7, -6); c.landmark('SCEN_DOME_OF_THE_ROCK', 16, 4, 1130);
            c.site('UNIVERSITY', -15, -5, c.plan.main); c.cloister(c.shrine, 15, -15); c.cloister(c.shrine, 8, 19); c.camp(-14, -20); c.site('BLACKSMITH', 20, 14); c.site('SIEGE_WORKSHOP', 21, -20);
            c.fill(-19, -2, -25, 25, 4, 2, 1, 0.05, 0.1); c.fill(2, 25, -25, 25, 4, 4, 1, 0.04, 0.2); c.orchard(50);
        }],
    ],
    // ── 伦敦 ──
    city_lundun: [
        // 泰晤士河在南，伦敦桥正对南门，伦敦塔守东南角，圣保罗在西端，齐普赛街横贯东西，市政厅在北
        [43, (c) => {
            c.canal('ew', 23.4, -28, 28, 5, [0], 'medieval_stone');
            c.gates({ n: 0, s: 0, w: 0, e: 0, half: 1.8 });
            c.citadelRing(17, 13, 4, 4);
            c.castle(17, 13);
            const roman = c.year !== null && c.year < 410;
            if (roman) { c.site('ROMAN_BASILICA_AGE3', 7, -6, c.plan.decor); c.site('ROMAN_FORUM_AGE3', 7, 5, c.plan.decor); c.plaza(3, 11, -3, 3); c.site('AMPHITHEATRE', -11, -15, c.plan.decor); }
            else if (!c.landmark('WEST_WONDER_BRITONS', -14.5, 6.5, 1221)) c.site(c.shrine, -14, 6);
            c.green(-19, -10, 3, 10.5, 8); c.site('MARKET', -5, -4); c.site('MARKET', 6, 5); c.site('TOWN_CENTER', -7, -14); c.site('UNIVERSITY', -21, 7);
            c.road(-25, 25, 18.6, 20.6);
            for (const [x, y] of [[8, -13], [-5, 12], [18, -5], [8, 14], [-19, -5]] as const) c.site(c.shrine, x, y, c.plan.decor);
            c.camp(19, -19); c.site('BLACKSMITH', -19, 15); c.pasture(-21, -21); c.pasture(-17, -21); c.site('MILL', 7, -22);
            c.grown(6, 1, 0.05, 0.2); c.orchard(26);
        }],
    ],
    // ── 巴黎 ──
    city_bali: [
        // 塞纳河分两股抱住西岱岛：岛东巴黎圣母院、岛西王宫；右岸中央市场与卢浮宫，左岸大学与修院
        [-52, (c) => {
            const fam: BridgeFamily = 'medieval_stone';
            c.river([[-28, 9.5], [-16, 9.5], [-11, 5], [11, 5], [16, 9.5], [28, 9.5]], 2.2, [[0, 5, 'ns', fam, 0.76]]);
            c.river([[-16, 9.5], [-11, 14], [11, 14], [16, 9.5]], 2.2, [[0, 14, 'ns', fam, 0.76]]);
            c.gates({ half: 1.7 });
            if (!c.landmark('WEST_WONDER_FRANKS', 7.5, 9.5, 1163)) c.site(c.shrine, 7.5, 9.5);
            c.site('TOWN_CENTER', -7, 9); for (const x of [-11, -3, 3, 11]) c.home(x, 9);
            const louvre = c.year === null || c.year >= 1190;
            if (louvre) { c.citadelRing(-17, -5, 3, 3); c.castle(-17, -5); } else c.castle(-6, -4);
            c.site('MARKET', 6, -6); c.site('MARKET', -5, -6); c.plaza(2, 10, -10, -2); c.site('UNIVERSITY', 6, 19); c.site('UNIVERSITY', -5, 21, c.plan.decor);
            c.cloister(c.shrine, -15, 19); c.cloister(c.shrine, 16, 18); c.site(c.shrine, -6, -14); c.camp(18, -19); c.site('BLACKSMITH', 19, -6); c.site('MILL', -21, -21);
            c.grown(6, 1, 0.04, 0.2); c.orchard(30);
        }],
    ],
    // ── 罗马 ──
    city_luoma: [
        // 台伯河在西弯过，卡皮托利卫城俯视广场，斗兽场在东，大竞技场在南谷，战神广场在西北，满城公寓街坊
        [-509, (c) => {
            c.river([[-14, -28], [-14, -22], [-20, -13], [-20, 6], [-12, 12], [-12, 18], [-16, 24], [-16, 28]], 2.8, [[-20, 0, 'ew', 'roman_stone', 0.95]]);
            c.gates({ half: 1.8 });
            c.citadelRing(-9, -9, 4, 4); c.castle(-9, -9);
            c.plaza(-4, 8, 2, 8); c.site('ROMAN_BASILICA_AGE3', 5.5, 10.5, c.plan.decor); c.site('ROMAN_FORUM_AGE3', -6, 5, c.plan.decor); c.site('ROMAN_TEMPLE_AGE3', 5, -5, c.plan.decor);
            c.site('TOWN_CENTER', 0, 13); c.landmark('SCEN_COLOSSEUM', 13.5, 5.5, 80); c.landmark('ARCH_OF_CONSTANTINE', 13.5, 11.5, 315);
            c.site('ROMAN_CIRCUS_AGE3', -5, 18, c.plan.decor); c.landmark('EAST_WONDER_GOTHS', -6.5, -20.5, 126); c.site('MARKET', 9, -10); c.site('MARKET', -4, 23);
            c.site('UNIVERSITY', 6, 21); c.site('UNIVERSITY', 15, -13); c.camp(21, -21); c.site('BLACKSMITH', -22, 6); c.cloister(c.shrine, 18, 19); c.site('SIEGE_WORKSHOP', -21, 20);
            c.fill(-25, -2, -25, -2, 6, 4, 1, 0.02, 0); c.fill(2, 25, -25, -2, 6, 4, 1, 0.02, 0); c.fill(-25, -2, 2, 25, 4, 6, 1, 0.02, 0); c.fill(2, 25, 2, 25, 6, 4, 1, 0.02, 0);
            c.orchard(18);
        }],
        // 中世纪罗马：人口缩到河湾一带，圣天使堡与圣彼得在河西，城东城南尽是葡萄园和废墟
        [600, (c) => {
            c.river([[-10, -28], [-10, -22], [-14, -13], [-14, 6], [-9, 12], [-9, 18], [-14, 24], [-14, 28]], 2.8, [[-14, 0, 'ew', 'roman_stone', 0.95]]);
            c.gates({ half: 1.6 }); c.citadelRing(-20, -8, 2, 3); c.castle(-20, -8);
            if (!c.landmark('MEDI_WONDER_ITALIANS', -20.5, -18.5, 1506)) c.site(c.shrine, -20, -18);
            c.site('MARKET', -6, -5); c.site('TOWN_CENTER', -5, 5); c.landmark('EAST_WONDER_GOTHS', -5.5, -12.5); c.site('SCEN_COLOSSEUM', 12, 6, c.plan.decor); c.site('ARCH_OF_CONSTANTINE', 13, 12, c.plan.decor);
            for (const [x, y] of [[8, -8], [18, 16], [20, -16], [4, 19]] as const) c.cloister(c.shrine, x, y);
            c.site('UNIVERSITY', 5, -14); c.camp(14, -20); c.site('BLACKSMITH', -20, 8); c.site('MILL', -20, 20);
            c.fill(-12, -2, -25, 25, 4, 2, 1, 0.03, 0); c.fill(2, 11, -25, 14, 4, 4, 1, 0.05, 0.1); c.fill(-25, -16, -25, 25, 4, 4, 1, 0.05, 0.2);
            for (const [x0, x1, y0, y1] of [[12, 24, 15, 24], [15, 24, -13, -3], [16, 24, 3, 13], [3, 10, 21, 25]]) c.fields.push(c.rect(x0, x1, y0, y1));
            c.fill(12, 25, -25, 25, 4, 2, 3, 0.3, 0.6); c.orchard(80);
        }],
    ],
    // ── 维也纳 ──
    city_weiyeena: [
        // 圣斯特凡教堂居中，格拉本广场在旁，霍夫堡压在西南，大学在东，多瑙运河擦过北缘
        [1137, (c) => {
            c.canal('ew', -24, -28, 28, 3.4, [0], 'wood'); c.citadelRing(-13, 12, 5, 5); c.castle(-13, 12); c.site('TOWN_CENTER', -9, 15);
            c.gates({ half: 1.6 });
            if (!c.landmark('WEST_WONDER_BRITONS', 6.5, 5.5, 1433)) c.site(c.shrine, 6, 5);
            c.plaza(2.5, 11, 2, 9.5); c.site('MARKET', -5, -5); c.plaza(-10, -1.6, -8, -2); c.site('MARKET', 6, -7); c.site('UNIVERSITY', 17, 5);
            for (const [x, y] of [[-15, -5], [6, 17], [-5, -16], [17, -10]] as const) c.cloister(c.shrine, x, y);
            c.camp(18, 19); c.site('BLACKSMITH', -18, -17); c.site('SIEGE_WORKSHOP', 17, -18);
            c.grown(6, 1, 0.03, 0.2); c.orchard(24);
        }],
    ],
    // ── 新阿姆斯特丹 ──
    city_newamsterdam: [
        // 岛尖的殖民小城：南端阿姆斯特丹堡，大运河从东岸挖进来，百老汇直通北墙，山墙房带大菜园，风车立在西岸
        [1625, (c) => {
            c.canal('ns', 26, -28, 28, 3.4, [], 'wood'); c.canal('ns', -26, -28, 28, 3.4, [], 'wood');
            c.citadelRing(-6, 15, 4, 4); c.castle(-7, 14); c.site(c.shrine, -3, 17);
            c.river([[9, 28], [9, 3], [14, 3]], 2.2, [[9, 12, 'ew', 'wood', 1.2]]);
            c.gates({ half: 1.8 }); c.road(2, 25, 11.2, 12.8);
            c.site('MILL', -17, 14); c.site('MARKET', 4, 7); c.site('TOWN_CENTER', 14, 7); c.site('BLACKSMITH', 14, 16); c.site('UNIVERSITY', -7, 5); c.site('BARRACKS', -14.5, 20.5);
            c.camp(-18, -19); c.pasture(17, -19); c.pasture(17, -14); c.site('MILL', 20, -8);
            c.fill(2, 25, 2, 25, 8, 2, 1, 0.03, 0); c.fill(-24, -2, 2, 25, 8, 2, 1, 0.05, 0);
            for (const y of [-6, -14, -22]) for (const x of [-20, -8, 8]) c.block(x - 4.5, x + 4.5, y - 3.5, y + 3.5, 0.12, 0.6);
            c.fill(12, 24, -25, -2, 4, 4, 2, 0.25, 0.4); c.orchard(70);
        }],
    ],
    // ── 圣彼得堡 ──
    city_shengpidebao: [
        // 涅瓦河横贯，彼得保罗要塞在北岸岛上，海军部尖塔为心、三条大街放射，运河一道道弯过南岸
        [1703, (c) => {
            c.canal('ew', -8, -28, 28, 5.4, [0], 'wood');
            c.citadelRing(13, -18, 8, 3); c.castle(8, -18); c.site(c.shrine, 18, -18);
            c.site('TOWN_CENTER', 0, -3); c.gates({ n: -11, s: 0, w: 0, e: 0, half: 1.7 });
            c.avenue([[2, 1], [28, 17]], 2.4); c.avenue([[-2, 1], [-20, 28]], 2.4);
            c.river([[-28, 9], [-14, 9], [-8, 12], [8, 12], [14, 6], [22, 2.5], [28, 2.5]], 1.6, [[0, 12, 'ns', 'medieval_stone', 0.55]]);
            c.river([[-28, 19], [-12, 19], [-5, 21], [6, 21], [18, 17.5], [28, 9]], 1.6, [[0, 21, 'ns', 'medieval_stone', 0.55]]);
            c.site('UNIVERSITY', -12, -15); c.site('MARKET', 9, 4); c.site('MARKET', 7, 17); c.site(c.shrine, -6, 6); c.cloister(c.shrine, 20, 22); c.camp(-20, -20); c.site('SIEGE_WORKSHOP', -14, 4); c.site('BLACKSMITH', 20, -18);
            c.fill(-25, -2, -25, -11, 6, 4, 1, 0.03, 0.1); c.fill(17, 25, -25, -11, 4, 4, 1, 0.05, 0.1); c.fill(-25, -2, -5, -2, 6, 4, 1); c.fill(2, 25, -5, -2, 6, 4, 1); c.fill(-25, -2, 2, 25, 8, 2, 1, 0.03, 0); c.fill(2, 25, 2, 25, 8, 2, 1, 0.03, 0);
            c.infillGrid(2, 2, 0, 0, 0.12); c.orchard(34);
        }],
    ],
    // ── 君士坦丁堡 ──
    city_junshitandingbao: [
        // 圣索菲亚、大皇宫、赛车场挤在东端岬角，梅塞大道一路向西穿过几座圆广场，金角湾在北，近西墙是修院和菜园
        [330, (c) => {
            c.canal('ew', -25, -28, 28, 4, [], 'wood'); c.canal('ns', 26.4, -28, 28, 2.6, [], 'wood');
            c.gates({ w: 8, half: 1.9 }); c.road(-2, 2, 2, 28); c.road(-2, 2, -23, -2);
            c.citadelRing(18, 13, 3, 5); c.castle(18, 11); c.site('TOWN_CENTER', 18, 16);
            if (!c.landmark('MEDI_WONDER_BYZANTINES', 17.5, 0.5, 537)) c.site(c.shrine, 17.5, 0.5);
            c.plaza(9, 14.5, -3, 3); c.site('ROMAN_CIRCUS_AGE3', 9.5, 8.5, c.plan.decor);
            for (const x of [0, -9, -17]) { const [a, bb] = c.world(x, 0); c.roads.push(`<circle cx="${a}" cy="${bb}" r="3.6" fill="#fff"/>`); c.keep(x - 3.3, x + 3.3, -3.3, 3.3); }
            c.site('MARKET', 5, -6); c.site('MARKET', -5, 6); c.site('UNIVERSITY', 10, -8);
            if (c.year !== null && c.year >= 1453) c.landmark('ORIE_WONDER_TURKS', -5.5, -10.5, 1557); else c.site(c.shrine, -6, -10);
            c.waters.push(c.rect(-16, -12, 9, 13)); c.keep(-16.3, -11.7, 8.7, 13.3); c.site('TOWN_CENTER', -20, -19); c.camp(-20, 7); c.site('SIEGE_WORKSHOP', 6, 20); c.site('BLACKSMITH', 17, -10);
            for (const [x, y] of [[-19, 19], [-14, -9], [-7, 19]] as const) c.cloister(c.shrine, x, y);
            for (const [x0, x1, y0, y1] of [[-25, -21, 11, 24], [-25, -20, -14, -5]]) { c.fields.push(c.rect(x0, x1, y0, y1)); c.keep(x0, x1, y0, y1); }
            c.fill(2, 24.8, -22.5, -2, 6, 4, 1, 0.02, 0); c.fill(2, 24.8, 3, 25, 4, 4, 1, 0.02, 0); c.fill(-25, -2, -22.5, -2, 6, 4, 1, 0.05, 0.2); c.fill(-25, -2, 2, 25, 6, 4, 1, 0.05, 0.2);
            c.orchard(36);
        }],
    ],
    // ── 亚历山大 ──
    city_yalishanda: [
        // 卡诺珀斯大道东西贯城，七里堤把北面海港一分为二，法罗斯灯塔立在港口，王宫与图书馆在东北，塞拉皮斯神庙在西南
        [-331, (c) => {
            c.waters.push(c.rect(-28, -8, -28, -20), c.rect(-4, 28, -28, -20)); c.keep(-28, -8, -28, -20);
            c.landmark('ROMAN_LIGHTHOUSE_AGE3', 20, -22); c.keep(-4, 28, -28, -20); c.road(-8, -4, -28, -20);
            c.gates({ n: -20, half: 2.4 });
            c.citadelRing(14, -12, 5, 3); c.castle(12, -12); c.site('TOWN_CENTER', 17, -12);
            if (!c.landmark('ANCIENT_WONDER_ALEXANDRIA_LIBRARY', 5, -6, -283)) c.site('UNIVERSITY', 5, -6);
            c.site('MARKET', -6, 5); c.site('UNIVERSITY', 8, 6); c.site(c.shrine, -6, -6); c.site(c.shrine, 7, 14);
            if (c.year === null || c.year < 391) c.site('ROMAN_TEMPLE_AGE3', -16, 17, c.plan.decor); else c.cloister(c.shrine, -16, 17);
            c.canal('ew', 23, -28, 28, 2, [0], 'roman_stone');
            c.camp(-19, -8); c.site('BLACKSMITH', 20, 16); c.site('SIEGE_WORKSHOP', -14, -16); c.site('MARKET', 17, 6);
            c.fill(-25, -2.4, -19, -2.4, 6, 4, 1, 0.02, 0); c.fill(2.4, 25, -19, -2.4, 6, 4, 1, 0.02, 0); c.fill(-25, -2.4, 2.4, 25, 6, 4, 1, 0.02, 0); c.fill(2.4, 25, 2.4, 25, 6, 4, 1, 0.02, 0);
            c.orchard(24);
        }],
    ],
    // ── 伊斯法罕 ──
    city_yisifahan: [
        [640, medina],
        // 萨法维新都：伊玛目广场居中，南端国王寺、西侧阿里卡普宫门、北口大巴扎一路盖到老聚礼寺；四十柱园与四花园大道在西，扎因代河在南
        [1598, (c) => {
            c.canal('ew', 22.6, -28, 28, 3.4, [-20, 0], 'medieval_stone');
            c.plaza(-4, 4, -9, 9); c.landmark('ORIE_WONDER_PERSIANS', 6.5, 0.5); c.site('ORIE_MONASTERY_AGE3', 0.5, 11.5);
            c.gates({ w: -10, e: 9, n: -9, s: 13, half: 1.7 }); c.citadelRing(-11, -4, 4, 5); c.castle(-11, -5); c.green(-14, -8, -0.5, 1, 6);
            c.road(-21.5, -18.5, -25, 21); for (let y = -23; y <= 20; y += 2.6) for (const x of [-22.2, -17.8]) c.tree(x, y);
            for (const y of [-12, -17]) { c.site('MARKET', 4, y); c.site('MARKET', -4, y - 1, c.plan.decor); } c.cloister(c.shrine, 10, -20); c.site('UNIVERSITY', 8, 8); c.site('TOWN_CENTER', -6, 14);
            c.camp(19, -18); c.site('BLACKSMITH', 19, 8); c.landmark('MINARET_OF_JAM', 18, -5);
            c.green(-16, -11, 6, 17, 14);
            c.fill(2, 25, -25, 20, 4, 4, 1, 0.03, 0.2); c.fill(-16, -2, -25, 20, 4, 4, 1, 0.03, 0.2); c.fill(-25, -23, -25, 20, 2, 4, 1); c.orchard(40);
        }],
    ],
    // ── 德里 ──
    city_deli: [
        // 苏丹时代：西里堡在东北，库特卜塔与大寺在西南，豪兹蓄水池在西，街坊自然生长
        [1192, (c) => {
            c.citadelRing(13, -13, 6, 6); c.castle(12, -14); c.site('TOWN_CENTER', 17, -9); c.gates({});
            c.landmark('MINARET_OF_JAM', -15, 14, 1199); c.site(c.shrine, -9, 15); c.plaza(-19, -6, 9, 19);
            c.waters.push(c.rect(-22, -15, -9, -4)); c.keep(-22.3, -14.7, -9.3, -3.7);
            c.site('MARKET', -5, 5); c.site('MARKET', 6, 6); c.site('UNIVERSITY', -10, -6); c.cloister(c.shrine, 16, 16); c.camp(-19, -20); c.site('BLACKSMITH', 19, 6); c.site('SIEGE_WORKSHOP', -21, 22);
            c.grown(8, 1, 0.05, 0.3); c.orchard(50);
        }],
        // 沙贾汗纳巴德：红堡临亚穆纳河，月光集市大街从堡门直通西门，街心一条水渠，聚礼大寺在街南
        [1639, (c) => {
            c.canal('ns', 26.2, -28, 28, 3, [], 'wood'); c.citadelRing(17, 0, 3, 8); c.castle(17, -4); c.site('TOWN_CENTER', 17, 4); c.green(15, 19, -10, -7, 6);
            c.waters.push(c.rect(-24, 10, -0.35, 0.35)); c.gates({ e: 28, half: 2.6 }); for (let x = -23; x <= 9; x += 2.6) for (const e of [-1, 1]) c.prop('CYPRESS', x, e * 1.4, 0.7);
            c.plaza(0, 10, 6, 14); c.landmark('INDI_WONDER_HINDUSTANIS', 5.5, 10.5); c.site(c.shrine, -21, 4.5);
            c.green(-13, -3, -13, -4, 24); c.site('UNIVERSITY', -8, 5); c.site('MARKET', 5, -5); c.site('MARKET', -15, 5); c.camp(-19, -19); c.site('BLACKSMITH', 8, 21); c.cloister(c.shrine, -14, 18); c.site('SIEGE_WORKSHOP', 18, 19);
            c.fill(-25, -2.6, -25, -2.6, 4, 4, 1, 0.03, 0.2); c.fill(2.6, 24, -25, -2.6, 4, 4, 1, 0.03, 0.2); c.fill(-25, -2.6, 2.6, 25, 4, 4, 1, 0.03, 0.2); c.fill(2.6, 24, 2.6, 25, 4, 4, 1, 0.03, 0.2); c.orchard(30);
        }],
    ],
    // ── 阿格拉 ──
    city_agela: [
        // 亚穆纳河弯过城北，沿岸尽是花园；阿格拉堡临河，聚礼寺与大巴扎贴着堡西，园陵在河湾东头
        [1526, (c) => {
            c.river([[-28, -14], [6, -14], [14, -18], [28, -18]], 3.6, [[0, -14, 'ns', 'wood', 1.95]]);
            c.citadelRing(-3, -5, 6, 3); c.castle(-5, -5); c.site('TOWN_CENTER', 1, -5); c.gates({ n: -16, s: 3, w: -13, e: 7 });
            c.site(c.shrine, -15, -5); c.site('MARKET', -7, 6); c.site('MARKET', 8, 6);
            const tomb = c.landmark('INDI_WONDER_HINDUSTANIS', 18.5, -11.5, 1632); c.green(13, 24, -14, tomb ? -5 : -8, 18); if (tomb) c.waters.push(c.rect(18.1, 18.9, -8.6, -5.2));
            for (const x of [-19, -9, 7]) { c.green(x - 4, x + 4, -24, -17.5, 14); c.waters.push(c.rect(x - 0.3, x + 0.3, -24, -17.6), c.rect(x - 4, x + 4, -21, -20.4)); }
            c.site('UNIVERSITY', -14, 9); c.camp(-19, 19); c.site('BLACKSMITH', 18, 9); c.cloister(c.shrine, 14, 18); c.site('SIEGE_WORKSHOP', 5, 21); c.site('MILL', 22, 3);
            c.fill(-25, -2, -11, 25, 4, 4, 1, 0.03, 0.2); c.fill(2, 25, -4, 25, 4, 4, 1, 0.03, 0.2); c.orchard(50);
        }],
    ],
    // ── 孟买 ──
    city_mumbai: [
        // 孟买要塞城：城堡和码头在东岸，中央一片大绿地，南面是洋行与教堂，北面是密集的本地市集
        [1668, (c) => {
            c.canal('ns', 25.6, -28, 28, 3.8, [], 'wood'); c.citadelRing(16, 3, 3, 4); c.castle(16, 3); c.gates({ e: 28, half: 1.7 });
            const [a, bb] = c.world(0, 0); c.turf.push(`<circle cx="${a}" cy="${bb}" r="6.5" fill="#fff"/>`); c.keep(-6, 6, -6, 6); c.ringRoad(0, 0, 7.4, 1.6);
            for (let k = 0; k < 12; k++) c.prop('PALM', Math.cos(k * 0.52 + 0.26) * 5.6, Math.sin(k * 0.52 + 0.26) * 5.6, 0.9);
            if (c.year !== null && c.year >= 1718) c.site('WEST_MONASTERY_AGE3', -10, 2); else c.site(c.shrine, -10, 2);
            c.site('TOWN_CENTER', 10, 6); c.site('MARKET', -5, -12); c.site('MARKET', 7, -13); c.site('SCEN_REKHADEUL_TEMPLE', -14, -15, c.plan.decor); c.cloister(c.shrine, 15, -16); c.site('UNIVERSITY', -8, 11);
            c.camp(-18, 17); c.site('SIEGE_WORKSHOP', 19, 17); c.site('BLACKSMITH', 11, 15); c.site('MILL', -21, -20);
            c.fill(-25, -1.7, -25, -2, 4, 2, 1, 0.03, 0); c.fill(1.7, 23.5, -25, -2, 4, 2, 1, 0.03, 0); c.fill(-25, -1.7, 2, 25, 6, 4, 1, 0.05, 0.2); c.fill(1.7, 23.5, 2, 25, 6, 4, 1, 0.05, 0.2);
            c.orchard(50);
        }],
    ],
    // ── 亨比 ──
    city_hengbi: [
        // 毗奢耶那伽罗：北面通加巴德拉河边是圣区，维鲁帕克沙大庙前一条长长的车街市集；中间水渠灌田；南面层层围墙是王城
        [1336, (c) => {
            c.canal('ew', -24, -28, 28, 3.4, [], 'wood');
            c.landmark('INDI_WONDER_INDIANS', -16.5, -16.5); c.road(-13, 12, -18, -15); for (let x = -12; x <= 11; x += 2) { c.home(x, -20); c.home(x, -13); }
            c.site('SCEN_REKHADEUL_TEMPLE', 18, -17, c.plan.decor); c.cloister(c.shrine, 18, -10);
            c.gates({ n: 0, s: 18, w: 0, e: 0, half: 1.6 });
            for (const [x0, x1] of [[-25, -2], [2, 14]]) { c.fields.push(c.rect(x0, x1, -10.5, -6)); c.keep(x0, x1, -10.7, -5.8); } c.canal('ew', -5, -28, 28, 1.2, [0], 'asian_stone');
            c.citadelRing(-2, 10, 9, 6); c.castle(-6, 9); c.site('TOWN_CENTER', 1, 7); c.site('UNIVERSITY', 5, 12); c.site(c.shrine, -1, 13); c.waters.push(c.rect(-9, -6.5, 12.5, 15)); c.keep(-9.2, -6.3, 12.3, 15.2);
            c.site('STABLE', 16, 6); c.site('BARRACKS', 20, 11); c.site('ARCHERY_RANGE', 20, 6); c.site('MARKET', -19, 5); c.site('MARKET', 7, 21); c.site('BLACKSMITH', -19, 18); c.site('MILL', 22, 21); c.cloister(c.shrine, -8, 22);
            c.fill(-25, -14, -4, 25, 4, 2, 1, 0.05, 0.1); c.fill(12, 25, -4, 25, 4, 2, 1, 0.05, 0.1); c.fill(-13, 12, 19.5, 25, 4, 2, 1, 0.05, 0.1); c.fill(-13, 12, -4, 0, 4, 2, 1); c.fill(-13, 25, -22, -11, 4, 2, 1, 0.05, 0.1);
            c.orchard(60);
        }],
    ],
    // ── 加尔各答 ──
    city_kolkata: [
        // 胡格利河在西，威廉堡四周留出大练兵场，塘广场四面是公署，北城市集稠密，南端迦梨庙
        [1690, (c) => {
            c.canal('ns', -25.4, -28, 28, 4.2, [], 'wood'); c.citadelRing(-14, 8, 4, 4); c.castle(-14, 8); c.green(-23, -5, -1, 18, 20);
            c.gates({ w: 0, half: 1.7 });
            c.waters.push(c.rect(-10, -6, -10, -6)); c.keep(-10.3, -5.7, -10.3, -5.7); c.plaza(-12, -4, -12, -4); c.site('TOWN_CENTER', -14, -8); c.site('UNIVERSITY', -8, -14);
            c.site('MARKET', 6, -7); c.site('MARKET', 5, -18); c.landmark('INDI_WONDER_BENGALIS', 9.5, 21.5); c.site(c.shrine, 7, 6); c.cloister(c.shrine, 17, -17);
            c.camp(-17, -19); c.site('BLACKSMITH', 17, 6); c.site('SIEGE_WORKSHOP', -17, 22); c.site('MILL', 21, 21); c.waters.push(c.rect(16, 21, 10, 14)); c.keep(15.7, 21.3, 9.7, 14.3);
            c.fill(1.7, 25, -25, -2, 4, 2, 1, 0.02, 0); c.fill(-23, -1.7, -25, -4, 4, 2, 1, 0.03, 0); c.fill(1.7, 25, 2, 25, 6, 4, 1, 0.05, 0.3); c.fill(-23, -1.7, 19, 25, 6, 4, 1, 0.06, 0.3);
            c.orchard(60);
        }],
    ],
    // ── 艾哈迈达巴德 ──
    city_ahmedabad: [
        // 巴德拉堡临萨巴尔马蒂河，堡前国王广场收在三拱门，大街一路向东，聚礼寺与马内克集市在街旁，满城“坡尔”合院
        [1411, (c) => {
            c.canal('ns', -25.6, -28, 28, 3.8, [], 'wood'); c.citadelRing(-16, 0, 3, 5); c.castle(-16, -2); c.site('TOWN_CENTER', -16, 4);
            c.plaza(-9.5, -2, -5, 5); for (const e of [-1, 1]) for (const x of [-2.5, -1]) c.put(c.plan.aux, 'TOWER', x, e * 2.8); c.road(-1, 28, -1.8, 1.8); c.road(-1.6, 1.6, 5, 28); c.road(-1.6, 1.6, -28, -5);
            c.site(c.shrine, 4, 5); c.plaza(2, 7.5, 2, 8.5); c.site('MARKET', 10, 5); c.site('MARKET', 8, -5); c.site('UNIVERSITY', 4, 12); c.landmark('INDI_WONDER_GURJARAS', 16.5, -15.5);
            c.cloister(c.shrine, -9, 15); c.cloister(c.shrine, 17, 15); c.camp(-17, -18); c.site('BLACKSMITH', 20, 5); c.site('SIEGE_WORKSHOP', -18, 20); c.site('MILL', 21, 21);
            c.grown(6, 1, 0.02, 0.2); c.orchard(30);
        }],
    ],
};

/** 这座城在这一年有没有专门布局 */
export const hasSiegeBigPlan = (cityId: string, year?: number | null): boolean =>
    !!LAYOUTS[cityId]?.some(([from]) => year == null || year >= from);

export function siegeBigPlan(o: { cityId: string; style: string; rnd: () => number; year?: number | null; castle: string | null }): SiegeCityPlan | null {
    const year = o.year ?? null;
    const layout = LAYOUTS[o.cityId]?.filter(([from]) => year === null || year >= from).pop()?.[1];
    if (!layout) return null;
    const castleKey = o.castle ?? 'CASTLE';
    const look = siegeCultureLook(o.style, year);
    const kit = createPlanKit({ seg: SIEGE_CITY_SEG.big_city, rnd: o.rnd, northUp: true, noFlip: true, trees: look.trees });
    const { plan, rect, turf, HALF } = kit;
    if (look.ground) plan.ground = look.ground;
    let bridge: BridgeFamily | undefined;
    const c: Ctx = {
        ...kit, style: o.style, year, shrine: look.shrine,
        castle: (x, y) => { kit.site(castleKey, x, y); },
        landmark: (asset, x, y, from) => {
            if (year !== null && (from !== undefined ? year < from : !isWonderFounded(asset, year))) return false;
            return kit.site(asset, x, y, plan.decor);
        },
        fill: (x0, x1, y0, y1, wu = 6, wv = 4, lane = 1, missing = 0.03, garden = 0.1) => kit.gridZone(Math.ceil(x0), Math.floor(x1), Math.ceil(y0), Math.floor(y1), wu, wv, lane, missing, garden),   // 收到整格，免得房子和巷子错半格互相挤掉
        gates: ({ n = 0, s = 0, w = 0, e = 0, half = 2 }) => {
            kit.road(-half, half, -HALF, n); kit.road(-half, half, s, HALF); kit.road(-HALF, w, -half, half); kit.road(e, HALF, -half, half);
        },
        camp: (x, y) => { kit.site('BARRACKS', x, y); kit.site('STABLE', x + 4, y); kit.site('ARCHERY_RANGE', x, y + 4, plan.aux); },
        green: (x0, x1, y0, y1, trees = 0) => {
            turf.push(rect(x0, x1, y0, y1));
            for (let k = 0; k < trees; k++) kit.tree(x0 + 0.7 + o.rnd() * (x1 - x0 - 1.4), y0 + 0.7 + o.rnd() * (y1 - y0 - 1.4));
            kit.keep(x0, x1, y0, y1);
        },
        plaza: (x0, x1, y0, y1) => { kit.road(x0, x1, y0, y1); },
        canal: (dir, at, from, to, width, bridges, family) => {
            const ns = dir === 'ns';
            bridge ??= family;
            kit.river(ns ? [[at, from], [at, to]] : [[from, at], [to, at]], width,
                bridges.map((b) => [ns ? at : b, ns ? b : at, ns ? 'ew' : 'ns', family, bridgeScale(family, width)] as const));
        },
        moat: (x, y, r, width, family, sides = 'nesw') => {
            const k = bridgeScale(family, width);
            kit.river([[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r], [x - r, y - r]], width,
                ([['n', x, y - r, 'ns'], ['s', x, y + r, 'ns'], ['w', x - r, y, 'ew'], ['e', x + r, y, 'ew']] as const)
                    .filter(([side]) => sides.includes(side)).map(([, bx, by, dir]) => [bx, by, dir, family, k] as const));
        },
    };
    layout(c);
    kit.finish({ castleKey, bridge: bridge ?? cultureBridgeFamily(o.style), paved: look.paved });
    // 大城的市场、学宫、官署用帝国时代的样子
    for (const p of [...plan.main, ...plan.aux, ...plan.decor]) if (['MARKET', 'UNIVERSITY', 'TOWN_CENTER'].includes(p.b)) p.age = 'AGE4';
    return plan;
}
