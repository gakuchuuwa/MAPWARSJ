/**
 * 史实按逐场布阵表和 PLANS，乱斗取参战军团和交战点。共用配船、布阵、造岸和号令。
 * 坐标规矩同 stages.ts：米，战场中心为原点，攻方在右。
 */
import { deploy, inYear, muster, showCount } from '../ships/array.mjs';
import { BATTLES, RIVER } from '../ships/battles.mjs';
import { FLEETS, type Fleet } from '../ships/fleets.mjs';
import { specOf } from '../ships/live.mjs';
import { rise, rough } from '../ships/shore.mjs';
import { NAVAL_BATTLE_PARAMS, type NavalBattleParam } from '../../data/NavalBattleParams.generated';
import { NAVAL_WORLD_H, NAVAL_WORLD_W, type NavalSide, type NavalSimInit } from '../NavalBattleSim';
import type { SeaLook } from './FleetGL';
import type { FleetBerth, FleetOrder, FleetSideStage, FleetStage } from './stages';

const PI = Math.PI;
/** 场次编号：没有编年史编号的按年份，同 battles.mjs */
export const battleKey = (p: Pick<NavalBattleParam, 'eventId' | 'year'>): string => p.eventId !== '无' ? p.eventId : p.year < 0 ? `无_${-p.year}` : `无${p.year}`;
const PARAMS = new Map(NAVAL_BATTLE_PARAMS.map((p) => [battleKey(p), p]));

type Ground = (x: number, y: number) => number;
/** 岸：每种给出「往陆地里走了多少米」，水里为负 */
const SHORES: Record<string, Ground> = {
    /** 岸在上方 */
    north: (x, y) => -y - 236 + rough(x, y),
    /** 岸在下方 */
    south: (x, y) => y - 236 + rough(x + 300, y),
    /** 上下两岸 */
    strait: (x, y) => Math.max(-y - 226 + rough(x, y), y - 232 + rough(x + 400, y)),
    /** 大江两岸（宽阔江道） */
    river: (x, y) => Math.max(-y - 208 + rough(x, y) * .75, y - 212 + rough(x + 360, y) * .75),
    /** 三峡窄峡（峭壁夹江） */
    gorge: (x, y) => Math.max(-y - 156 + rough(x, y) * .65, y - 160 + rough(x + 280, y) * .65),
    /** 守方背后一条长滩 */
    beach: (x, y) => -x - 262 + rough(x, y) * .55,
    /** 守方背后是湾底，上下两边是湾岸 */
    bay: (x, y) => Math.max(-x - 372 + rough(x, y), Math.abs(y) - 236 - Math.max(0, x) * .1 + rough(x + 200, y)),
    /** 四面是岸，左边留一个口子 */
    harbor: (x, y) => { const d = ((Math.abs(x / 338) ** 2.6 + Math.abs(y / 222) ** 2.6) ** (1 / 2.6) - 1) * 222 + rough(x, y); return x < -120 ? Math.min(d, Math.abs(y - 20 + Math.sin(x * .02) * 12) - 54 + rough(x, y + 90) * .4) : d; },
    /** 守方背后的岸，中间开着河口 */
    mouth: (x, y) => Math.min(-x - 268 + rough(x, y) * .8, Math.abs(y + 40 + Math.sin(x * .012) * 34) - 46 + (x + 268) * .05),
};
/** 离岸小岛：中心与半径 */
const isle = (cx: number, cy: number, rx: number, ry: number): Ground => (x, y) => (1 - Math.hypot((x - cx) / rx, (y - cy) / ry)) * Math.min(rx, ry) + rough(x + 77, y) * .5;

/** 港口两边伸出来的岬角，cx 是口子在哪 */
const heads = (cx: number): Ground[] => [SHORES.bay, isle(cx, -232, 70, 150), isle(cx, 260, 62, 140)];

const MED: SeaLook = { deep: [20, 62, 84], light: [60, 118, 132], chop: .9, fine: 1, wave: 1.25 };
/** 江口、浅海：泥沙翻起来的黄绿水 */
const SILT: SeaLook = { deep: [66, 82, 74], light: [126, 130, 104], chop: .75, fine: 1, wave: 1.1 };
/** 长江大江水：带泥沙的浑青绿，顺江面微浪 */
const RIVER_SEA: SeaLook = { deep: [56, 76, 68], light: [118, 126, 98], chop: .65, fine: .9, wave: 0 };
/** 鄱阳湖大湖水：青绿较清，波光细碎 */
const LAKE_SEA: SeaLook = { deep: [36, 72, 74], light: [86, 120, 112], chop: .55, fine: .85, wave: .9 };
const NORTH: SeaLook = { deep: [44, 66, 70], light: [96, 116, 112], chop: 1.1, fine: .1 + .9, wave: .4 };

type SidePlan = { orders: readonly FleetOrder[]; loose?: number; breakAt?: number } & Partial<Pick<FleetSideStage, 'archers' | 'board' | 'waves' | 'fire' | 'dry' | 'screen' | 'cut' | 'exit' | 'guns' | 'muskets' | 'scout' | 'hook'>>;
interface Plan extends Pick<FleetStage, 'north' | 'storm' | 'dawn' | 'dusk' | 'wind' | 'calm' | 'part' | 'tide' | 'forts' | 'barriers' | 'seat' | 'seatOf' | 'troops' | 'campFire' | 'skiffs' | 'wide'> {
    shore: Ground[]; sea?: SeaLook;
    /** 岸上营地，史书写到才放：中心 x、y，宽、深 */
    camps?: FleetStage['camps'];
    /** 岸有多高（米）、多远升到顶；河口、滩头低平 */
    top?: number; run?: number;
    /** 阵线最多占多高（米，上下各一半） */
    half?: number;
    /** 两边阵头离中线多远（米） */
    a?: number; d?: number;
    /** 最多上几条船（多的一方） */
    cap?: number;
    /** 船数照史书一条不减，两边怎么摆全由 tune 定 */
    exact?: boolean;
    /** 每条船都把船尾靠在岸边 */
    beached?: boolean;
    /** 摆好以后再挪：分路、绕行、从别的方向来 */
    tune?: (a: FleetBerth[], d: FleetBerth[]) => void;
    att: SidePlan; def: SidePlan;
}
const lane = (v: number, free: number): FleetOrder[] => [{ t: 0, do: 'lane', v }, { t: free, do: 'free' }];
const wait = (hold: number): FleetOrder[] => [{ t: 0, do: 'hold' }, { t: hold, do: 'free' }];

export const PLANS: Record<string, Plan> = {
    /** 拉德 前 494：波斯新月阵两面兜上来，伊奥尼亚人背靠拉德岛一线排开；萨摩斯人先走，横列垮掉（希罗多德卷六 8–15） */
    evt_0066: { shore: [isle(-330, 60, 130, 90), SHORES.south], att: { orders: lane(3, 34), breakAt: .24 }, def: { orders: [{ t: 0, do: 'hold' }, { t: 10, do: 'lane', v: 2.2 }, { t: 34, do: 'free' }], loose: .62, breakAt: .28 } },
    /** 欧律墨冬 前 466：波斯船泊在河口等援兵，希腊船压上去靠帮，对方往岸上抢滩（修昔底德卷一 100；普鲁塔克《客蒙传》12–13） */
    evt_0094: { shore: [SHORES.mouth], camps: [[-352, 96, 70, 64]], top: 26, run: 170, a: 96, d: 120, att: { orders: lane(3.1, 38), board: 2.2, breakAt: .24 }, def: { orders: wait(44), loose: .7, breakAt: .32 } },
    /** 塞浦路斯萨拉米斯 前 450：近岸横列对撞（修昔底德卷一 112） */
    evt_0109: { shore: [SHORES.south], att: { orders: lane(3, 34), breakAt: .15 }, def: { orders: lane(2.2, 38), loose: .85, breakAt: .42 } },
    /** 特拉吉亚 前 440：伯里克利四十四条截住从米利都回航的七十条，其中二十条是运兵船（修昔底德卷一 116） */
    evt_0117: { shore: [SHORES.north, isle(120, 300, 160, 66)], att: { orders: lane(3.2, 30), breakAt: .15, board: 1.7 }, def: { orders: [{ t: 0, do: 'lane', v: 2.6 }, { t: 40, do: 'free' }], loose: .85, breakAt: .44 } },
    /** 叙拉古大港 前 413：雅典船挤成一团要冲出左边的港口，叙拉古人沿岸围一圈往里打，把它们逼回岸边（修昔底德卷七 36、59、70–71） */
    evt_0142: { shore: [SHORES.harbor], camps: [[150, -262, 130, 44]], top: 34, half: 165, cap: 26, att: { orders: lane(2.2, 34), loose: .95, breakAt: .32 }, def: { orders: [{ t: 0, do: 'hold' }, { t: 16, do: 'lane', v: 1.8 }, { t: 34, do: 'free' }], loose: .2, breakAt: .2, archers: 5 } },
    /** 库梓库斯 前 410：阿尔西比亚德诱出斯巴达船队，另两队断它回港的路（色诺芬《希腊史》卷一 1） */
    evt_0145: { shore: [SHORES.bay], att: { orders: lane(3.2, 32), breakAt: .22 }, def: { orders: [{ t: 0, do: 'lane', v: 2.8 }, { t: 40, do: 'free' }], loose: .65, breakAt: .26 } },
    /** 羊河口 前 405：雅典人上岸找饭吃，船拖在滩边没人划；吕山德全军扑过来（色诺芬《希腊史》卷二 1） */
    evt_0152: { shore: [SHORES.beach], camps: [[-352, -40, 64, 110], [-360, 110, 56, 60]], top: 22, run: 190, a: 40, beached: true, att: { orders: lane(3.4, 30), breakAt: .15 }, def: { orders: wait(74), loose: .95, breakAt: .32, archers: 1 } },
    /** 克尼多斯 前 394：科农的希腊船在前，法那巴佐斯的腓尼基船在后压阵（色诺芬《希腊史》卷四 3） */
    evt_0165: { shore: [SHORES.north], att: { orders: lane(2.8, 36), breakAt: .22 }, def: { orders: lane(2.8, 34), loose: .6, breakAt: .26 } },
    /** 阿克兴 前 31：安东尼高大战船密排在湾口，阿格里帕把两翼往外拉，几条小船围一条大船（普鲁塔克《安东尼传》65–66） */
    evt_0565: { shore: [SHORES.bay], att: { orders: lane(2.4, 40), board: 2.6, breakAt: .22, archers: 5 }, def: { orders: [{ t: 0, do: 'hold' }, { t: 18, do: 'lane', v: 2 }, { t: 44, do: 'free' }], loose: .5, breakAt: .28, archers: 5, board: 1.4 } },
    /** 莱茵河口 前 12：德鲁苏斯的桨船沿河口推进，布鲁克泰里人驾独木舟围上来（斯特拉波卷七 1.3） */
    evt_0583: { shore: [SHORES.mouth], sea: NORTH, top: 12, run: 230, att: { orders: lane(2.8, 40), breakAt: .22, archers: 5 }, def: { orders: [{ t: 0, do: 'hold' }, { t: 14, do: 'lane', v: 2.6 }, { t: 30, do: 'free' }], loose: .8, breakAt: .4, board: 3 } },
    /**
     * 白江口 663：唐船一百七十艘在江口坚阵不动，倭船“不观气象”争着往里冲；唐船“左右夹船绕战”，倭船“舻舳不得回旋”（《日本书纪》卷二十七）；
     * “四战捷，焚其舟四百艘，烟焰涨天，海水皆赤”（《旧唐书》卷八十四）
     */
    evt_1294: {
        shore: [(x, y) => SHORES.mouth(-x, -y)], sea: SILT, top: 16, run: 220, a: 66, d: 110,
        tune: (a) => { for (const b of a) if (b.g === '左翼' || b.g === '右翼') { const s = Math.sign(b.y) || 1; b.wave = 1; b.goal = [-60 + (b.x - 66) * .9, s * 176]; } },
        att: { orders: [{ t: 0, do: 'hold' }, { t: 50, do: 'free' }], waves: [[{ t: 0, do: 'hold' }, { t: 8, do: 'flank', v: 3 }, { t: 40, do: 'free' }]], loose: .05, breakAt: .2, archers: 6, dry: .3, fire: { from: 34, share: .55 } },
        def: { orders: lane(3.3, 30), loose: .95, breakAt: .3, archers: 3 },
    },
    /**
     * 崖山 1279：宋船千余艘下碇海中，中舻外舳贯以大索，四周起楼棚如城堞，帝舟在当中；早先元军火船来烧，“舰皆涂泥，缚长木以拒火舟，火不能爇”。
     * 李恒乘早潮攻其北，不克，顺潮而退；午潮上，张弘范攻其南，船尾战楼蒙布、将士负盾而伏，靠近了鸣金撤障，弓弩火石交作，顷刻破七舟。
     * 俄有一舟樯旗仆，诸舟之旗皆仆；张世杰断维，以十余舟夺港而去（《宋史》卷四十七、《元史》卷一百五十六）。画面左边是北
     */
    evt_1941: {
        shore: [SHORES.strait], sea: SILT, d: -48, a: 96,
        tune: (a, d) => {
            // 中舻外舳：前后三排首尾相衔，帝舟船身长，挨着它的往外让一让
            const ox = d.reduce((s, b) => s + b.x, 0) / d.length, rows = [...new Set(d.slice(1).map((b) => Math.round(b.x)))].sort((p, q) => p - q);
            d.forEach((b, i) => { if (!i) { b.x = ox; return; } const r = rows.reduce((p, v, k) => Math.abs(v - b.x) < Math.abs(rows[p] - b.x) ? k : p, 0) - 1; b.x = ox + r * (Math.abs(b.y - d[0].y) < 10 ? 42 : 36.5); });
            const n = Math.round(a.length * .32), pick = [...a.keys()].slice(1).filter((i) => i % 3 === 1).slice(0, n); pick.forEach((i, k) => { const b = a[i]; b.wave = 1; b.rot = 0; b.x = -152 - (k % 2) * 40; b.y = (k - (pick.length - 1) / 2) * 30; });
        },
        att: { orders: [{ t: 0, do: 'hold' }, { t: 56, do: 'lane', v: 2.8 }, { t: 74, do: 'free' }], waves: [[{ t: 0, do: 'lane', v: 3.2 }, { t: 6, do: 'free' }, { t: 54, do: 'back', v: 2.6 }, { t: 68, do: 'hold' }, { t: 86, do: 'free' }]], screen: 78, archers: 8, board: 8, breakAt: .2, fire: { from: 78, share: .3 } },
        def: { orders: [{ t: 0, do: 'hold' }], breakAt: .6, archers: 5, dry: .06, cut: 4, exit: 0 },
    },
    /**
     * 唐岛 1161：金船出海口泊唐岛，与李宝只隔一座山；北风正紧，李宝祷于石臼神，风转南，趁风绕过山头逼到跟前，鼓声震海。
     * 金人掣碇举帆，“帆皆油缬，弥亘数里，风浪卷聚一隅，窘束无复行次”；火箭环射，烧着几百艘，没着火的还想抵抗，壮士跳上去短兵相接（《宋史》卷三百七十）。
     * 宋船从南来：画面右边是南
     */
    evt_1814: {
        shore: [SHORES.bay, isle(66, -96, 84, 56)], sea: { ...NORTH, wave: PI }, top: 40, north: PI, d: 66,
        tune: (a, d) => {
            a.forEach((b, i) => { b.x = 128 + (i >> 1) * 50 + (i % 2) * 22; b.y = i % 2 ? 40 : 2; b.rot = PI - .12; b.goal = [-122 + Math.abs(i - 3.5) * 7, (i % 2 ? 1 : -1) * (14 + (i >> 1) * 34) - 34]; });
            d.forEach((b, i) => { const k = i * 2.39996, r = Math.sqrt((i + .5) / d.length); b.goal = [-246 + Math.cos(k) * r * 74, -44 + Math.sin(k) * r * 100]; });
        },
        att: { orders: [{ t: 0, do: 'lane', v: 3.6 }, { t: 24, do: 'post', v: 4.4 }, { t: 100, do: 'free' }], loose: .15, board: 6, breakAt: .14, archers: 11, dry: .35, fire: { from: 20, share: .9 } },
        def: { orders: [{ t: 0, do: 'hold' }, { t: 20, do: 'flank', v: 2.6 }, { t: 74, do: 'free' }], loose: .95, breakAt: .24, archers: 2, dry: 2.2 },
    },
    /**
     * 弘安之役 1281：元船缚在一起结成水寨，泊在鹰岛南边；日本武士夜里驾小船摸上来跳帮放火。
     * “八月一日，风破舟。五日，文虎等诸将各自择坚好船乘之，弃士卒十余万于山下”（《元史》卷二百八）；沉船今天都在鹰岛南岸的海底，风按往那边刮
     */
    evt_1943: {
        shore: [SHORES.south, isle(96, -236, 250, 112), isle(-250, 262, 150, 130)], sea: { ...NORTH, wave: -PI / 2 + .3 }, top: 44, storm: { from: 86, full: 112, to: 156, wind: -PI / 2 + .3 }, dawn: 92,
        tune: (a, d) => {
            const fort = a.filter((b) => b.role !== 'front'), boats = a.filter((b) => b.role === 'front');
            const cols = Math.max(3, Math.ceil(fort.length / 8));
            const slot = [...Array(cols * 8).keys()].filter((q) => q !== 11).sort((p, q) => (p % 8) - (q % 8) || p - q);
            fort.forEach((b, i) => { const q = i ? slot[i - 1] : 11; b.x = 4 + (q / 8 | 0) * 37; b.y = -44 + (q % 8 - 3) * 14.5; b.rot = PI; b.tie = true; b.moor = false; });
            boats.forEach((b, i) => { b.x = 128 + (i % 3) * 34; b.y = -70 + (i / 3 | 0) * 74 + (i % 3) * 12; });
            d.forEach((b, i) => { b.x = -104 - (i % 3) * 26; b.y = -70 + i / (d.length - 1) * 150; b.goal = [-96 - (i % 5) * 25, 104 + (i / 5 | 0) * 24 + (i % 5) * 4]; });
        },
        att: { orders: [{ t: 0, do: 'hold' }], breakAt: .28, archers: 5, dry: .3, cut: 4, exit: 0 },
        def: { orders: [{ t: 0, do: 'lane', v: 3.4 }, { t: 16, do: 'free' }, { t: 68, do: 'post', v: 4.4 }, { t: 146, do: 'free' }], loose: .3, board: 5, breakAt: .12, archers: 3, fire: { from: 20, share: .3 } },
    },
    /**
     * 伎伐浦 676：沙飡施得领船兵与薛仁贵战于所夫里州伎伐浦，“败绩。又进，大小二十二战，克之，斩首四千余级”（《三国史记》卷七）。
     * 船数、水势史书没写：头一拨先吃亏退下来，然后分拨轮番上
     */
    evt_1307: {
        shore: [SHORES.mouth], sea: SILT, top: 16, run: 220, a: 74, d: 60,
        tune: (_a, d) => d.forEach((b, i) => { const g = i % 3; b.wave = g; b.x = [-196, -66, -132][g] - (i % 2) * 12; b.y = -100 + (i / 3 | 0) * 40 + g * 12; b.rot = 0; }),
        att: { orders: [{ t: 0, do: 'lane', v: 2.4 }, { t: 36, do: 'free' }], loose: .62, breakAt: .42, archers: 5 },
        def: {
            orders: [{ t: 0, do: 'hold' }, { t: 74, do: 'free' }],
            waves: [[{ t: 0, do: 'lane', v: 3.2 }, { t: 14, do: 'free' }, { t: 40, do: 'back', v: 3 }, { t: 58, do: 'hold' }, { t: 88, do: 'free' }], [{ t: 0, do: 'hold' }, { t: 46, do: 'free' }, { t: 80, do: 'back', v: 2.4 }, { t: 96, do: 'free' }]],
            loose: .12, breakAt: .18, archers: 5, board: 1.6,
        },
    },
    /**
     * 普雷韦扎 1538：神圣同盟的桨船和大帆船脱了节，风一停帆船就动不了；巴巴罗萨出湾南下，桨船围着落单的帆船打，
     * 孔达尔米耶罗的威尼斯大盖伦孤零零顶在前头。多里亚两次作势、始终没全军压上，天黑撤走。各方记载出入很大，阵形有新月、Y 形两说。画面左边是北
     */
    evt_2213: {
        shore: [SHORES.north], sea: { ...MED, chop: .4 }, north: PI, dusk: 128, d: 84,
        tune: (a) => {
            const sail = a.filter((b) => b.role === 'front' || b.role === 'back'), row = a.filter((b) => b.role === 'main' || b.role === 'flag');
            sail.forEach((b, i) => { b.ship = i % 3 === 1 ? 'carrack' : 'galleon'; b.rot = PI + Math.sin(i * 2.9) * .9; b.x = i ? 52 + (i % 3) * 56 : -26; b.y = i ? -140 + ((i - 1) / Math.max(1, sail.length - 2)) * 320 : 24; b.bulk = i ? 1 : 2.6; });
            row.forEach((b, i) => { b.ship = b.role === 'flag' ? 'lantern' : 'wargalley'; b.wave = 1; b.x = 262 + (i / 13 | 0) * 58; b.y = -138 + (i % 13) * 27; b.rot = PI; });
        },
        att: { orders: [{ t: 0, do: 'hold' }], waves: [[{ t: 0, do: 'hold' }, { t: 46, do: 'lane', v: 1.6 }, { t: 72, do: 'back', v: 1.6 }, { t: 96, do: 'lane', v: 1.4 }, { t: 112, do: 'back', v: 2 }]], loose: .8, breakAt: .6, archers: 3, guns: { from: 14, reload: 22 }, scout: 'wargalley' },
        def: { orders: lane(3.2, 36), loose: .15, breakAt: .2, archers: 4, board: 2, guns: { from: 18, reload: 19 } },
    },
    /**
     * 双屿港 1548：朱纨遣卢镗堵住港口，番船夜里往外冲，出来的被福船火器打坏、撞沉，接着进港焚船烧屋，后来用木石填塞港口（朱纨《甓余杂集》；没有逐字核到原文）。
     * 港里是许栋一伙的海商船和佛郎机人的船
     */
    evt_2223: {
        shore: heads(140), sea: { ...SILT, chop: .6 }, dawn: 118, cap: 26,
        tune: (a, d) => {
            a.forEach((b, i) => { const f = i < 5; b.rot = f ? PI / 2 : PI; b.x = f ? 214 : 268 + ((i - 5) % 2) * 52; b.y = f ? [16, -32, 64, -80, 112][i] : -110 + (i - 5) * 21; b.wave = f ? 0 : 1; });
            d.forEach((b, i) => { b.ship = i === 4 || i === 9 ? 'caravel' : ['guangchuan', 'niaochuan', 'wokou', 'niaochuan'][i % 4]; b.x = 54 - (i / 5 | 0) * 58 + Math.sin(i * 2.7) * 8; b.y = -92 + (i % 5) * 50 + Math.sin(i * 4.1) * 8; b.rot = Math.sin(i * 1.9) * .4; if (i < 13) { b.wave = 1; b.goal = [168, 16 + Math.sin(i * 2.1) * 34]; } });
        },
        att: { orders: [{ t: 0, do: 'hold' }, { t: 78, do: 'free' }], waves: [[{ t: 0, do: 'hold' }, { t: 62, do: 'free' }]], loose: .1, breakAt: .18, archers: 6, board: 2, fire: { from: 30, share: .5 }, guns: { from: 10 } },
        def: { orders: [{ t: 0, do: 'hold' }, { t: 86, do: 'free' }], waves: [[{ t: 0, do: 'hold' }, { t: 6, do: 'flank', v: 3.4 }, { t: 40, do: 'free' }]], loose: .85, breakAt: .4, archers: 3, dry: 1.2, guns: { from: 24, reload: 24 }, scout: 'niaochuan' },
    },
    /**
     * 闲山岛 1592：先派五六条板屋船进见乃梁引诱，佯退，日船张帆追出来；到了洋中，“更令诸将鹤翼列阵，一时齐进”，各放地字、玄字、胜字铳筒，先打破头里两三条，
     * 余下的挫了锐气要逃（李舜臣《见乃梁破倭兵状》）。画面左边是北，见乃梁在左
     */
    evt_2271: {
        shore: [(x, y) => { const k = Math.max(0, Math.min(1, (x + 262) / 170)); return Math.abs(y + 8 + Math.sin(x * .015) * 12) - 70 - 172 * k * k * (3 - 2 * k) + rough(x, y) * .7; }], north: PI, cap: 34, a: 34, d: 104, sea: MED,
        tune: (a, d) => {
            const bait = a.filter((b) => b.role === 'main').slice(0, 5); bait.forEach((b, i) => { b.wave = 1; b.x = -14 + (i % 2) * 26; b.y = -44 + i * 22; b.goal = [176 + (i % 2) * 34, -60 + i * 30]; });
            d.forEach((b) => { b.y *= .8; });
            a.filter((b) => b.role === 'front').forEach((b, i) => { b.wave = 2; b.x = 30 + (i % 2) * 14; b.y = [0, -86, 86][i % 3]; b.rot = PI; });
        },
        att: { orders: [{ t: 0, do: 'hold' }, { t: 46, do: 'free' }], waves: [[{ t: 0, do: 'hold' }, { t: 7, do: 'flank', v: 4.4 }, { t: 56, do: 'free' }], [{ t: 0, do: 'hold' }, { t: 32, do: 'free' }]], loose: .05, breakAt: .16, archers: 6, board: .3, fire: { from: 48, share: .3 }, guns: { from: 8, range: 130, reload: 15 } },
        def: { orders: [{ t: 0, do: 'lane', v: 3.6 }, { t: 48, do: 'free' }], loose: .8, breakAt: .2, archers: 5, board: 1.6 },
    },
    /**
     * 鸣梁 1597：李舜臣不肯背着鸣梁列阵，移到右水营前洋，十三条对一百三十三条；开头只有他一条船下锚顶着放炮，诸将远远退着，
     * 招旗一立，安卫、金应諴先上来，其余跟着冲；认出锦衣敌将马多时，斩首悬桅，撞破三十一条（《乱中日记》丁酉九月十六日）。潮先顺着日船，后来转向把它们往回推
     */
    evt_2277: {
        shore: [(x, y) => Math.abs(y + Math.sin(x * .013) * 10) - 116 - Math.max(0, -x - 90) * .55 + rough(x, y) * .7], sea: { ...NORTH, chop: 1.2, wave: 0 }, exact: true, tide: { v: 1.5, turn: 78, dir: 0 },
        // 十三条全是板屋船，龟船都折在漆川梁了
        tune: (a, d) => { a.forEach((b, i) => { const c = i ? (i - 1) / 5 | 0 : 1; b.x = i ? 82 + c * 38 + ((i - 1) % 2) * 9 : 138; b.y = i ? -70 + ((i - 1) % 5) * 34 + Math.sin(i * 2.7) * 5 : 16; b.rot = PI; }); d.forEach((b, i) => { b.ship = 'panokseon'; if (!i) { b.x = -40; b.y = 4; b.moor = true; b.bulk = 4; b.rot = .5; return; } b.x = -204 - (i % 3) * 40; b.y = -104 + ((i - 1) % 6) * 40; if (i < 3) { b.wave = 1; b.x = -168; b.y = i === 1 ? -34 : 40; } }); },
        att: { orders: lane(3.2, 26), loose: .9, breakAt: .42, archers: 4, board: .5 },
        def: { orders: [{ t: 0, do: 'hold' }, { t: 74, do: 'free' }], waves: [[{ t: 0, do: 'hold' }, { t: 58, do: 'free' }]], loose: 0, breakAt: .1, archers: 7, board: .2, guns: { from: 10, range: 130, reload: 11 }, fire: { from: 30, share: .3 } },
    },
    /**
     * 露梁 1598：夜里日军五百条船从东边进露梁海峡去接小西行长，李舜臣伏在观音浦，陈璘伏在竹岛，夹着打；顺风抛火柴、放火；
     * 日船退进观音浦，发现是死港，回头拼命；天亮前后李舜臣中弹（《宣庙中兴志》；柳成龙《惩毖录》；没有逐字核到原文）。画面上边是南，左边是东
     */
    evt_2278: {
        shore: [(x, y) => Math.max(-y - 158 - 142 * Math.exp(-(((x - 24) / 78) ** 4)) + rough(x, y) * .7, y - 232 + rough(x + 400, y))], sea: NORTH, north: PI / 2, dawn: 150, cap: 30, d: 96,
        tune: (a, d) => {
            const up = a.filter((_, i) => i % 2 === 0), down = a.filter((_, i) => i % 2);
            up.forEach((b, i) => { b.ship = 'panokseon'; b.x = 178 + (i % 3) * 44; b.y = -124 + (i / 3 | 0) * 27 + (i % 3) * 6; b.rot = PI; });
            down.forEach((b, i) => { b.ship = i ? 'niaochuan' : 'fuchuan'; b.x = 128 + (i % 3) * 46; b.y = 62 + (i / 3 | 0) * 30 + (i % 3) * 6; b.rot = PI - .15; });
            d.forEach((b, i) => { b.y = b.y * .8 + 16; if (i && i % 2 === 0) { b.wave = 1; b.goal = [24 + Math.sin(i * 2.4) * 44, -222 + Math.cos(i * 1.7) * 38]; } });
        },
        att: { orders: [{ t: 0, do: 'hold' }, { t: 12, do: 'lane', v: 2.8 }, { t: 40, do: 'free' }], loose: .15, breakAt: .2, archers: 6, board: .8, fire: { from: 36, share: .4 }, guns: { from: 14, range: 125, reload: 21 } },
        def: { orders: lane(3.4, 38), waves: [[{ t: 0, do: 'lane', v: 3.4 }, { t: 34, do: 'free' }, { t: 72, do: 'flank', v: 4 }, { t: 112, do: 'free' }]], loose: .5, breakAt: .18, archers: 5, board: 1.6 },
    },
    /**
     * 施耐海口 1801：西山司徒武文勇拿两条定国大船和一百多条战船横堵海口，左右岸各筑一座炮台；阮军夜里截下巡船问出口令，
     * 小船先冲进去烧了水寨作信号，武彝巍中炮死，黎文悦照旧往里冲，顺风纵火，从寅时打到午时，西山船尽焚（《大南实录正编》第一纪，据越文转述）
     */
    evt_2471: {
        shore: heads(-64), sea: { ...MED, wave: PI }, wind: PI, dawn: 104, cap: 30, a: 110, forts: [{ x: -58, y: -122, side: 'defender', n: 4 }, { x: -58, y: 156, side: 'defender', n: 4 }],
        tune: (a, d) => {
            const f = a.slice(1), scout = f.slice(0, 4), fire = f.slice(4, 11), rest = f.slice(11);
            Object.assign(a[0], { x: 206, y: 14, rot: PI });
            scout.forEach((b, i) => { b.wave = 1; b.x = 66 + (i % 2) * 24; b.y = -20 + i * 22; b.rot = PI; });
            fire.forEach((b, i) => { b.brand = true; b.bulk = .1; b.ship = 'daiviet'; b.wave = 2; b.x = 128 + (i % 2) * 30; b.y = -54 + i * 21; b.rot = PI; });
            rest.forEach((b, i) => { b.x = 176 + (i % 3) * 46 + (Math.abs((i / 3 | 0) - 3) < 1 ? 60 : 0); b.y = -128 + (i / 3 | 0) * 48 + (i % 3) * 8; b.rot = PI; });
            d.forEach((b, i) => { if (i < 4) { b.ship = 'guangchuan'; b.bulk = i < 2 ? 2.2 : 1.4; b.x = -66; b.y = [-8, 31, -47, 70][i]; b.rot = PI / 2; b.tie = b.moor = true; } else { b.ship = i % 4 === 0 ? 'guangchuan' : 'daiviet'; b.tie = false; b.moor = true; b.x = -138 - ((i - 4) / 6 | 0) * 48 + Math.sin(i * 2.7) * 7; b.y = -92 + ((i - 4) % 6) * 38 + Math.sin(i * 4.1) * 7; b.rot = Math.sin(i * 1.9) * .4; } });
        },
        att: { orders: [{ t: 0, do: 'hold' }, { t: 34, do: 'lane', v: 1.8 }, { t: 74, do: 'free' }], waves: [[{ t: 0, do: 'lane', v: 3.4 }, { t: 14, do: 'free' }], [{ t: 0, do: 'hold' }, { t: 40, do: 'free' }]], loose: .15, breakAt: .2, archers: 5, board: 2.4, dry: .5, fire: { from: 60, share: .5 }, guns: { from: 40 } },
        def: { orders: [{ t: 0, do: 'hold' }, { t: 96, do: 'free' }], loose: .6, breakAt: .3, archers: 4, dry: 1.6, cut: 0, guns: { from: 12, reload: 18 } },
    },

    // ══════════ 江湖水战 14 场 ══════════

    /**
     * 荆门之战 35：公孙述将任满、田戎在荆门、虎牙间横江架浮桥斗楼、立攒柱拦江；
     * 岑彭募敢死驾直进楼船、冒突露桡逆流冲浮桥，船触攒柱不得去，投火炬，会大风怒发、桥楼崩烧，后队顺风齐上斩任满（《后汉书·岑彭传》）。
     */
    evt_0630: {
        shore: [SHORES.gorge], sea: { ...RIVER_SEA, chop: .95, wave: PI }, top: 68, run: 95, wind: PI, cap: 30, half: 120,
        camps: [[-130, -210, 74, 38], [-120, 214, 74, 38]],
        barriers: [{ kind: 'bridge', x: -32, y0: -148, y1: 148, side: 'defender', hp: 1.85, burn: true }],
        tune: (a, d) => {
            a.forEach((b, i) => {
                const fire = i >= 1 && i <= 5;
                if (fire) { b.brand = true; b.bulk = .2; b.ship = 'mengchong'; b.wave = 1; b.x = 104 + (i % 2) * 28; b.y = (i - 3) * 34; b.rot = PI; }
                else { const k = i > 5 ? i - 5 : i; b.x = 162 + (k / 4 | 0) * 44; b.y = -78 + (k % 4) * 52 + Math.sin(k * 2.1) * 6; b.rot = PI; }
            });
            d.forEach((b, i) => { b.tie = false; b.moor = i < 6; b.x = -112 - (i / 5 | 0) * 46; b.y = -88 + (i % 5) * 44; b.rot = 0; });
        },
        att: { orders: [{ t: 0, do: 'hold' }, { t: 28, do: 'lane', v: 2.3 }, { t: 54, do: 'free' }], waves: [[{ t: 0, do: 'lane', v: 3.0 }, { t: 14, do: 'free' }]], loose: .15, breakAt: .18, archers: 5, board: 2.0, dry: .5, fire: { from: 32, share: .6 } },
        def: { orders: [{ t: 0, do: 'hold' }, { t: 60, do: 'free' }], loose: .45, breakAt: .22, archers: 5, dry: 1.0 },
    },
    /**
     * 沙羡之战 199：孙策与周瑜、吕范、程普诸将俱进，弓弩并发、上风放火、兵在烟里冲；黄祖军溃，赴水溺者万余、船六千余艘（《三国志·孙策传》注引《吴录》）。
     */
    evt_0808: {
        shore: [SHORES.river], sea: { ...RIVER_SEA, wave: PI }, top: 30, run: 150, wind: PI, cap: 30, half: 168, a: 132, d: 92,
        camps: [[-195, -242, 92, 40], [-180, 246, 86, 40]],
        att: { orders: [{ t: 0, do: 'hold' }, { t: 12, do: 'lane', v: 2.4 }, { t: 48, do: 'free' }], loose: .12, breakAt: .18, archers: 6, board: 2.2, dry: .45, fire: { from: 38, share: .55 } },
        def: { orders: [{ t: 0, do: 'hold' }], loose: .55, breakAt: .28, archers: 4, dry: 1.05, cut: 3 },
    },
    /**
     * 夏口之战 208：黄祖横两蒙冲挟守沔口，棕缆系石为碇，上有千人以弩交射；董袭、凌统各领敢死百人披两铠乘大舸冲入，刀断棕缆，蒙冲横流，大军跟进破黄祖（《三国志·董袭传》）。
     */
    evt_0818: {
        shore: [SHORES.gorge, isle(-34, -204, 74, 118), isle(-34, 208, 74, 122)], sea: RIVER_SEA, top: 36, run: 130, cap: 30, half: 126,
        camps: [[-210, -214, 84, 36]],
        troops: [{ x: -60, y: -112, w: 40, d: 9 }],
        tune: (a, d) => {
            a.forEach((b, i) => {
                const van = i >= 1 && i <= 6;
                if (van) { b.wave = 1; b.ship = 'zouge'; b.x = 84 + (i % 2) * 26; b.y = (i - 3.5) * 28; b.rot = PI; }
                else { const k = i > 6 ? i - 6 : i; b.x = 158 + (k / 4 | 0) * 44; b.y = -78 + (k % 4) * 52; b.rot = PI; }
            });
            d.forEach((b, i) => {
                if (i < 2) { b.ship = 'louchuan'; b.bulk = 3.4; b.x = -24; b.y = i === 0 ? -23 : 23; b.rot = PI / 2; b.tie = b.moor = b.cable = true; }
                else { const k = i - 2; b.tie = false; b.moor = k < 6; b.x = -126 - (k / 5 | 0) * 44; b.y = -86 + (k % 5) * 43; b.rot = 0; }
            });
        },
        att: { orders: [{ t: 0, do: 'hold' }, { t: 44, do: 'lane', v: 2.6 }, { t: 66, do: 'free' }], waves: [[{ t: 0, do: 'lane', v: 3.2 }, { t: 16, do: 'free' }]], loose: .12, breakAt: .18, archers: 5, board: 3.6, dry: .5, fire: { from: 52, share: .3 } },
        def: { orders: [{ t: 0, do: 'hold' }, { t: 68, do: 'free' }], loose: .55, breakAt: .24, archers: 6, cut: 2 },
    },
    /**
     * 赤壁之战 208：曹军北岸船舰首尾相接；黄盖蒙冲斗舰装满薪草灌膏油、裹帷幕诈降，东南风骤起，同时发火、船往如箭，火烧北船延及岸上营落；
     * 火船后头「各系走舸」，点火的人下到走舸上划回来（《三国志·周瑜传》，画法见 skiffs.ts）。
     */
    evt_0820: {
        shore: [SHORES.river], sea: { ...RIVER_SEA, wave: PI - .35 }, top: 30, run: 150, north: -PI / 2, wind: PI - .35, cap: 34, half: 176, campFire: .3, skiffs: true, wide: 520,
        camps: [[-190, -236, 118, 40], [-52, -238, 118, 40]],
        tune: (a, d) => {
            const fire = a.slice(1, 9), main = [a[0], ...a.slice(9)];
            fire.forEach((b, i) => { b.brand = true; b.bulk = .12; b.ship = i % 2 ? 'mengchong' : 'doujian'; b.wave = 1; b.x = 104 + (i % 2) * 34 + i * 3; b.y = -132 + i * 21; b.rot = PI + .1; });
            main.forEach((b, i) => { b.x = 206 + (i / 5 | 0) * 48; b.y = -96 + (i % 5) * 46; b.rot = PI + .08; });
            // 曹船贴着北岸（画面上方）连泊，船头接着前一条的船尾；四列长队随着岸线弯
            const at = [-20, -34, -14, -44];
            d.forEach((b, i) => { const r = i % 4, k = i ? (i * 5 + r) % 7 : 0; b.ship = k === 0 ? 'louchuan' : k < 4 ? 'doujian' : 'mengchong'; const L = specOf(b.ship).L; b.x = at[r] - L / 2; at[r] -= L + 1.6; b.y = -160 + r * 15 + Math.sin(b.x * .016 + .6) * 12 + Math.sin(i * 3.3) * 1.2; b.rot = Math.cos(b.x * .016 + .6) * .19 + Math.sin(i * 2.7) * .03; b.tie = b.moor = true; });
        },
        att: { orders: [{ t: 0, do: 'hold' }, { t: 28, do: 'lane', v: 2.8 }, { t: 52, do: 'free' }], waves: [[{ t: 0, do: 'lane', v: 3.4 }, { t: 10, do: 'free' }]], loose: .1, breakAt: .18, archers: 6, board: 2.4, dry: .35, fire: { from: 26, share: .7 } },
        def: { orders: [{ t: 0, do: 'hold' }], loose: .65, breakAt: .3, archers: 4, dry: 1.9, cut: 3 },
    },
    /**
     * 西陵之战 280：孙吴在三峡险要横江锁铁锁、江底置铁锥；王濬作大筏载草人顺流带走铁锥，船前置十余丈麻油火炬烧断铁锁，楼船大舰乘势长驱（《晋书·王濬传》）。
     */
    evt_0894: {
        shore: [SHORES.gorge], sea: { ...RIVER_SEA, chop: .9, wave: PI }, top: 72, run: 92, wind: PI, tide: { v: 1.4, turn: -999, dir: PI }, cap: 30, half: 122,
        barriers: [
            { kind: 'stakes', x: 18, y0: -146, y1: 146, side: 'defender', hp: .85, burn: false },
            { kind: 'chain', x: -34, y0: -146, y1: 146, side: 'defender', hp: 1.5, burn: true },
        ],
        tune: (a, d) => {
            const rafts = a.slice(1, 6), torches = a.slice(6, 11), fleet = [a[0], ...a.slice(11)];
            rafts.forEach((b, i) => { b.ship = 'strawraft'; b.bulk = .12; b.wave = 1; b.x = 84 + (i % 2) * 20; b.y = -96 + i * 48; b.rot = PI + Math.sin(i * 2.3) * .16; });
            torches.forEach((b, i) => { b.brand = true; b.bulk = .15; b.ship = 'torchboat'; b.wave = 2; b.x = 152 + (i % 2) * 24; b.y = -86 + i * 43; b.rot = PI; });
            fleet.forEach((b, i) => { b.ship = i < 4 ? 'louchuan' : b.ship; b.x = 210 + (i / 4 | 0) * 46; b.y = -72 + (i % 4) * 48; b.rot = PI; });
            d.forEach((b, i) => { b.tie = false; b.moor = i < 4; b.x = -124 - (i / 4 | 0) * 48; b.y = -76 + (i % 4) * 50; b.rot = 0; });
        },
        att: { orders: [{ t: 0, do: 'hold' }, { t: 48, do: 'lane', v: 2.6 }, { t: 70, do: 'free' }], waves: [[{ t: 0, do: 'lane', v: 3.0 }, { t: 8, do: 'free' }], [{ t: 0, do: 'hold' }, { t: 24, do: 'free' }]], loose: .1, breakAt: .15, archers: 5, board: 2.0, dry: .45, fire: { from: 36, share: .5 } },
        def: { orders: [{ t: 0, do: 'hold' }, { t: 72, do: 'free' }], loose: .6, breakAt: .24, archers: 4, dry: 1.0 },
    },
    /**
     * 左里之战 411：卢循立水栅断左里；刘裕分队轮攻，水军强弩火矢攻栅，西岸步骑投火助战，破栅大败卢循（《宋书·武帝纪上》《资治通鉴》卷一一五）。
     */
    evt_1027: {
        shore: [SHORES.north, SHORES.south], sea: { ...LAKE_SEA, wave: PI }, top: 32, run: 155, wind: PI, cap: 32, half: 192,
        camps: [[88, -264, 90, 40], [-140, 266, 92, 42]],
        forts: [{ x: 26, y: -238, side: 'attacker', n: 3, kind: 'fire' }],
        troops: [{ x: 92, y: -238, w: 100, d: 14 }],
        barriers: [{ kind: 'boom', x: -34, y0: -210, y1: 210, side: 'defender', hp: 1.85, burn: true }],
        tune: (a, d) => {
            a.forEach((b, i) => { b.x = 114 + (i / 5 | 0) * 46 + (i % 2) * 14; b.y = -132 + (i % 5) * 66; b.rot = PI; });
            d.forEach((b, i) => { b.tie = false; b.moor = i < 8; b.x = -108 - (i / 6 | 0) * 42; b.y = -140 + (i % 6) * 56; b.rot = 0; });
        },
        att: { orders: [{ t: 0, do: 'lane', v: 2.3 }, { t: 46, do: 'free' }], loose: .12, breakAt: .18, archers: 6, board: 2.0, dry: .45, fire: { from: 34, share: .5 } },
        def: { orders: [{ t: 0, do: 'hold' }, { t: 62, do: 'free' }], loose: .6, breakAt: .3, archers: 3, dry: 1.1 },
    },
    /**
     * 狼尾滩之战 588：杨素夜率黄龙船、五牙大舰衔枚顺急滩而下，两岸分派步骑击南岸别栅、趋北岸白沙；天明水陆齐攻，五牙拍竿碎陈军青龙船（《隋书·杨素传》）。
     */
    evt_1211: {
        shore: [SHORES.gorge], sea: { ...RIVER_SEA, chop: 1.0, wave: PI }, top: 68, run: 95, dawn: 98, tide: { v: 1.5, turn: -999, dir: PI }, cap: 30, half: 122,
        camps: [[88, -198, 76, 36], [-110, 200, 84, 38]],
        forts: [{ x: 14, y: -170, side: 'attacker', n: 3, kind: 'fire' }],
        troops: [{ x: 84, y: -170, w: 110, d: 14, horse: true }, { x: 66, y: 178, w: 96, d: 14 }],
        barriers: [{ kind: 'boom', x: -30, y0: -146, y1: 146, side: 'defender', hp: 1.75, burn: true }],
        tune: (a, d) => {
            a.forEach((b, i) => { b.x = 114 + (i / 4 | 0) * 46; b.y = -78 + (i % 4) * 52 + Math.sin(i * 2.3) * 6; b.rot = PI; });
            d.forEach((b, i) => { b.tie = false; b.moor = i < 6; b.x = -114 - (i / 4 | 0) * 44; b.y = -78 + (i % 4) * 52; b.rot = 0; });
        },
        att: { orders: [{ t: 0, do: 'lane', v: 2.2 }, { t: 48, do: 'free' }], loose: .12, breakAt: .18, archers: 5, board: 2.2, dry: .45, fire: { from: 40, share: .4 } },
        def: { orders: [{ t: 0, do: 'hold' }, { t: 62, do: 'free' }], loose: .55, breakAt: .22, archers: 4, dry: .95 },
    },
    /**
     * 迎銮镇之战 958：周世宗疏浚老鹳河故道，引淮河战船直入长江，水军与北岸步骑沿江并进，连破南唐锚泊楼船（《资治通鉴》卷二九四；阵势史书未详）。
     */
    evt_1599: {
        shore: [SHORES.river], sea: RIVER_SEA, top: 26, run: 165, wind: PI, cap: 32, half: 170, a: 142, d: 112,
        camps: [[92, -262, 98, 36], [-150, 244, 88, 38]],
        troops: [{ x: 96, y: -226, w: 150, d: 17 }],
        att: { orders: [{ t: 0, do: 'lane', v: 2.3 }, { t: 48, do: 'free' }], loose: .15, breakAt: .18, archers: 5, board: 2.0, dry: .45, fire: { from: 40, share: .45 } },
        def: { orders: [{ t: 0, do: 'hold' }, { t: 54, do: 'free' }], loose: .62, breakAt: .22, archers: 4, dry: 1.0 },
    },
    /**
     * 黄天荡之战 1130：韩世忠高大海舟（攻方，12 艘）分两翼围打完颜宗弼轻小金船（守方，40 艘），铁链大钩屡沉金船；
     * 相持四十八日后，金军趁无风日（calm）以火箭齐射宋船大帆，海舟动不了，金军乘烟突围渡江（《宋史·韩世忠传》）。
     * 金军走脱、宋军也没被全歼，按相持未决收场：海舟折到三成就收手（part），战报写「戰 平」。
     */
    evt_1780: {
        shore: [SHORES.river], sea: { ...RIVER_SEA, chop: .55, wave: PI }, top: 24, run: 170, wind: PI, calm: 88, part: { side: 'attacker', at: .3 }, exact: true, half: 168,
        camps: [[-180, -242, 86, 38]],
        tune: (a, d) => {
            a.forEach((b, i) => {
                b.ship = i % 3 === 0 ? 'chechuan' : 'songhai'; b.bulk = 2.6;
                const wing = i >= 6 ? (i % 2 ? 1 : -1) : 0;
                if (wing) { b.wave = 1; b.x = 136 + ((i - 6) >> 1) * 42; b.y = wing * (112 + ((i - 6) >> 1) * 18); b.rot = PI - wing * .25; b.goal = [-84, wing * 136]; }
                else { b.x = 166 + (i % 2) * 34; b.y = -72 + i * 28; b.rot = PI; }
            });
            d.forEach((b, i) => { b.ship = i % 5 === 0 ? 'fangchuan' : 'zouge'; b.bulk = .55; b.x = -124 - (i / 7 | 0) * 34 + Math.sin(i * 2.5) * 8; b.y = -126 + (i % 7) * 42 + Math.sin(i * 3.7) * 6; b.rot = Math.sin(i * 1.9) * .25; });
        },
        att: { orders: [{ t: 0, do: 'lane', v: 2.0 }, { t: 48, do: 'free' }], waves: [[{ t: 0, do: 'flank', v: 2.6 }, { t: 62, do: 'free' }]], loose: .12, breakAt: .14, archers: 6, board: 2.0, dry: 1.05, hook: { to: 88 } },
        def: { orders: [{ t: 0, do: 'hold' }, { t: 28, do: 'lane', v: 2.1 }, { t: 56, do: 'free' }], loose: .48, breakAt: .14, archers: 5, board: 1.1, fire: { from: 86, share: .85 } },
    },
    /**
     * 采石之战 1161：完颜亮高台挥小红旗，金军平底船（攻方，40 艘）绝江而来；南岸宋军步骑列大阵，虞允文布戈船五队（守方，15 艘），
     * 海鳅踏车船从中流疾驰冲撞、小港伏船斜出，配霹雳炮（火石硝烟）击碎金船（《宋史·虞允文传》）。
     */
    evt_1815: {
        shore: [SHORES.river], sea: RIVER_SEA, top: 34, run: 150, exact: true, half: 168, wide: 520,
        camps: [[-140, 266, 110, 34], [176, -246, 92, 40]],
        seat: [96, -226], seatOf: 'jin',
        troops: [{ x: -110, y: 232, w: 190, d: 22 }],
        tune: (a, d) => {
            a.forEach((b, i) => { b.ship = i % 6 === 0 ? 'jinhai' : 'fangchuan'; b.bulk = .45; b.x = 122 + (i / 7 | 0) * 38 + Math.sin(i * 2.9) * 8; b.y = -126 + (i % 7) * 42 + Math.sin(i * 4.1) * 7; b.rot = PI + Math.sin(i * 1.7) * .2; });
            d.forEach((b, i) => {
                b.ship = i < 7 ? 'chechuan' : 'songhai'; b.bulk = 2.4;
                if (i >= 11) { const s = i % 2 ? 1 : -1; b.wave = 1; b.x = -168 - ((i - 11) >> 1) * 36; b.y = s * 158; b.rot = -s * .35; b.goal = [44, s * 108]; }
                else { b.x = -118 - (i / 4 | 0) * 46; b.y = -104 + (i % 4) * 68; b.rot = 0; }
            });
        },
        att: { orders: [{ t: 0, do: 'lane', v: 2.3 }, { t: 42, do: 'free' }], loose: .82, breakAt: .22, archers: 3, dry: 1.0 },
        def: { orders: [{ t: 0, do: 'hold' }, { t: 20, do: 'lane', v: 2.6 }, { t: 46, do: 'free' }], waves: [[{ t: 0, do: 'hold' }, { t: 42, do: 'flank', v: 3.4 }, { t: 74, do: 'free' }]], loose: .08, breakAt: .14, archers: 6, board: 2.0, dry: .4, fire: { from: 38, share: .5 } },
    },
    /**
     * 丁家洲水陆会战 1275：夏贵战舰横亘江中，贾似道步骑列营南岸；伯颜命元军两岸架回回巨炮轰击宋军中坚，阿术督轻舟顺流冲入，宋阵自溃（《元史·伯颜传》《阿术传》）。
     */
    evt_1936: {
        shore: [SHORES.river], sea: { ...RIVER_SEA, wave: PI }, top: 32, run: 150, wind: PI, tide: { v: 1.2, turn: -999, dir: PI }, cap: 34, half: 170, a: 138, d: 86, wide: 640,
        camps: [[-120, 242, 114, 44], [130, -262, 92, 36]],
        troops: [{ x: 108, y: -226, w: 150, d: 16, horse: true }, { x: 108, y: 232, w: 150, d: 16, horse: true }],
        forts: [{ x: 4, y: -214, side: 'attacker', n: 4, kind: 'trebuchet' }, { x: 8, y: 218, side: 'attacker', n: 4, kind: 'trebuchet' }],
        tune: (a, d) => {
            a.forEach((b, i) => { b.bulk = 1.65; b.x = 140 + (i / 3 | 0) * 46; b.y = -56 + (i % 3) * 56; b.rot = PI; });
            d.forEach((b, i) => { b.x = -86 - (i / 7 | 0) * 46; b.y = -132 + (i % 7) * 44; b.rot = 0; });
        },
        att: { orders: [{ t: 0, do: 'hold' }, { t: 20, do: 'lane', v: 2.4 }, { t: 50, do: 'free' }], loose: .1, breakAt: .16, archers: 6, board: 2.4, dry: .45, fire: { from: 40, share: .35 } },
        def: { orders: [{ t: 0, do: 'hold' }, { t: 52, do: 'free' }], loose: .78, breakAt: .42, archers: 3, dry: .95 },
    },
    /**
     * 焦山之战 1275：张世杰十舟为方、铁锁相连、下碇江心，无号令不许起碇；阿术分两翼夹射，以火箭猛射宋船篷桅，烈焰焚阵，宋军走脱不得（《元史·阿术传》《宋史·张世杰传》）。
     */
    evt_1937: {
        shore: [SHORES.river, isle(-292, -172, 68, 42)], sea: { ...RIVER_SEA, wave: PI }, top: 38, run: 145, wind: PI, cap: 32, half: 168, a: 132, d: 60,
        tune: (a) => {
            for (const b of a) if (b.g === '左翼' || b.g === '右翼') { const s = Math.sign(b.y) || 1; b.wave = 1; b.goal = [-54 + (b.x - 130) * .7, s * 158]; }
        },
        att: { orders: [{ t: 0, do: 'hold' }, { t: 18, do: 'lane', v: 2.2 }, { t: 56, do: 'free' }], waves: [[{ t: 0, do: 'hold' }, { t: 12, do: 'flank', v: 3.0 }, { t: 52, do: 'free' }]], loose: .1, breakAt: .18, archers: 7, board: 2.0, dry: .35, fire: { from: 34, share: .7 } },
        def: { orders: [{ t: 0, do: 'hold' }], loose: .4, breakAt: .30, archers: 4, dry: 1.2, cut: 2 },
    },
    /**
     * 鄱阳湖之战 1363：陈友谅高大巨舰联舟连阵；朱元璋船小分队轮攻，先火器后弓弩；傍晚东北风起，七条装火药芦苇的火船顺风直撞陈汉联舰，烧得湖水尽赤（《明史·太祖纪一》）。
     */
    evt_2029: {
        shore: [SHORES.north, isle(-292, 256, 130, 82)], sea: { ...LAKE_SEA, wave: PI + .35 }, top: 36, run: 155, wind: PI + .35, dusk: 112, cap: 34, half: 176,
        tune: (a, d) => {
            const brands = a.slice(1, 8), squads = [a[0], ...a.slice(8)];
            brands.forEach((b, i) => { b.brand = true; b.bulk = .12; b.ship = 'duojiang'; b.wave = 1; b.x = 148 + (i % 2) * 26; b.y = -108 + i * 36; b.rot = PI + .2; });
            squads.forEach((b, i) => { b.ship = i % 3 === 0 ? 'songhai' : 'duojiang'; b.x = 196 + (i / 5 | 0) * 46; b.y = -116 + (i % 5) * 58; b.rot = PI; });
            // 巨舰船帮挨着船帮横连成一道，随湖面略弯；后一道掺着小一号的海船
            const row = (q: FleetBerth[], x: number, step: number, ship: (i: number) => string) => q.forEach((b, i) => { b.ship = ship(i); b.y = -6 + (i - (q.length - 1) / 2) * step; b.x = x - (b.y / 100) ** 2 * 17 + Math.sin(i * 2.9) * 4; b.rot = -b.y / 100 * .16 + Math.sin(i * 1.9) * .035; b.tie = b.moor = true; });
            const big = Math.min(17, Math.ceil(d.length * .5)), front = d.slice(1, big), back = d.slice(big); front.splice(front.length >> 1, 0, d[0]);
            row(front, -44, 16.5, () => 'chenhan'); row(back, -92, 15.5, (i) => i % 3 === 1 ? 'chenhan' : 'songhai');
        },
        att: { orders: [{ t: 0, do: 'lane', v: 2.3 }, { t: 46, do: 'free' }], waves: [[{ t: 0, do: 'hold' }, { t: 50, do: 'free' }]], loose: .12, breakAt: .18, archers: 5, board: 2.2, dry: .4, fire: { from: 48, share: .65 }, muskets: .3, guns: { from: 16, reload: 22, close: true } },
        def: { orders: [{ t: 0, do: 'hold' }], loose: .5, breakAt: .32, archers: 5, dry: 1.25, cut: 3 },
    },
    /**
     * 湖口之战 1855：石达开、罗大纲（攻方，40 艘）夜筑木栅锁死湖口咽喉，将曾国藩湘军水师（守方，27 艘）截为两段；
     * 外江只剩笨重大船，夜里被太平军小划子、火艇四面围攻纵火，烧毁曾国藩座船（《清史稿·曾国藩传》）。
     */
    evt_2505: {
        shore: heads(-140), sea: { ...LAKE_SEA, chop: .6, wave: PI }, top: 42, run: 135, dawn: 150, wind: PI, cap: 34, half: 160,
        camps: [[-136, -212, 76, 36], [-136, 218, 76, 36]],
        barriers: [{ kind: 'boom', x: -140, y0: -96, y1: 96, side: 'attacker', hp: 1.5, burn: false }],
        tune: (a, d) => {
            const brands = a.slice(1, 8), boats = [a[0], ...a.slice(8)];
            brands.forEach((b, i) => { b.brand = true; b.bulk = .12; b.ship = 'paochuan'; b.wave = 1; b.x = 124 + (i % 2) * 24; b.y = -96 + i * 32; b.rot = PI; });
            boats.forEach((b, i) => { b.ship = 'paochuan'; b.x = 158 + (i / 6 | 0) * 44 + Math.sin(i * 2.5) * 8; b.y = -114 + (i % 6) * 44; b.rot = PI; });
            // 外江大船（右）仿广东拖罟、快蟹的式样（《清史稿·兵志六》），被水栅锁在内湖的是长龙一类轻船（左）；拦腰截成两段，均不压栅
            d.forEach((b, i) => {
                if (i < 13) { b.ship = 'guangchuan'; b.x = -36 - (i / 5 | 0) * 38; b.y = -68 + (i % 5) * 34; b.rot = 0; b.moor = i < 6; }
                else { const k = i - 13; b.ship = 'paochuan'; b.x = -194 - (k / 5 | 0) * 36; b.y = -68 + (k % 5) * 34; b.rot = 0; }
            });
        },
        att: { orders: [{ t: 0, do: 'lane', v: 2.3 }, { t: 44, do: 'free' }], waves: [[{ t: 0, do: 'hold' }, { t: 36, do: 'free' }]], loose: .15, breakAt: .18, archers: 5, board: 2.4, dry: .45, fire: { from: 38, share: .55 }, guns: { from: 22, reload: 24, close: true } },
        def: { orders: [{ t: 0, do: 'hold' }, { t: 54, do: 'free' }], loose: .72, breakAt: .24, archers: 4, dry: 1.05, guns: { from: 24, reload: 26 } },
    },
};

/** 乱斗从现有阵型库取可机动的阵。连锁、泊岸、预置火船等须有具体战役依据。 */
function encounterFormation({ culture, age, main }: Fleet): string {
    const ship = specOf(main);
    if (age === 'i' && culture === 'KOREA') return 'crane';
    if (culture === 'JAPAN' || main === 'wokou') return age === 'c' ? 'three' : 'swarm';
    if (ship.w.includes('ferry') || ship.L < 18) return 'swarm';
    if (['CENTRAL', 'WEI', 'JIANGNAN', 'BASHU', 'HUGUANG', 'XIANBEI'].includes(culture)) {
        return { a: 'line', f: 'pincer', c: 'squads', i: 'eight' }[age];
    }
    if ((age === 'a' && culture === 'PERSIAN') || culture === 'TURKS') return 'crescent';
    if (age === 'a' && ['ATHENIANS', 'GREECE', 'MACEDONIAN'].includes(culture)) return 'double';
    if (age === 'i' && ship.w.includes('side')) return 'battleline';
    if (age !== 'a' && ['BYZANTINE', 'ROMA', 'LATIN', 'SICILIANS', 'BERBER', 'ORIE'].includes(culture)) return 'three';
    if (age === 'f' && ['VIKINGS', 'DANES', 'VARANGIANS'].includes(culture)) return 'swarm';
    return 'line';
}

/** 从交战点沿八条轴线找岸。两侧有陆取最窄水道，单岸取最近的一岸，外海不造岛。
 * 把水道转到横向供双方展开，罗盘和风向跟着转。 */
function encounterPlan(isWater: NavalSimInit['isWater'], fa: string, fd: string): Plan {
    const side = (formation: string): SidePlan => ({ orders: formation === 'battleline' ? [{ t: 0, do: 'free' }] : lane(2.8, 32) });
    const plan: Plan = { shore: [], att: side(fa), def: side(fd), half: 175 };
    if (!isWater) return plan;
    const distance = (angle: number) => {
        for (let r = 50; r <= 400; r += 50) {
            if (!isWater(NAVAL_WORLD_W / 2 + r * Math.cos(angle), NAVAL_WORLD_H / 2 + r * Math.sin(angle))) return r;
        }
        return Infinity;
    };
    let nearest = Infinity, width = Infinity;
    for (let i = 0; i < 8; i++) {
        const angle = -PI + i * PI / 8, up = distance(angle), down = distance(angle + PI);
        if (up + down < width) {
            width = up + down;
            plan.shore = [SHORES.strait];
        } else if (width === Infinity && Math.min(up, down) < nearest) {
            nearest = Math.min(up, down);
            plan.shore = [up < down ? SHORES.north : SHORES.south];
        } else continue;
        plan.north = -PI - angle;
    }
    return plan;
}

/** 长列太长就并成几路；单行摆不下就减船，两边按同一比例减 */
function form(ids: ReturnType<typeof muster>, key: string): FleetBerth[] {
    const files = key === 'column' ? Math.ceil(ids.length / 9) : 1, out: (FleetBerth & { i: number })[] = [];
    for (let f = 0; f < files; f++) {
        const pick = ids.map((q, i) => ({ ...q, i })).filter((q) => q.i % files === f), P = deploy(pick, key), W = Math.max(...P.map((q) => q.W));
        P.forEach((q) => out.push({ x: q.x, y: q.y + (f - (files - 1) / 2) * W * 2.1, rot: q.rot, tie: q.tie, moor: q.moor, g: q.g, role: pick[q.i].role, i: pick[q.i].i }));
    }
    return out.sort((a, b) => a.i - b.i);
}
const span = (p: readonly FleetBerth[], k: 'x' | 'y') => { const v = p.map((q) => q[k]); return [Math.min(...v), Math.max(...v)]; };

/** 逐场布阵表里有登记但未单独手写 PLANS 的 79 场史实海战：按水面、阵型、年代、战术派生场面 */
const TIED_ARRAYS = new Set(['lashed', 'chainlines', 'fort', 'linked', 'tens', 'barrier', 'fours']);
const MOORED_ARRAYS = new Set(['moored', 'horseshoe', 'harbor', 'beached']);

function derivePlan(
    fa: string,
    fd: string,
    water: string,
    p: NavalBattleParam,
    extra?: { show?: [number, number]; lead?: 'a' | 'd'; x?: string[] },
): Plan {
    const notes = extra?.x ?? [];
    const hasNote = (kw: string) => notes.some((s) => s.includes(kw));
    const beached = fd === 'beached';
    let shore: Ground[];
    let top: number | undefined;
    let run: number | undefined;
    if (beached) {
        shore = [SHORES.beach]; top = 22; run = 190;
    } else if (fa === 'harbor') {
        shore = [(x, y) => SHORES.bay(-x, -y)];
    } else if (water === 'open') {
        shore = [];
    } else if (water === 'strait') {
        shore = [SHORES.strait];
    } else if (water === 'bay' || water === 'harbor') {
        shore = [SHORES.bay];
    } else if (water === 'mouth') {
        shore = [SHORES.mouth]; top = 20; run = 190;
    } else if (water === 'river') {
        shore = [SHORES.river]; top = 30; run = 150;
    } else if (water === 'lake') {
        shore = [SHORES.north, SHORES.south]; top = 32; run = 155;
    } else if (water === 'lagoon') {
        shore = [SHORES.bay]; top = 14; run = 220;
    } else {
        shore = [SHORES.north];
    }
    const sea: SeaLook = water === 'river' ? RIVER_SEA
        : water === 'lake' ? LAKE_SEA
        : (water === 'mouth' || water === 'lagoon') ? SILT
        : p.waterLat >= 48 ? NORTH
        : (p.waterLng >= 105 && p.waterLat <= 38) ? SILT
        : MED;
    const bothTied = TIED_ARRAYS.has(fa) && TIED_ARRAYS.has(fd);
    const makeSide = (formKey: string, isAtt: boolean): SidePlan => {
        const tied = TIED_ARRAYS.has(formKey) && !(bothTied && isAtt);
        const moored = MOORED_ARRAYS.has(formKey);
        const lead = extra?.lead;
        let orders: readonly FleetOrder[];
        let loose = formKey === 'ragged' ? .72 : formKey === 'swarm' ? .45 : .22;
        if (formKey === 'beached') {
            orders = wait(64); loose = .9;
        } else if (tied) {
            orders = [{ t: 0, do: 'hold' }]; loose = .35;
        } else if (moored) {
            orders = [{ t: 0, do: 'hold' }, { t: 36, do: 'free' }]; loose = .55;
        } else if (formKey === 'battleline') {
            orders = [{ t: 0, do: 'free' }]; loose = .14;
        } else if (formKey === 'circle') {
            orders = [{ t: 0, do: 'hold' }, { t: 24, do: 'free' }]; loose = .18;
        } else if ((lead === 'a' && isAtt) || (lead === 'd' && !isAtt)) {
            orders = lane(3.0, 32);
        } else if ((lead === 'a' && !isAtt) || (lead === 'd' && isAtt)) {
            orders = [{ t: 0, do: 'hold' }, { t: 10, do: 'lane', v: 2.5 }, { t: 36, do: 'free' }];
        } else {
            orders = lane(2.8, 34);
        }
        const sp: SidePlan = { orders, loose, breakAt: tied ? .34 : .26 };
        if (tied) sp.cut = 3;
        if (formKey === 'beached') sp.archers = 1;
        if (p.tactics.includes('火炮')) sp.guns = { from: 12 };
        if (p.tactics.includes('接舷跳帮')) sp.board = 1.7;
        const fireSide = p.winner === 'defender' ? !isAtt : isAtt;
        if (p.tactics.includes('火攻') && fireSide) sp.fire = { from: 32, share: .45 };
        return sp;
    };
    const dawn = hasNote('夜战') ? 150 : undefined;
    const forts = hasNote('岸炮') && (water === 'bay' || water === 'harbor' || water === 'strait')
        ? [{ x: -240, y: -250, side: 'defender' as const, n: 3 }, { x: -240, y: 250, side: 'defender' as const, n: 3 }]
        : undefined;
    return {
        shore, sea, top, run, beached, dawn, forts,
        half: water === 'harbor' ? 165 : water === 'strait' ? 175 : 195,
        a: beached ? 48 : undefined,
        att: makeSide(fa, true),
        def: makeSide(fd, false),
        tune: bothTied ? (a) => { for (const b of a) { b.tie = false; b.moor = false; } } : undefined,
    };
}

/** 搭一场：场面、双方各几条船、是否按临场遭遇布阵 */
export function buildStage(key: string | null, legions: Record<NavalSide, string>, init: NavalSimInit): { stage: FleetStage; counts: Record<NavalSide, number>; encounter: boolean } {
    const river = key === null ? undefined : RIVER[key];
    const row = key === null ? undefined : (BATTLES[key] ?? river?.r);
    const p = key === null ? undefined : PARAMS.get(key);
    const customPlan = key === null ? undefined : PLANS[key];
    let plan: Plan, fa: string, fd: string, full: [number, number], encounter = false;
    if (row && p) {
        [fa, fd] = row;
        plan = customPlan ?? derivePlan(fa, fd, row[2], p, row[7]);
        full = row[7]?.show ?? showCount(p.attShips, p.defShips);
    } else {
        encounter = true;
        fa = encounterFormation(FLEETS[legions.attacker]);
        fd = encounterFormation(FLEETS[legions.defender]);
        plan = encounterPlan(init.isWater, fa, fd);
        // 仅折算画面船数，推演和战后写回仍用双方全部兵力。
        const ships = (n: number) => Math.max(6, Math.round(n / 1000));
        full = showCount(ships(init.attacker.troops), ships(init.defender.troops));
    }
    const half = plan.half ?? 205, year = p?.year ?? river?.y;
    const fleetOf = (side: NavalSide): Fleet => year === undefined ? FLEETS[legions[side]] : inYear(FLEETS[legions[side]], year);
    let a: FleetBerth[] = [], d: FleetBerth[] = [], spread = 1;
    for (let cap = plan.cap ?? 40; cap >= (encounter ? 6 : 12); cap--) {
        const n = showCount(full[0], full[1], cap);
        if (fd === 'tens') n[1] = Math.max(10, Math.floor(n[1] / 10) * 10);   // 十舟为方，不留零头
        a = form(muster(fleetOf('attacker'), n[0]), fa === 'ring' ? 'line' : fa);
        d = form(muster(fleetOf('defender'), n[1]), fd === 'ring' ? 'line' : fd);
        const tall = Math.max(...[a, d].map((q, i) => { const [y0, y1] = span(q, 'y'); return (i === 0 && fa === 'ring') || (i === 1 && fd === 'ring') ? 0 : y1 - y0; }));
        spread = Math.min(1, half * 2 / Math.max(1, tall)); if (plan.exact || spread >= .82) break;
    }
    const top = plan.top ?? 48, run = plan.run ?? 150, height: Ground = (x, y) => Math.max(-3, ...plan.shore.map((f) => rise(f(x, y), top, run)));
    const pushOffShore = (o: FleetBerth) => {
        for (let i = 0; i < 80 && height(o.x, o.y) > -2.2; i++) {
            const sgY = Math.sign(o.y), sgX = Math.sign(o.x);
            if (Math.abs(o.y) >= 8) o.y -= sgY * 4;
            if (height(o.x, o.y) > -2.2 && Math.abs(o.x) >= 8) o.x -= sgX * 6;
            else if (height(o.x, o.y) > -2.2) o.x += 6;
        }
    };
    // 摆进战场：各自朝敌，阵头离中线 a／d 米；压着岸的往水里挪
    const place = (q: FleetBerth[], front: number, sg: 1 | -1): FleetBerth[] => {
        const [, x1] = span(q, 'x'), [y0, y1] = span(q, 'y');
        // 拴在一起的整块搬过去，一丝不动（未手写专场的自动派生场次再保证整块不压岸）
        if (q.some((b) => b.tie)) {
            const out = q.map((b) => ({ ...b, x: sg * (front + x1 - b.x), y: (b.y - (y0 + y1) / 2) * -sg, rot: (sg > 0 ? PI : 0) + b.rot }));
            if (!customPlan) {
                for (let step = 0; step < 50 && out.some((b) => height(b.x, b.y) > -2.2); step++) {
                    for (const b of out) { b.x -= sg * 6; if (Math.abs(b.y) > 4) b.y *= .97; }
                }
            }
            return out;
        }
        return q.map((b) => {
            const w = b.y * .021 + b.x * .03, o = { ...b, x: sg * (front + (x1 - b.x) + Math.sin(w * 2.3 + sg) * 6 + Math.sin(b.y * .37) * 3), y: (b.y - (y0 + y1) / 2) * spread * sg * -1, rot: (sg > 0 ? PI : 0) + b.rot + Math.sin(b.y * .53 + sg) * .035 };   // 人划的船排不成一条直线
            pushOffShore(o);
            return o;
        });
    };
    a = place(a, plan.a ?? 88, 1); d = place(d, plan.d ?? 88, -1);
    // 合围阵：被围在当中的一方挤成数路，外圈朝里合围
    if (fd === 'ring') {
        a = a.map((_, i) => { const k = Math.ceil(a.length / 5); return { x: ((i / 5 | 0) - (k - 1) / 2) * 50 + Math.sin(i * 5.1) * 5 + 10, y: [0, 1, -1, 2, -2][i % 5] * 24 + Math.sin(i * 2.7) * 4, rot: PI + Math.sin(i * 1.7) * .1 }; });
        d = d.map((_, i) => { const t = (i + .5) / d.length * 2 * PI, k = i % 2 ? 1 : .84, x = Math.cos(t) * 252 * k, y = Math.sin(t) * 176 * k; const o: FleetBerth = { x, y, rot: Math.atan2(-y, -x) }; if (!customPlan) pushOffShore(o); return o; });
    } else if (fa === 'ring') {
        d = d.map((_, i) => { const k = Math.ceil(d.length / 5); return { x: ((i / 5 | 0) - (k - 1) / 2) * 48 + Math.sin(i * 5.1) * 5 - 10, y: [0, 1, -1, 2, -2][i % 5] * 24 + Math.sin(i * 2.7) * 4, rot: Math.sin(i * 1.7) * .1 }; });
        a = a.map((_, i) => { const t = (i + .5) / a.length * 2 * PI, k = i % 2 ? 1 : .84, x = Math.cos(t) * 240 * k, y = Math.sin(t) * 165 * k; const o: FleetBerth = { x, y, rot: Math.atan2(-y, -x) }; pushOffShore(o); return o; });
    }
    // 船尾靠岸，船头朝海：找到各自那一行的水边
    if (plan.beached) d = d.map((b, i) => { let x = -60; while (x > -420 && height(x, b.y) < -1.6) x -= 3; return { ...b, x: x + 21 + (i * 7 % 3) * 3, rot: Math.sin(i * 2.3) * .12 }; });
    plan.tune?.(a, d);
    // 史实战：布阵没点名的，用当年有的船
    if (year !== undefined) for (const [q, side] of [[a, 'attacker'], [d, 'defender']] as const) muster(fleetOf(side), q.length).forEach((c, i) => { q[i].ship ??= c.id; });
    // 江湖上的船队：没拴着的，前后左右都错开一点，不站方格
    if (river && !plan.exact) for (const q of [a, d]) q.forEach((b, i) => { if (b.tie || b.ship === 'strawraft') return; b.x += Math.sin(i * 5.3) * 9; b.y += Math.sin(i * 3.7 + 1) * 7; b.rot += Math.sin(i * 2.1) * .09; });
    // 拦江的东西两头一直接到岸上
    const bank = (x: number, y: number, s: number) => { let k = 0; while (k < 90 && height(x, y + s * k) < .3) k += 2; return k < 90 ? y + s * k : y; };
    const barriers = plan.barriers?.map((b) => ({ ...b, y0: bank(b.x, b.y0, -1), y1: bank(b.x, b.y1, 1) }));
    const forts = customPlan ? plan.forts : plan.forts?.filter((f) => height(f.x, f.y) > .2);
    const side = (s: SidePlan, at: FleetBerth[], exit: number, x: number, front?: string): FleetSideStage => ({ berths: () => at, orders: s.orders, breakAt: s.breakAt ?? .3, archers: s.archers ?? 4, loose: s.loose ?? .2, board: s.board, waves: s.waves, fire: s.fire, dry: s.dry, screen: s.screen, cut: s.cut, guns: s.guns, muskets: s.muskets, scout: s.scout ?? front, hook: s.hook, exit: s.exit ?? exit, ambush: ([-70, 0, 70] as const).map((y) => [x, y, exit + PI] as const) });
    const stage: FleetStage = {
        world: [-440, -340, 880, 680], height, sea: plan.sea ?? MED, camps: plan.camps ?? [], north: plan.north, storm: plan.storm, dawn: plan.dawn, dusk: plan.dusk, wind: plan.wind, calm: plan.calm, part: plan.part, tide: plan.tide, forts, barriers, seat: plan.seat, seatOf: plan.seatOf, troops: plan.troops, sheds: !river, campFire: plan.campFire, skiffs: plan.skiffs, wide: plan.wide,
        rim: river ? Math.min(285, Math.max(half + 70, ...[...(plan.camps ?? []).map((c) => c[1]), ...(plan.troops ?? []).map((o) => o.y), plan.seat?.[1] ?? 0].map((y) => Math.abs(y) + 30))) : undefined,
        attacker: side(plan.att, a, 0, 335, year === undefined ? undefined : fleetOf('attacker').front), defender: side(plan.def, d, PI, -335, year === undefined ? undefined : fleetOf('defender').front),
    };
    return { stage, counts: { attacker: a.length, defender: d.length }, encounter };
}
