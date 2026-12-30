/**
 * 战术关隘（险要里 branch＝险要关隘 的那些）：一座顺着谷道拉长的长方形关城，两侧靠山或临水，大路穿城而过。
 * 要塞（branch＝堡垒要塞）、漠北毡帐大营、晋级赛两座大营不走这里，仍按各自的排版。
 *
 * 🔴 [2026-12-29 主人「目前战术模式中的险要，还是采用要塞的方正模式，关隘一般都是矩形模式」→「请设计」]
 *   · 朝向、临水那一侧用战略图同一份登记（PAINTED_PASS_LOOK，出处见 tools/topdown-cities/pass-look.mts），两边对得上；
 *   · 城墙素材只有两条斜向，朝向取最接近的一条：a＝左上—右下，b＝右上—左下。
 */
import { CITIES_V2 } from '../data/cities_v2';
import { PAINTED_PASS_LOOK } from '../data/paintedCitiesManifest.generated';

export interface PassGate {
    /** 谷道、大街走哪条等轴 */
    axis: 'a' | 'b';
    /** 横着谷道看，哪一侧临水（另一条轴的正负号）；0＝两侧都是山 */
    waterSide: -1 | 0 | 1;
    /** 临的是海（水一直到天边），否则是大河 */
    sea: boolean;
    /** 戈壁、平川上的关：两侧只有低岗，靠长城往外接 */
    low: boolean;
}

/** 关城半长、半宽（格）：前后关墙在 ±27.5，两侧墙在 ±15.5；瓮城内墙在 ±18.5 */
export const GATE_SEG = { along: 25, cross: 13, inner: 16 } as const;
export const GATE_HALF = { along: GATE_SEG.along + 2.5, cross: GATE_SEG.cross + 2.5, inner: GATE_SEG.inner + 2.5 } as const;

const SEA = new Set(['city_shanhaiguan', 'city_chijianguan', 'city_daerban']);
/** 汉塞：玉门关、阳关、肩水金关都在戈壁和河滩上，没有大山 */
const LOW = new Set(['city_yumenguan', 'city_yangguan', 'city_jianshuijinguan']);
const GATE_IDS: ReadonlySet<string> = new Set((CITIES_V2 as ReadonlyArray<{ id: string; type: string; branch?: string; buildingStyle?: string }>)
    .filter((c) => c.type === 'pass' && c.branch === '险要关隘' && c.buildingStyle !== 'MONGOL').map((c) => c.id));

/** 这座据点在战术里是不是长方形关城；不是（要塞、漠北营地、别的城型）返回 null */
export function passGateOf(cityId: string | null | undefined): PassGate | null {
    if (!cityId || !GATE_IDS.has(cityId)) return null;
    let hash = 0;
    for (let i = 0; i < cityId.length; i++) hash = (Math.imul(hash, 31) + cityId.charCodeAt(i)) >>> 0;
    const look = PAINTED_PASS_LOOK[cityId] ?? hash % 8, n = look % 8, side = Math.floor(look / 8);
    // 朝向 n 每档 22.5 度，从正东起顺时针：2 正好是 a 轴、6 正好是 b 轴；正东西、正南北离两条一样近，按据点固定取一条
    const axis = n === 0 || n === 4 ? (hash % 2 ? 'a' : 'b') : n < 4 ? 'a' : 'b';
    let waterSide: PassGate['waterSide'] = 0;
    if (side) {
        const t = n * Math.PI / 8, s = side === 2 ? 1 : -1, wx = -Math.sin(t) * s, wy = Math.cos(t) * s;
        waterSide = (axis === 'a' ? wy - wx : wx + wy) > 0 ? 1 : -1;
    }
    return { axis, waterSide, sea: SEA.has(cityId), low: LOW.has(cityId) };
}

/** 谷道方向 u、横向 v 换成等轴坐标 (a, b) */
export const gateAB = (g: PassGate, u: number, v: number): [number, number] => g.axis === 'a' ? [u, v] : [v, u];

/**
 * 谷底（临水那侧是岸边）离谷道中线多远（格）。front＝攻方来的那一头（±1）：那边是谷口，越往外越敞开，给两军留地；另一头仍是窄谷。
 * side＝横向哪一侧（±1）。ragged＝山脚的自然起伏，只加在城外。
 */
export function gateValley(u: number, front: number, ragged = 0): number {
    const out = Math.max(0, Math.abs(u) - GATE_HALF.along);
    const open = u * front > 0 ? Math.min(30, out * 1.15) : Math.min(5, out * 0.22);
    return GATE_HALF.cross + 1.1 + open + ragged * Math.min(1, out / 7);
}

type Vec = { x: number; y: number };
/** 战场上要留成平地的一块（凸多边形，顶点相对地图中心，格） */
export type GateClearing = readonly Vec[];

/** 点到凸多边形的距离（格），里面是负数 */
function polyDist(poly: GateClearing, x: number, y: number): number {
    let inside = -Infinity, out = Infinity, area = 0;
    for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; area += p.x * q.y - q.x * p.y; }
    for (let i = 0; i < poly.length; i++) {
        const p = poly[i], q = poly[(i + 1) % poly.length], ex = q.x - p.x, ey = q.y - p.y, len = Math.hypot(ex, ey) || 1;
        inside = Math.max(inside, ((x - p.x) * ey - (y - p.y) * ex) / len * Math.sign(area));
        const t = Math.max(0, Math.min(1, ((x - p.x) * ex + (y - p.y) * ey) / (len * len)));
        out = Math.min(out, Math.hypot(x - p.x - ex * t, y - p.y - ey * t));
    }
    return inside <= 0 ? inside : out;
}

/** 一座关隘的山水轮廓，x、y 是相对地图中心的格 */
export interface GateShape {
    /** 离谷底边缘几格：负数在谷底（关城、谷道、两军阵地），正数已经上山或下水 */
    edge(x: number, y: number): number;
    /** ≤0 是水面，0～1 是沙岸；没有水的关隘恒为正 */
    water(x: number, y: number): number;
    /** 往山里走了几格，0＝平地或水面 */
    hill(x: number, y: number): number;
}

/** 岸滩一格半，大河八格半宽，对岸再留一格半才起山 */
const BANK = 1.6, RIVER = 8.5;

/**
 * 山从谷底边上起，临水那侧先是岸滩和水面，大河对岸才是山，海一直到天边。
 * @param front     攻方来的那一头（谷道 u 轴的正负号）
 * @param clearings 两军阵地、营寨：山和水都让开
 */
export function gateShape(g: PassGate, front: number, clearings: readonly GateClearing[], seed: number): GateShape {
    const p = seed % 6283 / 1000, side = (x: number, y: number): number => g.axis === 'a' ? y - x : x + y;
    const edge = (x: number, y: number): number => {
        const u = g.axis === 'a' ? x + y : y - x, v = side(x, y);
        const ragged = 2.2 * Math.sin(u * 0.17 + p + (v > 0 ? 2 : 0)) + 1.3 * Math.sin(u * 0.39 + p * 2.3 + (v > 0 ? 4 : 0));
        let d = (Math.abs(v) - gateValley(u, front, ragged)) * Math.SQRT1_2;
        for (const c of clearings) d = Math.min(d, polyDist(c, x, y) - 1.5);
        return d;
    };
    const wet = (x: number, y: number): boolean => g.waterSide !== 0 && side(x, y) * g.waterSide > 0;
    const water = (x: number, y: number): number => {
        if (!wet(x, y)) return 9;
        const d = edge(x, y);
        return d < BANK ? BANK - d : g.sea ? BANK - d : Math.max(BANK - d, d - BANK - RIVER);
    };
    const hill = (x: number, y: number): number => {
        const d = edge(x, y);
        return !wet(x, y) ? Math.max(0, d) : g.sea ? 0 : Math.max(0, d - BANK - RIVER - 1.5);
    };
    return { edge, water, hill };
}
