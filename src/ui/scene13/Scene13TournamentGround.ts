import { PASS_SQUARE_RINGS } from '../../systems/cityWallShared';
import { MAX_TAC_ELEV, TAC_TILE_W, TAC_TILE_H, type Scene13GroundLayerGL } from './Scene13GroundLayerGL';

// 两座三圈三层阶梯大要塞（内加固石墙 + 中石墙/城堡建筑 + 最外圈栅栏/封建建筑）固定在左右高坡上，上下居中。
// 🔴 [2026-12-21 主人令「把出兵口放到这两个门外」「上门一批，下门一批」「出兵的顺序，位置，要随机」「要塞统一中间」]
//    出兵口只在要塞朝中场一侧外圈栅栏的上门、下门之外；每批走上门还是下门、门外落点，开局时双方各自随机抽定。
export const TOURNAMENT_FORT_X = 38 * TAC_TILE_W;
export const TOURNAMENT_FORT_Y = 0;
// 1 队（左）上门、下门外列阵基座的最近点（相对战场中心）；2 队左右镜像。
const GATE_BASES = [{ x: -2125, y: -1575 }, { x: -2125, y: 1575 }] as const;
// 随机外推上限：向中场 0~700px、离要塞 0~450px。按方阵外扩包络（纵深 1000+600、横宽 ±650）算过，整块仍在山坡脚外、不出图。
const GATE_JITTER = { x: 700, y: 450 } as const;
/** 本场双方各批出兵基座（相对战场中心），由 rollTournamentGates 开局抽定 */
export type TournamentGatePlan = { x: number; y: number }[][];
/** 开局为双方各批随机抽定走上门/下门及门外落点，相对战场中心 */
export function rollTournamentGates(waves: number, rnd: () => number = Math.random): TournamentGatePlan {
    // 🔴 [2026-12-22 主人「出兵口出的第一批，请改为都在一个方向，上就都上，下就都下。234批，随意」] 首批双方同走上门或同走下门；之后各批各自随机
    const firstGate = rnd() < 0.5 ? 0 : 1;
    return [0, 1].map((f) => Array.from({ length: Math.max(1, waves) }, (_, wave) => {
        const b = GATE_BASES[wave === 0 ? firstGate : rnd() < 0.5 ? 0 : 1];
        const x = b.x + rnd() * GATE_JITTER.x;
        return { x: f === 0 ? x : -x, y: b.y + Math.sign(b.y) * rnd() * GATE_JITTER.y };
    }));
}
/** 离最近一座要塞中心的等轴半距（格）：≤20.5 在栅栏内，≤23.5 在要塞山坡上。dx/dy 相对战场中心 */
export function tournamentFortRadius(dx: number, dy: number): number {
    return Math.abs(Math.abs(dx) - TOURNAMENT_FORT_X) / TAC_TILE_W + Math.abs(dy - TOURNAMENT_FORT_Y) / TAC_TILE_H;
}
// 交锋区：四组出兵基座外扩一整个方阵（横 ±900、纵 ±1250）的圆角矩形；中场凹凸以它的纵向中线为心。
const ARENA_X = Math.max(...GATE_BASES.map(b => -b.x)) + 900;
const ARENA_Y0 = Math.min(...GATE_BASES.map(b => b.y)) - 1250;
const ARENA_Y1 = Math.max(...GATE_BASES.map(b => b.y)) + 1250;
const ARENA_CY = (ARENA_Y0 + ARENA_Y1) / 2;
// 三圈等轴半距严格对应：内圈 seg=6 (r=8.5)、中圈 seg=12 (r=14.5)、最外栅栏 seg=18 (r=20.5)。
// 高程顶点落在整数格 r 上：每圈墙横跨一对同高整数顶点（[8,9]=9、[14,15]=6、[20,21]=3），
// 中层建筑（r∈[10.5,13.5]）与下层建筑（r∈[16.5,19.5]）均 100% 坐落在纯平阶梯台面上。
const TIER1_TOP = PASS_SQUARE_RINGS.inner.segI + 3;   // 9 格：最上层内城与加固石墙顶台（9 级）
const TIER2_TOP = PASS_SQUARE_RINGS.inner.segI + 9;   // 15 格：中层城堡时代建筑与石墙台地（6 级）
const TIER3_TOP = PASS_SQUARE_RINGS.inner.segI + 15;  // 21 格：最下层封建时代建筑与栅栏台地（3 级）
const FORT_SLOPE = 2.5;                               // 21→23.5 格：山脚外坡（平滑融入周围高地）
// 🔴 [2026-12-23 主人「要塞改为 9、6、3 三级台」] 每道墙内外都差 3 级，墙外是平地：
//    山脚到 25 格压到 0 级，25→32 格接回原来的山丘。
const FORT_APRON_END = 25;
const FORT_APRON_BLEND = 7;

/**
 * 要塞建筑脚下垫地的范围：等轴格，相对圈心，a 朝右下、b 朝左下；fa、fb 是占地格数。出了栅栏返回 null。
 * 🔴 [2026-12-25 主人「城门口有一个道路铺垫，这个不要放这里，因为这里是山坡」]
 *    只比占地宽出 0.8 格，且不出本层台面：不爬坡、不压墙；门边民居离门道 4 格，伸不到门口。
 */
export function fortPadRect(a: number, b: number, fa: number, fb: number): [a0: number, a1: number, b0: number, b1: number] | null {
    const r = Math.max(Math.abs(a), Math.abs(b));
    const tier = r < TIER1_TOP - 0.5 ? 0 : r < TIER2_TOP - 0.5 ? 1 : r < TIER3_TOP - 0.5 ? 2 : -1;
    if (tier < 0) return null;
    const lo = tier === 0 ? 0 : (tier === 1 ? TIER1_TOP : TIER2_TOP) + 1;      // 上一层坡脚
    const hi = [TIER1_TOP, TIER2_TOP, TIER3_TOP][tier] - 1;                    // 本层墙根
    const span = (c: number, size: number, inner: boolean): [number, number] => {
        let c0 = Math.max(c - size / 2 - 0.8, -hi), c1 = Math.min(c + size / 2 + 0.8, hi);
        if (inner) { if (c > 0) c0 = Math.max(c0, lo); else c1 = Math.min(c1, -lo); }
        return [c0, c1];
    };
    const aMain = Math.abs(a) >= Math.abs(b);
    return [...span(a, fa, tier > 0 && aMain), ...span(b, fb, tier > 0 && !aMain)];
}

/** 16 种公平竞赛地形：两边水面、林地、山丘一样多一样大，位置形状各不相同；全场随机铺设大小高地与丘陵 */
export type TournamentTerrainKind =
    | 'central_hill'     // 中央争霸丘
    | 'twin_peaks'       // 南北双峰峡谷
    | 'basin_valley'     // 四面缓坡盆地
    | 'diagonal_ridges'  // 斜向双岭
    | 'rolling_hills'    // 连绵凹凸丘群
    | 'opposed_slopes'   // 双翼斜坡对峙
    | 'ford_river'       // 双桥浅河渡口
    | 'forest_islands'   // 林岛迷阵
    | 'central_lake'     // 中央镜湖
    | 'triple_gorge'     // 三道隘口高岭
    // 🔴 [2026-12-22 主人「地图一定要多样性，多学习DE的地图」] 以下六种照 DE 随机图的布局
    | 'four_lakes'       // 四湖（FourLakes）
    | 'black_forest'     // 黑森林（Black_Forest）
    | 'twin_rivers'      // 双河夹洲（Rivers）
    | 'marsh_pools'      // 沼泽浅塘（Bogland）
    | 'crater'           // 环形山口（Crater）
    | 'oasis';           // 绿洲（Oasis）

/** only：wet＝沙漠裸岩区不出，arid＝只在沙漠裸岩区出 */
export const TOURNAMENT_TERRAIN_LIST: readonly { kind: TournamentTerrainKind; label: string; only?: 'wet' | 'arid' }[] = [
    { kind: 'central_hill', label: '中央争霸丘' },
    { kind: 'twin_peaks', label: '南北双峰峡谷' },
    { kind: 'basin_valley', label: '四面缓坡盆地' },
    { kind: 'diagonal_ridges', label: '斜向双岭' },
    { kind: 'rolling_hills', label: '连绵凹凸丘群' },
    { kind: 'opposed_slopes', label: '双翼斜坡对峙' },
    { kind: 'ford_river', label: '双桥浅河渡口' },
    { kind: 'forest_islands', label: '林岛迷阵' },
    { kind: 'central_lake', label: '中央镜湖' },
    { kind: 'triple_gorge', label: '三道隘口高岭' },
    { kind: 'four_lakes', label: '四湖', only: 'wet' },
    { kind: 'black_forest', label: '黑森林', only: 'wet' },
    { kind: 'twin_rivers', label: '双河夹洲', only: 'wet' },
    { kind: 'marsh_pools', label: '沼泽浅塘', only: 'wet' },
    { kind: 'crater', label: '环形山口' },
    { kind: 'oasis', label: '绿洲', only: 'arid' },
];

export interface TournamentGroundOptions {
    seed?: string;
    /** 当地森林覆盖度（0~1，来自 forestCoverAt + 气候判断）：驱动四周森林宽度与侧翼小林团数量 */
    forestCover?: number;
    /** 沙漠/裸岩等天然少树区不在四周强铺密林，仅保留当地绿洲与沙漠灌石 */
    allowBorderForest?: boolean;
}

/** 在原野战图上塑形竞赛战场：三层大要塞 + 特定主地标 + 全场随机大小高地丘陵（16 种公平竞赛图）+ 四周森林带。 */
export type TournamentArenaEdgeFn = ((dx: number, dy: number) => number) & {
    kind: TournamentTerrainKind;
    /** 每格的浅滩程度（0～255）：能蹚过的浅水，铺湿砾石、涉水按渡口减速 */
    fords: Uint8Array;
};

/** 一座山丘／一口塘／一片林：中心、长短半径、朝向；amp 高度级数，flatR 平顶占比（只有山丘用） */
interface Blob {
    x: number;
    y: number;
    rx: number;
    ry: number;
    cos: number;
    sin: number;
    amp: number;
    flatR: number;
}
type BlobSize = Pick<Blob, 'rx' | 'ry'> & Partial<Pick<Blob, 'amp' | 'flatR'>>;
/** 画面把南北压扁，量距离、转朝向时先还原 */
const Y_STRETCH = 1.55;
/** 浅滩、浅塘的水位：高过 0.45 才画得出水，低于 0.56 不算深水 */
const SHALLOW_WATER = 0.56;
/** 各布局的水面格数（一格 96×48），开局上下浮动一成 */
const WATER_CELLS: Partial<Record<TournamentTerrainKind, number>> = {
    ford_river: 1020, twin_rivers: 640, opposed_slopes: 560, four_lakes: 360, marsh_pools: 350, central_lake: 260, basin_valley: 125, oasis: 92, rolling_hills: 80,
};
/** 水位高过这个的格子整格压平，见下面 waterVert；0.45 才画得出水，低于 0.2 只剩一点湿沙 */
const WET_EDGE = 0.2;
/** 山坡最陡每格升几级 */
const MAX_RISE = 2.4;
/** 深水段的水位（越高越深）；沼泽全是浅塘，不在表里 */
const DEEP_WATER: Partial<Record<TournamentTerrainKind, number>> = {
    ford_river: 0.92, twin_rivers: 0.90, opposed_slopes: 0.76, four_lakes: 0.90, central_lake: 0.92, basin_valley: 0.72, oasis: 0.90, rolling_hills: 0.62,
};
/** 各布局的中场林地：格数、最密处、林缘宽窄 */
const FOREST_PLAN: Partial<Record<TournamentTerrainKind, readonly [cells: number, cap: number, soft: number]>> = {
    forest_islands: [830, 0.92, 0.34], central_hill: [160, 0.86, 0.36], twin_peaks: [270, 0.88, 0.34], diagonal_ridges: [290, 0.86, 0.32],
    rolling_hills: [470, 0.84, 0.34], black_forest: [1750, 0.94, 0.50], oasis: [245, 0.92, 0.50],
};

export function prepareTournamentGround(
    gl: Scene13GroundLayerGL,
    opts: TournamentGroundOptions = {},
): TournamentArenaEdgeFn {
    // 确定性种子 PRNG
    const seedStr = opts.seed || 'tournament_default';
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seedStr.length; i++) h = Math.imul(h ^ seedStr.charCodeAt(i), 16777619) >>> 0;
    const rnd = () => {
        h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
        return h / 4294967296;
    };
    /** ±span 之间随机 */
    const jitter = (span: number) => (rnd() - 0.5) * 2 * span;

    const forcedKind = typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('tourTerrain') as TournamentTerrainKind | null
        : null;
    const kinds = TOURNAMENT_TERRAIN_LIST.filter(t => !t.only || (t.only === 'arid') === (opts.allowBorderForest === false));
    const pick = (forcedKind && TOURNAMENT_TERRAIN_LIST.find(t => t.kind === forcedKind))
        || kinds[Math.floor(rnd() * kinds.length)];
    const kind = pick.kind;
    const ph1 = rnd() * Math.PI * 2, ph2 = rnd() * Math.PI * 2, ph3 = rnd() * Math.PI * 2;
    const signFlip = rnd() < 0.5 ? 1 : -1;

    const { N, field, elev, forest, water } = gl.editorBuffers();
    const V = N + 1;
    const vx = (vi: number) => (vi % V - N / 2) * TAC_TILE_W, vy = (vi: number) => (Math.floor(vi / V) - N / 2) * TAC_TILE_H;
    const allowForest = opts.allowBorderForest !== false;
    const fCover = Math.max(0, Math.min(1, opts.forestCover ?? (allowForest ? 0.65 : 0.08)));

    const fade = (t: number) => {
        const a = Math.min(1, Math.max(0, t));
        return a * a * (3 - 2 * a);
    };
    const gauss = (dx: number, dy: number, rx: number, ry: number) =>
        Math.exp(-((dx * dx) / (2 * rx * rx) + (dy * dy) / (2 * ry * ry)));
    /** DE 风格平顶高台剖面：r <= flatR 满高平顶，r ∈ [flatR, flatR + slopeW] 利落斜坡 */
    const plateau = (dx: number, dy: number, rx: number, ry: number, flatR: number, slopeW: number) => {
        const r = Math.hypot(dx / rx, dy / ry);
        return 1 - fade((r - flatR) / slopeW);
    };

    // 交锋区圆角矩形的有符号距离（区内为负）
    const CORNER_R = 240;
    const fieldEdge = (x: number, y: number) => {
        const ax = Math.abs(x) - ARENA_X, ay = Math.max(ARENA_Y0 - y, y - ARENA_Y1);
        return ax > 0 || ay > 0
            ? Math.hypot(Math.max(0, ax), Math.max(0, ay)) - CORNER_R
            : Math.max(ax, ay) - CORNER_R;
    };
    const fortRadius = tournamentFortRadius;
    const fortEdge = (x: number, y: number) => fortRadius(x, y) - TIER3_TOP;
    /** 离最近一处出兵口落点范围多远 */
    const gateDistance = (x: number, y: number): number => {
        const ax = Math.abs(x);
        return Math.min(...GATE_BASES.map((b) => {
            const ex = Math.max(-b.x - GATE_JITTER.x - ax, ax - -b.x, 0);
            const yFar = b.y + Math.sign(b.y) * GATE_JITTER.y;
            return Math.hypot(ex, Math.max(Math.min(b.y, yFar) - y, y - Math.max(b.y, yFar), 0));
        }));
    };
    // 出兵口净空：上门/下门随机落点所在矩形外扩 680px 内不放水体、密林
    const nearGateSpawn = (x: number, y: number): boolean => gateDistance(x, y) < 680;
    /** 1＝不许放水、放林（要塞脚下、出兵口净空），往外渐渐到 0；水林贴着它会自己绕圆，不会被一刀切齐 */
    const keepOut = (x: number, y: number, reach: number): number =>
        1 - Math.min(fade((gateDistance(x, y) - 670) / (110 * reach)), fade((fortRadius(x, y) - TIER3_TOP - FORT_SLOPE - 0.5) / reach));

    // 🔴 [2026-12-25 主人问「每个河床，湖泊是镜像的吗？还有尖角？这些都不真实吧」→「请改」]
    //    河湖、山丘、中场树林不再左右镜像。公平改靠「两边一样多、一样大」：山丘、塘、林岛两边同一套大小，位置朝向各自随机；
    //    河湖和林地再由 shoreline 把左右两半的面积调平。出兵口都走得通，自检 tools/check-tournament-ground-mix.mts。
    // 低频起伏（−1～1）：格点随机、平滑插值，左右上下都不重复
    const lattice = Float32Array.from({ length: 2048 }, () => rnd() * 2 - 1);
    const wander = (x: number, y: number, salt: number): number => {
        const X = Math.floor(x), Y = Math.floor(y), u = fade(x - X), v = fade(y - Y);
        const at = (a: number, b: number) => lattice[(a * 127 + b * 311 + salt * 701) & 2047];
        return (at(X, Y) * (1 - u) + at(X + 1, Y) * u) * (1 - v) + (at(X, Y + 1) * (1 - u) + at(X + 1, Y + 1) * u) * v;
    };
    // 地标、河湖、林地都在这张揉弯了的坐标上画，圆的不圆、直的不直
    const bentX = new Float32Array(V * V), bentY = new Float32Array(V * V);
    for (let vi = 0; vi < V * V; vi++) {
        const x = vx(vi), y = vy(vi);
        bentX[vi] = x + 150 * wander(x / 700, y / 450, 1) + 42 * wander(x / 290, y / 190, 2);
        bentY[vi] = y + 95 * wander(x / 700, y / 450, 3) + 27 * wander(x / 290, y / 190, 4);
    }

    const blob = (x: number, y: number, size: BlobSize): Blob => {
        const turn = rnd() * Math.PI, stretch = 0.82 + rnd() * 0.42;
        return { amp: 1, flatR: 0.3, ...size, x, y, rx: size.rx * stretch, ry: size.ry / stretch, cos: Math.cos(turn), sin: Math.sin(turn) };
    };
    /** 离中心几个半径（1＝边上） */
    const blobR = (b: Blob, x: number, y: number): number => {
        const dx = x - b.x, dy = (y - b.y) * Y_STRETCH;
        return Math.hypot((dx * b.cos + dy * b.sin) / b.rx, (dy * b.cos - dx * b.sin) / (b.ry * Y_STRETCH));
    };
    /** 中心 1、边上 0.5，往外渐隐；几团相加会自己融成一片，接缝处不出尖角 */
    const swell = (b: Blob, x: number, y: number): number => {
        const r = blobR(b, x, y);
        return r > 3 ? 0 : Math.exp(-0.693 * r * r);
    };
    /** 同一套大小，两边各撒一份：位置和朝向各自随机，彼此隔开，可用范围由 ok 定 */
    const scatter = (sizes: readonly BlobSize[], x0: number, x1: number, yMax: number, tries: number, ok: (x: number, y: number) => boolean): Blob[] => {
        const out: Blob[] = [];
        for (const size of sizes) for (const side of signFlip > 0 ? [-1, 1] : [1, -1]) {
            let best: [number, number] | null = null, bestGap = -1;
            for (let k = 0, left = tries; left > 0 && k < tries * 12; k++) {
                const x = side * (x0 + rnd() * (x1 - x0)), y = jitter(yMax);
                if (!ok(x, y)) continue;
                left--;
                let gap = 9;
                for (const o of out) gap = Math.min(gap, Math.hypot(x - o.x, (y - o.y) * Y_STRETCH) / (size.rx + o.rx));
                if (gap > bestGap) { bestGap = gap; best = [x, y]; }
            }
            if (best) out.push(blob(best[0], best[1], size));
        }
        return out;
    };
    const anywhere = (x: number, y: number) => fortRadius(x, y) > TIER3_TOP - 4;
    const clearOfGates = (x: number, y: number) => keepOut(x, y, 1.6) < 0.05;

    // 🔴 [2026-12-21 主人令「太高的高地数量少一点，把高地的高度分布设计为金字塔模式，高的少，低的多」]
    //    全场 72 座随机高地丘陵（每边 36 座）严格按金字塔分布（2 : 6 : 10 : 18）：
    //    顶层高台 5.5%（7.5～9.8 级）、中层山丘 16.7%（4.8～6.8 级）、中低坡丘 27.8%（3.0～4.6 级）、底层浅丘 50%（1.8～3.0 级）。
    const hillSizes = ([
        [2, 7.5, 2.3, 420, 220, 270, 150, 0.34, 0.14],
        [6, 4.8, 2.0, 320, 180, 215, 125, 0.30, 0.16],
        [10, 3.0, 1.6, 230, 140, 155, 100, 0.25, 0.16],
        [18, 1.8, 1.2, 170, 115, 115, 80, 0.20, 0.16],
    ] as const).flatMap(([count, amp, ampVar, rx, rxVar, ry, ryVar, flat, flatVar]) => Array.from({ length: count }, () => ({
        amp: amp + rnd() * ampVar, rx: rx + rnd() * rxVar, ry: ry + rnd() * ryVar, flatR: flat + rnd() * flatVar,
    })));
    const ambientHills = scatter(hillSizes, 120, 2650, 2200, 5, anywhere);
    // 连绵丘群的核心大丘（每边 6 座，按金字塔分布：1 高 / 2 中 / 3 低）
    const bigHills = kind !== 'rolling_hills' ? [] : scatter(Array.from({ length: 6 }, (_, idx) => ({
        amp: idx === 0 ? 10.5 + rnd() * 1.5 : idx < 3 ? 6.5 + rnd() * 2.0 : 3.8 + rnd() * 2.0,
        rx: 520 + rnd() * 280, ry: 360 + rnd() * 220, flatR: 0.32,
    })), 300, 2500, 2000, 8, anywhere);
    // 林岛迷阵：每边 6 座高台林岛，留出清晰的穿林通道与出兵口净空
    const islands = kind !== 'forest_islands' ? [] : scatter(Array.from({ length: 6 }, () => ({
        rx: 340 + rnd() * 90, ry: 248 + rnd() * 70, flatR: 0.34,
    })), 330, 1750, 1950, 14, (x, y) => gateDistance(x, y) > 820 && fortRadius(x, y) > TIER3_TOP + 5);
    console.info(`[Scene13WarLayer] 🏟 晋级赛竞赛地形：${pick.label}（${kind}）+ 全场 ${ambientHills.length} 座随机高地丘陵`);

    /** 定边线：raw 高过门槛的算水（或林），总共 want 格，交锋区里左右两半一样多。返回 x 处的门槛 */
    const shoreline = (raw: Float32Array, want: number): ((x: number) => number) => {
        const tilt = (x: number) => Math.tanh(x / 280);
        let base = 0.5, lean = 0;
        for (let round = 0; round < 3; round++) {
            const sorted = raw.map((v, vi) => v - lean * tilt(vx(vi))).sort();
            base = Math.max(0.12, sorted[sorted.length - Math.round(want)]);
            let lo = -0.5, hi = 0.5;
            for (let k = 0; k < 14; k++) {
                lean = (lo + hi) / 2;
                let more = 0;   // 左边多出几格
                for (let vi = 0; vi < raw.length; vi++) {
                    const x = vx(vi);
                    if (x && Math.abs(vy(vi)) < 2400 && raw[vi] >= base + lean * tilt(x)) more -= Math.sign(x);
                }
                if (more > 0) hi = lean; else lo = lean;   // lean 越大，右边门槛越高、水越少
            }
        }
        return (x) => base + lean * tilt(x);
    };
    /** 抹匀：把一格一格的边磨圆 */
    const soften = (src: Float32Array, passes: number): Float32Array => {
        let a: Float32Array = src;
        for (let p = 0; p < passes; p++) {
            const b = a.slice();
            for (let j = 1; j < N; j++) for (let i = 1; i < N; i++) {
                const c = j * V + i;
                b[c] = (4 * a[c] + 2 * (a[c - 1] + a[c + 1] + a[c - V] + a[c + V]) + a[c - V - 1] + a[c - V + 1] + a[c + V - 1] + a[c + V + 1]) / 16;
            }
            a = b;
        }
        return a;
    };

    /** 从低处往外最多每格升 rise：八方带马步量距离，接近正圆，不会顺着格子出直线。keep 里的点不动 */
    const spread = (h: Float32Array, rise: number, keep?: Uint8Array): void => {
        const steps = [[1, 0, 1], [0, 1, 1], [1, 1, Math.SQRT2], [-1, 1, Math.SQRT2], [2, 1, Math.sqrt(5)], [-2, 1, Math.sqrt(5)], [1, 2, Math.sqrt(5)], [-1, 2, Math.sqrt(5)]];
        for (const dir of [-1, 1]) for (let n = 0; n < V * V; n++) {
            const c = dir < 0 ? n : V * V - 1 - n, i = c % V, j = (c - i) / V;
            if (keep?.[c]) continue;
            for (const [a, b, len] of steps) {
                const x = i + dir * a, y = j + dir * b;
                if (x >= 0 && x < V && y >= 0 && y < V) h[c] = Math.min(h[c], h[y * V + x] + rise * len);
            }
        }
    };

    // ── 河湖 ──
    /** 一口湖：主体加几个大小不一的湾，四面都不一样（2026-12-21 主人令「湖也太圆了，不真实」） */
    const lake = (x: number, y: number, rx: number, ry: number, coves: number): Blob[] => {
        const turn = rnd() * Math.PI * 2;
        return [blob(x, y, { rx: rx * 0.66, ry: ry * 0.66 }), ...Array.from({ length: coves }, (_, k) => {
            const ang = turn + (k * Math.PI * 2) / coves + jitter(0.55), far = 0.74 + rnd() * 0.38, size = 0.36 + rnd() * 0.22;
            return blob(x + Math.cos(ang) * rx * far, y + Math.sin(ang) * ry * far, { rx: rx * size, ry: ry * size });
        })];
    };
    /** 露不出水面的小坑填平，免得留下一块干沙。返回填没填 */
    const dropDry = (fill: Float32Array, raw: Float32Array): boolean => {
        let dropped = false;
        const seen = new Uint8Array(fill.length);
        for (let s = 0; s < fill.length; s++) {
            if (seen[s] || fill[s] < 0.05) continue;
            const pit = [s];
            seen[s] = 1;
            let cells = 0;
            for (let k = 0; k < pit.length; k++) {
                if (fill[pit[k]] >= 0.6) cells++;
                for (const n of [pit[k] - 1, pit[k] + 1, pit[k] - V, pit[k] + V]) if (n >= 0 && n < fill.length && !seen[n] && fill[n] >= 0.05) { seen[n] = 1; pit.push(n); }
            }
            if (cells >= 7) continue;
            dropped = true;
            for (const c of pit) raw[c] = 0;
        }
        return dropped;
    };
    /** 蜿蜒的河：中线随 y 摆动，左右摆幅抵平；两头收进出兵口之间 */
    const meander = (a: number, ka: number, b: number, kb: number): ((y: number) => number) => {
        const p = jitter(0.7), q = rnd() * Math.PI * 2;
        const raw = (y: number) => signFlip * (a * Math.sin(y * ka + p) + b * Math.sin(y * kb + q)) * (1 - 0.5 * fade((Math.abs(y) - 350) / 750));
        let mean = 0;
        for (let k = -20; k <= 20; k++) mean += raw(k * 130) / 41;
        return (y) => raw(y) - mean;
    };
    /** 离河中线多远（中线斜着走时按垂直距离算，河面不会忽宽忽窄） */
    const offRiver = (course: (y: number) => number, x: number, y: number): number =>
        Math.abs(x - course(y)) / Math.hypot(1, (course(y + 60) - course(y - 60)) / 120);
    const riverX = kind === 'ford_river' ? meander(400, 0.00145, 110, 0.0031) : meander(360, 0.0016, 100, 0.0034);
    const fordY = jitter(150);   // 单条河的渡口在中段，略偏上或偏下
    // 中段夹出宽洲，到出兵口那一段收窄，免得河被出兵口净空切断
    const twinX = (side: number, y: number) => {
        const ends = fade((Math.abs(y) - 700) / 500);
        return side * (455 - 85 * ends) + (115 * wander(y / 640, side * 7, 6) + 28 * wander(y / 300, side * 7, 7)) * (1 - 0.4 * ends);
    };
    const twinFords = [-1, 1].map(() => [-1080, 0, 1080].map((y) => y + jitter(330)));
    const pools: Blob[] = kind === 'central_lake' ? lake(jitter(60), jitter(45), 690, 445, 5)
        : kind === 'basin_valley' ? lake(jitter(50), jitter(35), 490, 315, 4)
        : kind === 'oasis' ? lake(jitter(45), jitter(35), 400, 260, 4)
        : kind === 'four_lakes' ? scatter([[455, 268], [525, 302]].map(([rx, ry]) => ({ rx, ry })), 560, 1000, 960, 14, (x, y) => clearOfGates(x, y) && Math.abs(y) > 470).flatMap((b) => lake(b.x, b.y, b.rx, b.ry, 3))
        : kind === 'rolling_hills' ? scatter([[250, 165], [215, 140]].map(([rx, ry]) => ({ rx, ry })), 260, 1300, 900, 10, clearOfGates).flatMap((b) => lake(b.x, b.y, b.rx, b.ry, 2))
        : kind === 'marsh_pools' ? scatter(Array.from({ length: 7 }, () => ({ rx: 215 + rnd() * 140, ry: 125 + rnd() * 62 })), 170, 1250, 1750, 9, clearOfGates)
        : [];
    /** 水势：0.5 上下是岸，越往水心越高 */
    const waterRaw = (vi: number): number => {
        const x = bentX[vi], y = bentY[vi], y0 = vy(vi);
        switch (kind) {
            case 'ford_river': // 🔴 [2026-12-21 主人令「中间改为浅滩」] 宽广河面，南北两段深水，正中一段能蹚过
                return 1 - 0.5 * offRiver(riverX, x, y0) / (430 * (1 + 0.17 * wander(y0 / 520, 0, 5)) * (1 - 0.18 * fade((Math.abs(y0) - 800) / 400)));
            case 'opposed_slopes':
                return 1 - 0.5 * offRiver(riverX, x, y0) / (270 * (1 + 0.20 * wander(y0 / 420, 0, 5)));
            case 'twin_rivers': // 左右两条河夹出低平的中洲，各留三处浅滩
                return 1 - 0.5 * Math.min(...[-1, 1].map((side) =>
                    offRiver((v) => twinX(side, v), (x + vx(vi)) / 2, y0) / (155 * (1 + 0.16 * wander(y0 / 380, side * 7, 5)))));
            default:
                return Math.min(1.2, pools.reduce((s, b) => s + swell(b, x, y), 0));
        }
    };
    /** 0＝蹚得过的浅水，1＝深水 */
    const depthAt = (x: number, y: number): number => {
        switch (kind) {
            case 'marsh_pools': return 0;
            case 'ford_river': return fade((Math.abs(y - fordY - 90 * wander(x / 420, 0, 8)) - 460) / 220);
            case 'opposed_slopes': return fade((Math.abs(y - fordY - 50 * wander(x / 300, 0, 8)) - 230) / 150);
            case 'twin_rivers': return fade((Math.min(...twinFords[x < 0 ? 0 : 1].map((f) => Math.abs(y - f))) - 210) / 160);
            default: return 1;
        }
    };
    const wet = new Float32Array(V * V);        // 每个格角的水位
    const fords = new Uint8Array(N * N);
    const shoreGap = new Float32Array(V * V).fill(99);   // 离水边几格（按圆滑的岸线量）
    const wantWater = WATER_CELLS[kind];
    if (wantWater) {
        const want = wantWater * (0.9 + rnd() * 0.2), soft = pools.length ? 0.2 : 0.12;
        const cut = (raw: Float32Array): Float32Array => {
            const shore = shoreline(raw, want);
            return raw.map((v, vi) => fade((v - shore(vx(vi))) / (2 * soft) + 0.5));
        };
        let fill = cut(soften(Float32Array.from(wet, (_, vi) => waterRaw(vi) - 1.8 * keepOut(vx(vi), vy(vi), 1.6)), 1));
        // 湖塘的湾口会收成尖：摊开了重新定一次边线，尖的磨圆，水面大小不变
        if (pools.length) {
            const round = soften(fill, kind.startsWith('central') || kind === 'basin_valley' || kind === 'oasis' ? 4 : 6);
            for (let k = 0; k < 3; k++) {
                fill = cut(round);
                if (!dropDry(fill, round)) break;   // 填掉一口，水面要重新匀给别的塘，两边才一样多
            }
        }
        fill = soften(fill, 1);
        for (let vi = 0; vi < V * V; vi++) {
            // 岸线落在 fill＝0.5（水位 0.45），浅处深处岸都在同一条线上
            const cap = SHALLOW_WATER + ((DEEP_WATER[kind] ?? SHALLOW_WATER) - SHALLOW_WATER) * depthAt(vx(vi), vy(vi));
            wet[vi] = fill[vi] < 0.5 ? 0.9 * fill[vi] : 0.45 + (cap - 0.45) * fade(fill[vi] * 3 - 1.5);
        }
        // 🔴 [2026-12-25 主人「两边的山体坡度，是直线。请优化」] 水边坡地按离圆滑岸线的真实距离落下来，不按格子
        for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
            const vi = j * V + i, gap = (step: number, inside: boolean): number =>
                inside && wet[vi + step] > WET_EDGE ? (WET_EDGE - wet[vi]) / (wet[vi + step] - wet[vi]) : 99;
            if (wet[vi] > WET_EDGE) { shoreGap[vi] = 0; continue; }
            const dx = Math.min(gap(-1, i > 0), gap(1, i < N)), dy = Math.min(gap(-V, j > 0), gap(V, j < N));
            shoreGap[vi] = dx > 9 || dy > 9 ? Math.min(dx, dy) : (dx * dy) / (Math.hypot(dx, dy) || 1);
        }
        spread(shoreGap, 1);
        shoreGap.set(soften(shoreGap, 2));
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
            let near = 0;
            for (let b = Math.max(0, j - 1); b <= j + 1; b++) for (let a = Math.max(0, i - 1); a <= i + 1; a++) near = Math.max(near, wet[b * V + a]);
            if (near >= 0.4) fords[j * N + i] = Math.round(255 * (1 - depthAt((i - N / 2) * TAC_TILE_W, (j - N / 2) * TAC_TILE_H)));
        }
    }

    // ── 主地标 ──
    // 两座对着的地标（双峰、湖岸岭）一上一下，往两边各错开一点
    const lean = signFlip * (70 + rnd() * 170), pairX = [lean, -lean * (0.6 + rnd() * 0.5)], pairY = [-1, 1].map(() => jitter(80));
    // 斜向双岭：两边各一条，长短高矮一样，走向各自随机
    const ridges = kind !== 'diagonal_ridges' ? [] : [-1, 1].map((side) => {
        const turn = signFlip * (0.72 + jitter(0.2)) + (rnd() < 0.35 ? Math.PI / 2 : 0);
        return { ...blob(side * (640 + rnd() * 220), jitter(420), { rx: 1, ry: 1 }), rx: 1330, ry: 370, cos: Math.cos(turn), sin: Math.sin(turn) };
    });
    const ridgeAt = (x: number, y: number) => ridges.reduce((s, b) => Math.max(s, 1 - fade((blobR(b, x, y) - 0.34) / 0.85)), 0);
    // 对峙双坡、河岸高地：两边一样大，上下错开
    const sideY = [-1, 1].map(() => jitter(300));
    const passes = [-920, 0, 920].map((y) => y + jitter(100));                                     // 三道隘口
    const gaps = { w: jitter(170), e: jitter(170), n: jitter(240), s: jitter(240) };              // 山口四个缺口
    const craterGap = (x: number, y: number): number => Math.max(
        Math.exp(-(((y - gaps.w - (gaps.e - gaps.w) * fade(x / 900 + 0.5)) / 220) ** 2)),
        Math.exp(-(((x - gaps.n - (gaps.s - gaps.n) * fade(y / 600 + 0.5)) / 300) ** 2)));
    // 山脚疏林（每边两片）；绿洲湖外几丛树（每边三片），疏密不一、当中留口
    const groves = kind === 'central_hill'
        ? scatter([{ rx: 285, ry: 205 }, { rx: 285, ry: 205 }], 1150, 1650, 1000, 10, (x, y) => clearOfGates(x, y) && Math.hypot(x / 980, y / 640) > 1.25)
        : kind === 'oasis'
            ? scatter([{ rx: 360, ry: 200 }, { rx: 300, ry: 185 }, { rx: 235, ry: 160 }], 90, 1050, 660, 14, (x, y) => Math.abs(Math.hypot(x / 980, y / 640) - 0.93) < 0.09)
            : [];

    // ── 中场林地 ──
    const laneBase = [-900, 0, 900].map((y) => y + jitter(50));
    const forestRaw = (vi: number): number => {
        const x = bentX[vi], y = bentY[vi], x0 = vx(vi), y0 = vy(vi);
        switch (kind) {
            case 'forest_islands': return islands.reduce((s, b) => Math.max(s, swell(b, x, y)), 0);
            case 'central_hill':
            case 'oasis': return groves.reduce((s, b) => Math.max(s, swell(b, x, y)), 0);
            case 'twin_peaks': return Math.max(...[-1, 1].map((s, k) => gauss(x - pairX[k], y - s * 1120 - pairY[k], 560, 320)));
            case 'diagonal_ridges': return ridgeAt(x, y);
            case 'rolling_hills': return bigHills.reduce((s, b) => Math.max(s, swell(b, x, y)), 0);
            case 'black_forest': {
                // 中场密林，只留上中下三条林间道和正中一片空地
                const ragged = 70 * wander(x0 / 360, y0 / 230, 11) + 35 * wander(x0 / 230, y0 / 150, 12);
                const lane = Math.min(...laneBase.map((l, k) => Math.abs(y0 - l - 130 * wander(x0 / 640, k * 5, 13) - 40 * wander(x0 / 280, k * 5, 14)))) + ragged;
                const side = 1150 + 230 * wander(y0 / 620, Math.sign(x0) * 3, 15) + 90 * wander(y0 / 240, Math.sign(x0) * 3, 16);
                return (1 - fade((Math.abs(x0) - side) / 260)) * fade((lane - 180) / 130) * fade((Math.hypot(x / 640, y / 420) + ragged / 420 - 0.85) / 0.25);
            }
            default: return 0;
        }
    };
    let grove: Float32Array = new Float32Array(V * V);
    const plan = FOREST_PLAN[kind];
    if (plan && (allowForest || kind === 'oasis')) {
        const [cells, cap, soft] = plan;
        const raw = Float32Array.from(grove, (_, vi) => wet[vi] >= 0.12 ? -2 : forestRaw(vi) - 1.2 * keepOut(vx(vi), vy(vi), 1));
        const edge = shoreline(raw, cells);
        for (let vi = 0; vi < V * V; vi++) if (!nearGateSpawn(vx(vi), vy(vi))) grove[vi] = cap * fade((raw[vi] - edge(vx(vi))) / soft + 0.42);
        grove = soften(grove, 1);
    }

    // ── 高低 ──
    // 全场随机平地高地与丘陵层
    const ambientRelief = (x: number, y: number): number => {
        let hAmb = 0;
        for (const b of ambientHills) {
            if (Math.abs(x - b.x) > 1100 || b.amp <= hAmb) continue;
            hAmb = Math.max(hAmb, b.amp * (1 - fade((blobR(b, x, y) - b.flatR) / 0.55)));
        }
        // 叠加自然连绵的波状丘陵基底（最高 3 级上下的起伏），保证非主丘区也绝无死平草地
        return Math.max(hAmb, 1.45 + 1.15 * wander(x / 760, y / 480, 21) + 0.75 * wander(x / 330, y / 210, 22));
    };
    const midfieldRelief = (vi: number): number => {
        const x = bentX[vi], y = bentY[vi], y0 = vy(vi);
        const rCenter = Math.hypot(x / 1080, y / 760);
        let mainH = 0;
        switch (kind) {
            case 'central_hill': // 🔴 [2026-12-21 主人令「用最高的高地」] 顶台直达引擎最高级 MAX_TAC_ELEV（16 级，0~16 共 17 级）
                mainH = MAX_TAC_ELEV * (1 - fade((Math.hypot(x / 980, y / 640) - 0.42) / 0.96));
                break;
            case 'twin_peaks': // 🔴 [2026-12-21 主人令「南北双峰的高地太低了，请加高」] 南北双主峰直达满级（16 级）+ 宽坡底座防松弛削顶
                mainH = MAX_TAC_ELEV * Math.max(...[-1, 1].map((s, k) => plateau(x - pairX[k], y - s * 1120 - pairY[k], 1050, 580, 0.38, 0.95)));
                break;
            case 'basin_valley': {
                // 四面环山盆地：外圈底座 5.5 级并带天然山脊起伏，后续再把随机大小高地叠加其上（可达 14~16 级），绝不形成死平大台面
                const ang = Math.atan2(y, x);
                const rim = 1 + 0.20 * Math.cos(2 * ang + ph1) + 0.09 * Math.cos(3 * ang + ph3) + 0.13 * Math.cos(4 * ang + ph2);
                mainH = (5.2 + 2.2 * Math.max(0, 0.3 + 0.4 * wander(x / 620, y / 400, 23))) * fade((Math.hypot(x / (1180 * rim), y / (840 * rim)) - 0.52) / 0.88);
                break;
            }
            case 'diagonal_ridges': // 两条满级 16 级雄浑斜向主山岭
                mainH = MAX_TAC_ELEV * ridgeAt(x, y);
                break;
            case 'rolling_hills': // 核心连绵大丘
                for (const b of bigHills) mainH = Math.max(mainH, b.amp * (1 - fade((blobR(b, x, y) - b.flatR) / 0.65)));
                break;
            case 'opposed_slopes': // 左右两道大高坡，坡顶 14 级上下，隔弯曲中河对峙
                mainH = MAX_TAC_ELEV * Math.max(...[-1, 1].map((s, k) => plateau(x - s * 1340, y - sideY[k], 860, 1250, 0.34, 0.72)));
                break;
            case 'ford_river': // 随大河曲线蜿蜒的两岸高岸台地，顶上 11.5 级上下，居高临下俯瞰宽阔河面
                mainH = 12.8 * Math.max(...[-1, 1].map((s, k) => plateau(x - riverX(y0) - s * 1470, y - sideY[k], 760, 1650, 0.32, 0.72)));
                break;
            case 'forest_islands': // 林岛高台（11 级；荒漠少树区抬高为 13.5 级岩丘掩体）
                for (const b of islands) mainH = Math.max(mainH, (allowForest ? 11.0 : 13.5) * (1 - fade((blobR(b, x, y) - b.flatR) / 0.65)));
                break;
            case 'central_lake': // 湖岸南北两翼抬升为 13.5 级观湖高岭
                mainH = 13.5 * Math.max(...[-1, 1].map((s, k) => plateau(x - pairX[k], y - s * 1020 - pairY[k], 1280, 460, 0.34, 0.72)));
                break;
            case 'triple_gorge': // 中线南北贯通满级 16 级高岭，开凿中路与南北两翼共三道低平深隘口
                mainH = MAX_TAC_ELEV * plateau(x - 120 * wander(y0 / 800, 0, 24), 0, 700, 2100, 0.22, 0.78)
                    * (1 - Math.max(...passes.map((p) => 0.92 * gauss(x, y - p, 620, 245))));
                break;
            case 'four_lakes': // 四湖之间一座矮丘，正中必争
                mainH = 8.5 * plateau(x, y, 430, 250, 0.36, 0.8);
                break;
            case 'crater': // 环形山，东西南北四个缺口
                mainH = MAX_TAC_ELEV * Math.exp(-(((Math.hypot(x / 1200, y / 830) + 0.05 * wander(x / 500, y / 330, 25) - 1) / 0.23) ** 2)) * (1 - 0.96 * craterGap(x, y));
                break;
        }

        // 所有地图：除特定主高地外，全部平地叠加随机大小高地与丘陵；
        // 盆地图将随机高地直接叠加在环山底座之上，彻底杜绝外围大片平地。
        const ambH = ambientRelief(vx(vi), y0);
        let hVal = kind === 'basin_valley'
            ? mainH + ambH * (0.45 + 0.55 * fade((rCenter - 0.5) / 0.7))
            : Math.max(mainH, ambH);

        // 水体/峡谷/盆心/隘口通道按需压低，保证水面与渡口平实不悬空、通道清晰。
        // 岸边一格半到三格是平的（压平的水格都在里面），宽窄不一；再往外慢慢起坡，越走越陡，最陡 MAX_RISE
        const off = Math.max(0, shoreGap[vi] - 2.2 - 0.7 * wander(vx(vi) / 430, y0 / 280, 32)), cap = MAX_RISE * (off < 3 ? (off * off) / 6 : off - 1.5);
        hVal = hVal && cap ? hVal * cap / (hVal ** 5 + cap ** 5) ** 0.2 : 0;
        if (kind === 'twin_peaks') {
            // 平滑弯曲的自然峡谷底，拉大 0 级谷底与 16 级双峰的落差
            const gorgeR = Math.hypot(x / 1120, (y - 130 * wander(x / 900, 0, 26)) / 300);
            hVal *= 1 - 0.92 * (1 - fade((gorgeR - 0.35) / 0.95));
        } else if (kind === 'basin_valley' && rCenter < 0.55) {
            // 仅压低贴近湖泊的盆心，保留外围与盆底浅丘的起伏
            hVal *= 0.25 + 0.75 * fade((rCenter - 0.32) / 0.25);
        } else if (kind === 'crater' || kind === 'oasis') {
            // 山口内、湖林一带是洼地
            const rIn = Math.hypot(x / 1200, y / 830);
            hVal *= 0.25 + 0.75 * fade((rIn - 0.72) / 0.2);
            // 四个缺口也压低，免得随机丘陵把口子堵成坡
            if (kind === 'crater') hVal *= 1 - 0.85 * craterGap(x, y) * (1 - fade((rIn - 1.2) / 0.3));
        } else if (kind === 'marsh_pools') {
            // 沼泽地势低平
            hVal *= 0.5;
        } else if (kind === 'triple_gorge') {
            // 按三个隘口实际位置平滑开凿自然山谷通道
            hVal *= 1 - 0.90 * Math.max(...passes.map((p) => gauss(x, y - p, 540, 235)));
        }

        return Math.max(0, Math.min(MAX_TAC_ELEV, hVal));
    };
    const relief = soften(Float32Array.from(wet, (_, vi) => midfieldRelief(vi)), 1);
    for (let round = 0; round < 3; round++) {
        // 山河挤在一起会削掉一边的高地：矮的那边整体抬一点，两边高地的总量相当
        const sum = [0, 0];
        for (let vi = 0; vi < V * V; vi++) {
            const x = vx(vi), y = vy(vi);
            if (x && Math.abs(x) < 2900 && Math.abs(y) < 2400) sum[x < 0 ? 0 : 1] += relief[vi] * fade((fortRadius(x, y) - FORT_APRON_END) / FORT_APRON_BLEND);
        }
        const low = sum[0] < sum[1] ? -1 : 1, lift = Math.min(0.3, Math.max(...sum) / Math.max(1, Math.min(...sum)) - 1);
        for (let vi = 0; vi < V * V; vi++) relief[vi] = Math.min(MAX_TAC_ELEV, relief[vi] * (1 + lift * fade((low * vx(vi)) / 500)));
    }

    // 🔴 [2026-12-23 主人「太棱角了吧，改圆滑些」] 台阶的四个角磨圆：每道墙往里半格的菱形向外等距扩，角上走圆弧，直边不动，墙角仍在台面上。
    const rounded = (dx: number, dy: number, core: number): number => {
        const ax = Math.abs(dx), ay = Math.abs(dy);
        return Math.abs(ax - ay) <= core ? ax + ay : core + Math.SQRT2 * Math.hypot(Math.min(ax, ay), Math.max(ax, ay) - core);
    };
    // 三层阶梯坡高程（9 → 6 → 3 → 墙外平地 → base）：每圈防御工事与三层建筑稳立平顶台面，外麓平滑衔接中场/原野。dx/dy 离要塞中心几格
    const terraceElev = (dx: number, dy: number, base: number, ragged = 0): number => {
        const r1 = rounded(dx, dy, TIER1_TOP - 1);
        if (r1 < TIER1_TOP + 1) return 9 - 3 * fade(r1 - TIER1_TOP);
        const r2 = rounded(dx, dy, TIER2_TOP - 1);
        if (r2 < TIER2_TOP + 1) return 6 - 3 * fade(r2 - TIER2_TOP);
        const outside = base * fade((Math.abs(dx) + Math.abs(dy) - FORT_APRON_END - 3 * ragged) / (FORT_APRON_BLEND + 5 * ragged));
        return outside + (3 - outside) * (1 - fade((rounded(dx, dy, TIER3_TOP - 1) - TIER3_TOP) / FORT_SLOPE));
    };

    // 在地图四周与两翼外缘预置不规则自然林团（仿 DE SPAWN_FOREST / STRAGGLER_FOREST），两边各自随机
    const clumpCount = allowForest ? (fCover >= 0.55 ? 5 : fCover >= 0.30 ? 3 : 2) : 0;
    const flankClumps = Array.from({ length: clumpCount * 2 }, (_, idx) => {
        const row = idx >> 1, ang = (row / Math.max(1, clumpCount)) * Math.PI + jitter(0.225);
        return {
            x: (idx % 2 ? 1 : -1) * Math.abs(Math.cos(ang) * (1600 + rnd() * 2800)),
            y: (row % 2 === 0 ? 1 : -1) * Math.max(1450, Math.abs(Math.sin(ang)) * (1750 + rnd() * 720)),
            rx: 420 + rnd() * 340,
            ry: 240 + rnd() * 200,
        };
    });
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
        const x = (i - N / 2) * TAC_TILE_W, y = (j - N / 2) * TAC_TILE_H;
        const d = fieldEdge(x, y), r = fortRadius(x, y), slope = r - TIER3_TOP;
        const vi = j * (N + 1) + i;
        const old = elev[vi];
        // 交锋区（d <= 0）采用主地标 + 全场随机高地丘陵，外缘不压低丘陵高度
        const outerMix = fade((d - 64) / 620);
        const midH = relief[vi];
        const base = midH * (1 - outerMix) + Math.max(old, midH) * outerMix;
        elev[vi] = terraceElev((Math.abs(x) - TOURNAMENT_FORT_X) / TAC_TILE_W, (y - TOURNAMENT_FORT_Y) / TAC_TILE_H, base,
            0.5 + 0.5 * wander(x / 560, y / 360, 31));   // 四周的山脚参差着落到要塞跟前，不沿菱形切一刀

        if (i === N || j === N) continue;
        const k = j * N + i;
        const keep = fade(Math.min((d - 48) / 260, slope / FORT_SLOPE));
        // 🔴 [2026-12-21 主人问「为什么所有图的上面左右两边都有河」] 竞赛图水体完全由上面的河湖布局专属生成，
        //    全图清除原气候模板（theme_*_river 等）残留在左上/右上角的水体，杜绝所有图四角多出无关河道。
        const landW = wet[vi];
        water[k] = landW;
        if (field) field[4 * k] = Math.round(255 * landW);
        if (landW > 0.35) {
            if (gl.data.speed) gl.data.speed[k] = 72;
        } else if (gl.terrainSpeedAt(x, y, 0, 0) < 1) {
            gl.data.terrain[k] = 0;
            if (gl.data.speed) gl.data.speed[k] = 100;
        }
        if (keep < 1) {
            const landF = slope > FORT_SLOPE + 0.5 ? grove[vi] : 0;
            forest[k] = Math.max(forest[k] * keep, landF);
            // 绿洲林地不再是纯沙地，否则「沙地不长树」会把当地的胡杨柳全挡掉
            if (kind === 'oasis' && landF > 0.3) gl.data.terrain[k] = 0;
            if (field) {
                field[4 * k + 1] = Math.round(field[4 * k + 1] * keep);
                field[4 * k + 2] = Math.max(Math.round(field[4 * k + 2] * keep), Math.round(255 * landF));
            }
        } else if (allowForest && landW < 0.12 && d > 90 && slope > FORT_SLOPE + 0.8) {
            // 按 DE 地图分层逻辑：四角大林区 + 两翼有机林团（随当地森林覆盖度伸缩宽度）
            const edgeDist = Math.min(i, N - 1 - i, j, N - 1 - j);
            const cornerBoost = Math.hypot((i - N / 2) / (N / 2), (j - N / 2) / (N / 2));
            const noise = Math.sin(i * 0.25 + ph1) * Math.cos(j * 0.29 + ph2) * 0.55
                + Math.sin((i - j) * 0.18 + ph3) * 0.45;
            const bandW = 11 + fCover * 10; // 湿润林区 18~21 格宽，疏林草原 13~15 格宽
            let ringSignal = (1 - fade((edgeDist - 3 + noise * 5.5) / bandW)) * (0.78 + 0.22 * fCover)
                + fade((cornerBoost - 0.78 + noise * 0.14) / 0.28) * (0.78 + 0.22 * fCover);
            for (const c of flankClumps) {
                ringSignal = Math.max(ringSignal, gauss(x - c.x, y - c.y, c.rx * (1 + 0.18 * noise), c.ry * (1 - 0.15 * noise)) * 1.15);
            }
            const targetForest = Math.min(0.98, Math.max(forest[k], ringSignal));
            if (targetForest > forest[k] + 0.04) {
                forest[k] = targetForest;
                if (field) field[4 * k + 2] = Math.max(field[4 * k + 2], Math.round(255 * targetForest));
            }
        }
        // 🔴 [2026-12-21 主人令「10种图的四周，一律用密集的黑森林围起来，围一圈，现在上下都没有」]
        //    绕开 keep < 1 与 allowForest 门槛，在地图上下左右四条边缘强制围一整圈密集黑森林。
        const edgeDist = Math.min(i, N - 1 - i, j, N - 1 - j);
        if (edgeDist <= 9 && slope > FORT_SLOPE + 0.5 && landW < 0.12) {
            const rimNoise = Math.sin(i * 0.34 + ph1) * Math.cos(j * 0.31 + ph2) * 0.55
                + Math.sin((i - j) * 0.22 + ph3) * 0.45;
            const coreW = 4.5 + rimNoise * 1.4; // 内缘 3~6 格绝对满密，外至 9 格柔和收口
            const borderForest = edgeDist <= coreW ? 1.0 : (1 - fade((edgeDist - coreW) / 4.2));
            if (borderForest > forest[k]) {
                forest[k] = Math.min(1, borderForest);
                if (field) field[4 * k + 2] = Math.max(field[4 * k + 2], Math.round(255 * forest[k]));
            }
        }
    }

    // 🔴 [2026-12-21 主人令「水不能在坡上」] 锁定全部水格（水位高过 WET_EDGE）的 4 个角顶点为绝对水平面 elev = 0，
    //    确保任何斜坡松弛都不会把水面/浅滩抬成斜坡；水面外缘再做平滑降坡衔接。
    const waterVert = new Uint8Array(elev.length);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        if (water[j * N + i] <= WET_EDGE) continue;
        waterVert[j * V + i] = 1;
        waterVert[j * V + i + 1] = 1;
        waterVert[(j + 1) * V + i] = 1;
        waterVert[(j + 1) * V + i + 1] = 1;
    }
    for (let vi = 0; vi < elev.length; vi++) {
        if (waterVert[vi]) elev[vi] = 0;
    }

    // 陡坡限到 MAX_RISE，再抹匀；水面和要塞台阶不动
    const keep = waterVert.slice();
    for (let vi = 0; vi < elev.length; vi++) if (fortRadius(vx(vi), vy(vi)) <= TIER3_TOP + FORT_SLOPE) keep[vi] = 1;
    spread(elev, MAX_RISE, keep);
    const smooth = soften(elev, 1);
    for (let vi = 0; vi < elev.length; vi++) if (!keep[vi]) elev[vi] = smooth[vi];

    // 要塞三层台阶是墙和建筑的地基，不跟着山坡一起磨圆
    const hard = new Uint8Array(elev.length);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
        if (fortRadius((i - N / 2) * TAC_TILE_W, (j - N / 2) * TAC_TILE_H) <= TIER3_TOP + 1) hard[j * V + i] = 1;
    }
    gl.hardCorner = hard;
    gl.fort = { center: TOURNAMENT_FORT_X / TAC_TILE_W, foot: TIER3_TOP + FORT_SLOPE, step: 3, elev: (dx, dy) => terraceElev(dx, dy, 0) };

    gl.markEdited(true);
    const edgeFn = ((x: number, y: number) => Math.min(fieldEdge(x, y), fortEdge(x, y) * TAC_TILE_H)) as TournamentArenaEdgeFn;
    edgeFn.kind = kind;
    edgeFn.fords = fords;
    return edgeFn;
}

/**
 * 竞赛图专用铺地，两样都是异步贴图，布完地形再铺：
 * - 要塞最上层 TIER1 铺 `rd1`（DE terrain 24，清晰浅灰米石砖），半覆盖（约 184/255），透出底下泥草，呈「半石砖」的陈旧庭院；
 *   二层、三层不铺（`sr2` 有明显的斜向条纹）。
 * - 浅滩、浅塘水底铺湿砾石，与战略路过河的渡口同一套：看得见底，涉水 ×0.68（深水 ×0.35）。冰面上不铺，冻实了照走。
 */
export async function paintTournamentGround(gl: Scene13GroundLayerGL, fords: Uint8Array): Promise<void> {
    const [brick, gravel] = await Promise.all([
        gl.ensurePaintTerrain(24),    // g_rd1
        !gl.isIce && fords.some((v) => v > 0) ? gl.ensurePaintTerrain(108) : -1,    // g_gravel_wet
    ]);
    const { N, paint } = gl.editorBuffers();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const k = j * N + i;
        if (gravel >= 0 && fords[k] > 0) paint.set([gravel, 255, 255, fords[k]], k * 4);
        // 石砖只铺到内城台面边（墙脚外半格），不铺到坡上；格心都落在整数 r 上
        const r = tournamentFortRadius((i + 0.5 - N / 2) * TAC_TILE_W, (j + 0.5 - N / 2) * TAC_TILE_H);
        if (brick >= 0 && r <= TIER1_TOP + 0.5) paint.set([brick, 0, 0, 184], k * 4);
    }
    gl.markEdited(false);
}
