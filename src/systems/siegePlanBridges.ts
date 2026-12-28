import { resolveMoatBridgeProfile, type BridgeFamily } from '../ui/scene13/Scene13SuburbanRoads';
import type { SiegeCityPlan } from './siegeCityPlans';

/**
 * 城内水道补桥（中城、大城共用）。2026-12-28 主人「有的忘了放桥了」：
 * 街路横过水道、城门正对河边、街坊被水隔开，这三处必须有桥；布局里已经手放的桥照留，只补缺的。
 */

const STEP = 0.25;
/** 单孔桥最宽跨几格；更宽的是港池、湖面，不架桥 */
const MAX_SPAN = 6;
/** 窄巷只架这么长的小桥；斜着横过大河的巷口不架 */
const LANE_SPAN = 4.2;
/** 同一条水道上相邻两座桥至少隔几格 */
const MIN_GAP = 5.5;

const SPAN_K: Readonly<Record<BridgeFamily, number>> = { wood: 0.55, asian_stone: 0.33, roman_stone: 0.33, medieval_stone: 0.33 };
export const bridgeScale = (family: BridgeFamily, width: number): number => width * SPAN_K[family];

/** 本文化的石桥样式，同城门护城河桥 */
export const cultureBridgeFamily = (style: string): BridgeFamily =>
    resolveMoatBridgeProfile({ moatW: 1, isWoodGate: false, deStyle: '', cultStyle: style }).family;

type Mask = Uint8Array;

/** 把铺地用的 rect / circle / polyline 描到格网上 */
function rasterize(shapes: readonly string[], R: number, N: number): Mask {
    const out = new Uint8Array(N * N);
    const at = (k: number): number => -R + (k + 0.5) * STEP;
    const cell = (v: number): number => Math.max(0, Math.min(N - 1, Math.floor((v + R) / STEP)));
    const stamp = (a0: number, a1: number, b0: number, b1: number, hit: (a: number, b: number) => boolean): void => {
        for (let j = cell(b0); j <= cell(b1); j++) for (let i = cell(a0); i <= cell(a1); i++) if (hit(at(i), at(j))) out[j * N + i] = 1;
    };
    for (const m of shapes.join('').matchAll(/<(rect|circle|polyline) ([^>]*)\/>/g)) {
        const at$ = (name: string): string => new RegExp(`(?:^| )${name}="([^"]*)"`).exec(m[2])?.[1] ?? '';
        const num = (name: string): number => Number(at$(name)) || 0;
        if (m[1] === 'rect') {
            const x = num('x'), y = num('y'), w = num('width'), h = num('height');
            stamp(x, x + w, y, y + h, (a, b) => a >= x && a <= x + w && b >= y && b <= y + h);
        } else if (m[1] === 'circle') {
            const cx = num('cx'), cy = num('cy'), r = num('r');
            const ring = at$('fill') === 'none', hw = ring ? num('stroke-width') / 2 : 0;
            stamp(cx - r - hw, cx + r + hw, cy - r - hw, cy + r + hw, (a, b) => {
                const d = Math.hypot(a - cx, b - cy);
                return ring ? Math.abs(d - r) <= hw : d <= r;
            });
        } else {
            const pts = at$('points').split(' ').map((p) => p.split(',').map(Number)), hw = num('stroke-width') / 2;
            for (let k = 1; k < pts.length; k++) {
                const [x0, y0] = pts[k - 1], [x1, y1] = pts[k], dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1;
                stamp(Math.min(x0, x1) - hw, Math.max(x0, x1) + hw, Math.min(y0, y1) - hw, Math.max(y0, y1) + hw, (a, b) => {
                    const t = Math.max(0, Math.min(1, ((a - x0) * dx + (b - y0) * dy) / l2));
                    return Math.hypot(a - x0 - t * dx, b - y0 - t * dy) <= hw;
                });
            }
        }
    }
    return out;
}

/** 连成一片的区域编号；返回每格编号（0＝不在内） */
function label(N: number, inside: (k: number) => boolean): { id: Int32Array; count: number } {
    const id = new Int32Array(N * N);
    let count = 0;
    for (let s = 0; s < id.length; s++) {
        if (id[s] || !inside(s)) continue;
        const queue = [s];
        id[s] = ++count;
        for (let q = 0; q < queue.length; q++) {
            const k = queue[q], x = k % N, y = (k - x) / N;
            for (const [i, j] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
                if (i < 0 || j < 0 || i >= N || j >= N) continue;
                const t = j * N + i;
                if (!id[t] && inside(t)) { id[t] = count; queue.push(t); }
            }
        }
    }
    return { id, count };
}

interface Crossing { axis: 'i' | 'j'; a: number; bb: number; span: number; street: number }

export interface BridgeSurvey {
    /** 缺桥的地方 */
    missing: Crossing[];
    /** 补完仍被水隔开、有房子的地块数 */
    cutOff: number;
}

/** 查缺桥的地方；boxes＝建筑占地 [a0,a1,b0,b1] */
export function surveyBridges(
    plan: SiegeCityPlan, roads: readonly string[], waters: readonly string[],
    boxes: readonly (readonly [number, number, number, number])[],
): BridgeSurvey {
    const HALF = plan.seg + 2.5, R = HALF - 0.6, N = Math.round(2 * R / STEP);
    if (!waters.length) return { missing: [], cutOff: 0 };
    const at = (k: number): number => -R + (k + 0.5) * STEP;
    const cell = (v: number): number => Math.floor((v + R) / STEP);
    const water = rasterize(waters, R, N), road = rasterize(roads, R, N);
    // 城门内的路口：布局没铺路的一面，城门照样要通进城
    for (let k = 0; k < N; k++) for (let u = cell(-1.5); u <= cell(1.5); u++) {
        if (Math.abs(at(k)) < plan.seg - 7) continue;
        road[u * N + k] = 1; road[k * N + u] = 1;
    }
    // 池塘、港池不架桥：只认通到城边或够长的水道
    const w = label(N, (k) => water[k] === 1);
    const box = Array.from({ length: w.count + 1 }, () => [N, 0, N, 0]);
    w.id.forEach((id, k) => {
        if (!id) return;
        const x = k % N, y = (k - x) / N, b = box[id];
        b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], y); b[3] = Math.max(b[3], y);
    });
    const channel = box.map(([x0, x1, y0, y1]) => x0 <= 1 || y0 <= 1 || x1 >= N - 2 || y1 >= N - 2 || Math.max(x1 - x0, y1 - y0) * STEP >= 11);
    const built = new Uint8Array(N * N);
    for (const [a0, a1, b0, b1] of boxes) {
        for (let j = Math.max(0, cell(b0)); j <= Math.min(N - 1, cell(b1)); j++) for (let i = Math.max(0, cell(a0)); i <= Math.min(N - 1, cell(a1)); i++) built[j * N + i] = 1;
    }

    const have: Crossing[] = plan.props.filter((p) => p.asset.startsWith('BRIDGE:'))
        .map((p) => ({ axis: p.asset.endsWith('/i') ? 'i' as const : 'j' as const, a: p.a, bb: p.bb, span: 0, street: 0 }));
    const missing: Crossing[] = [];
    const near = (c: Crossing, gap: number): boolean => [...have, ...missing].some((h) => {
        const along = Math.abs(c.axis === 'i' ? h.bb - c.bb : h.a - c.a), over = Math.abs(c.axis === 'i' ? h.a - c.a : h.bb - c.bb);
        return over < c.span / 2 + 1.6 && along < gap;
    });

    /** 逐行（或逐列）找水面断口，相邻的行并成一处 */
    const gaps = (axis: 'i' | 'j', open: (k: number) => boolean, reach: number): Crossing[] => {
        const idx = (s: number, u: number): number => axis === 'i' ? u * N + s : s * N + u;
        const out: Crossing[] = [];
        let live: { s0: number; s1: number; u0: number; u1: number }[] = [];
        const close = (g: { s0: number; s1: number; u0: number; u1: number }): void => {
            const street = (g.u1 - g.u0 + 1) * STEP;
            if (street < 0.5) return;
            const s = (at(g.s0) + at(g.s1)) / 2, u = (at(g.u0) + at(g.u1)) / 2, span = (g.s1 - g.s0 + 1) * STEP;
            out.push({ axis, a: axis === 'i' ? s : u, bb: axis === 'i' ? u : s, span, street });
        };
        for (let u = 0; u <= N; u++) {
            const next: typeof live = [];
            for (let s = 0; u < N && s < N; s++) {
                if (!water[idx(s, u)]) continue;
                const s0 = s;
                while (s + 1 < N && water[idx(s + 1, u)]) s++;
                const span = (s - s0 + 1) * STEP;
                // 河紧贴城墙时一头就是城门：只在门洞正对处架到门口
                const lo = s0 === 0, hi = s === N - 1, gate = Math.abs(at(u)) <= 1.5;
                if ((lo || hi) && (!gate || lo === hi) || span > MAX_SPAN || span < 0.9 || !channel[w.id[idx(s0, u)]]) continue;
                let ok = true;
                for (let d = 1; ok && d <= reach / STEP; d++) ok = (s0 - d < 0 ? lo || d > 2 : open(idx(s0 - d, u))) && (s + d >= N ? hi || d > 2 : open(idx(s + d, u)));
                if (!ok) continue;
                const g = live.find((v) => Math.abs(v.s0 - s0) <= 2 && Math.abs(v.s1 - s) <= 2);
                if (g && g.u1 === u - 1 && u - g.u0 < 4 / STEP) { g.u1 = u; g.s0 = Math.min(g.s0, s0); g.s1 = Math.max(g.s1, s); next.push(g); }
                else next.push({ s0, s1: s, u0: u, u1: u });
            }
            for (const g of live) if (!next.includes(g)) close(g);
            live = next;
        }
        return out;
    };

    // 一、街路横过水道：宽街先架，窄巷隔远一点才架
    const streets = (['i', 'j'] as const).flatMap((axis) => gaps(axis, (k) => road[k] === 1 && !water[k], 1));
    for (const c of streets.filter((s) => s.street >= 2 || s.span <= LANE_SPAN).sort((p, q) => q.street - p.street || p.span - q.span)) if (!near(c, MIN_GAP)) missing.push(c);

    // 二、还有哪块住着人的地方过不去
    const land = label(N, (k) => !water[k]);
    const houses = new Int32Array(land.count + 1);
    for (const [a0, a1, b0, b1] of boxes) {
        const i = cell((a0 + a1) / 2), j = cell((b0 + b1) / 2);
        if (i >= 0 && j >= 0 && i < N && j < N) houses[land.id[j * N + i]]++;
    }
    houses[0] = 0;
    const root = Array.from({ length: land.count + 1 }, (_, k) => k);
    const find = (k: number): number => root[k] === k ? k : (root[k] = find(root[k]));
    const ends = (c: Crossing): [number, number] => {
        const side = (e: 1 | -1): number => {
            for (let d = 0; d < 6; d += STEP) {
                const i = cell(c.a + (c.axis === 'i' ? e * d : 0)), j = cell(c.bb + (c.axis === 'j' ? e * d : 0));
                if (i < 0 || j < 0 || i >= N || j >= N) return 0;
                if (land.id[j * N + i]) return land.id[j * N + i];
            }
            return 0;
        };
        return [side(-1), side(1)];
    };
    const join = (c: Crossing): void => { const [p, q] = ends(c); if (p && q) root[find(p)] = find(q); };
    [...have, ...missing].forEach(join);
    const spare = (['i', 'j'] as const).flatMap((axis) => gaps(axis, (k) => !water[k] && !built[k], 0.75)).filter((c) => c.street >= 1)
        .sort((p, q) => p.span - q.span || Math.hypot(p.a, p.bb) - Math.hypot(q.a, q.bb));
    for (const c of spare) {
        const [p, q] = ends(c);
        if (!p || !q || find(p) === find(q)) continue;
        // 两头都得有房子才值得架
        const homes = (r: number): number => houses.reduce((n, h, k) => k && find(k) === r ? n + h : n, 0);
        if (!homes(find(p)) || !homes(find(q))) continue;
        missing.push(c);
        join(c);
    }
    const roots = new Set<number>();
    houses.forEach((h, k) => { if (k && h) roots.add(find(k)); });
    return { missing, cutOff: Math.max(0, roots.size - 1) };
}

/** 把缺的桥补进摆设；桥式跟城里已有的桥一致，没有就用 family */
export function addMissingBridges(
    plan: SiegeCityPlan, roads: readonly string[], waters: readonly string[],
    boxes: readonly (readonly [number, number, number, number])[], family: BridgeFamily,
): void {
    const own = plan.props.find((p) => p.asset.startsWith('BRIDGE:'))?.asset.slice(7).split('/')[0] as BridgeFamily | undefined;
    const use = own ?? family;
    for (const c of surveyBridges(plan, roads, waters, boxes).missing) {
        plan.props.push({ asset: `BRIDGE:${use}/${c.axis}`, a: c.a, bb: c.bb, scale: bridgeScale(use, c.span) });
    }
}
