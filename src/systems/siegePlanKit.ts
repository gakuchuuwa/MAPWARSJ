import { DE_BUILDING_FOOTPRINT } from '../data/battlefield/deBuildingFootprint';
import type { BridgeFamily } from '../ui/scene13/Scene13SuburbanRoads';
import { planFreeSpots, type PlanBuilding, type PlanProp, type SiegeCityPlan } from './siegeCityPlans';
import { addMissingBridges } from './siegePlanBridges';

/** 中城、大城共用的排城工具：格坐标、禁建区、街坊、河道、内城墙、收尾。 */

/** 占地边长（格），同 DE */
export function planBuildingFootprint(b: string): number {
    if (b === 'CASTLE') return DE_BUILDING_FOOTPRINT['WEST_CASTLE_AGE3']?.[0] ?? 4;
    if (b.startsWith('ANCIENT_WONDER_')) return 5;
    return DE_BUILDING_FOOTPRINT[b]?.[0]
        ?? DE_BUILDING_FOOTPRINT[`WEST_${b}_AGE3`]?.[0]
        ?? DE_BUILDING_FOOTPRINT[`WEST_${b}_AGE2`]?.[0]
        ?? 2;
}

export type PlanKit = ReturnType<typeof createPlanKit>;

export function createPlanKit(o: {
    /** 外圈每段墙格数 */
    seg: number;
    rnd: () => number;
    /** 城北固定朝画面上方；否则随机转向、翻转 */
    northUp: boolean;
    /** 名城照实际方位排：东西也不许翻 */
    noFlip?: boolean;
    trees: readonly string[];
}) {
    const { seg, rnd, northUp, trees } = o;
    const HALF = seg + 2.5, EDGE = seg;
    const plan: SiegeCityPlan = { seg, main: [], aux: [], decor: [], props: [] };
    const swap = !northUp && rnd() < 0.5;
    const flipX = rnd() < 0.5, fx = flipX && !o.noFlip ? -1 : 1;
    const fy = northUp ? 1 : (rnd() < 0.5 ? -1 : 1);
    const world = (x: number, y: number): [number, number] => swap ? [fy * y, fx * x] : [fx * x, fy * y];
    const invWorld = (a: number, bb: number): [number, number] => swap ? [fx * bb, fy * a] : [fx * a, fy * bb];

    const roads: string[] = [];
    const fields: string[] = [];
    const turf: string[] = [];
    const waters: string[] = [];

    const rect = (x0: number, x1: number, y0: number, y1: number): string => {
        const [a0, b0] = world(x0, y0);
        const [a1, b1] = world(x1, y1);
        return `<rect x="${Math.min(a0, a1).toFixed(2)}" y="${Math.min(b0, b1).toFixed(2)}" width="${Math.abs(a1 - a0).toFixed(2)}" height="${Math.abs(b1 - b0).toFixed(2)}" fill="#fff"/>`;
    };
    const ringRoad = (x: number, y: number, r: number, w = 1.4): void => {
        const [a, bb] = world(x, y);
        roads.push(`<circle cx="${a}" cy="${bb}" r="${r}" fill="none" stroke="#fff" stroke-width="${w}"/>`);
    };
    const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)];
    const taken: Array<[x0: number, x1: number, y0: number, y1: number]> = [];
    const clear = (x0: number, x1: number, y0: number, y1: number): boolean =>
        Math.max(-x0, x1, -y0, y1) <= EDGE + 0.01 &&
        taken.every(([a0, a1, b0, b1]) => x0 >= a1 || x1 <= a0 || y0 >= b1 || y1 <= b0);
    const snap = (v: number, size: number): number => size % 2 ? Math.floor(v) + 0.5 : Math.round(v);

    const put = (list: PlanBuilding[], b: string, x: number, y: number, age = 'AGE3'): boolean => {
        const size = planBuildingFootprint(b), h = size / 2, cx = snap(x, size), cy = snap(y, size);
        if (!clear(cx - h, cx + h, cy - h, cy + h)) return false;
        taken.push([cx - h, cx + h, cy - h, cy + h]);
        const [a, bb] = world(cx, cy);
        list.push({ b, age, a, bb });
        return true;
    };
    const site = (b: string, x: number, y: number, list = plan.main, age = 'AGE3'): boolean => {
        for (let r = 0; r <= 7; r += 0.5) {
            const steps = r ? 16 : 1;
            for (let k = 0; k < steps; k++) {
                const t = k / steps * Math.PI * 2;
                if (put(list, b, x + Math.cos(t) * r, y + Math.sin(t) * r, age)) return true;
            }
        }
        return false;
    };
    const keep = (x0: number, x1: number, y0: number, y1: number): void => {
        taken.push([Math.min(x0, x1), Math.max(x0, x1), Math.min(y0, y1), Math.max(y0, y1)]);
    };
    const road = (x0: number, x1: number, y0: number, y1: number, reserve = true): void => {
        if (reserve) keep(x0, x1, y0, y1);
        const inside = (v: number): number => Math.max(-HALF, Math.min(HALF, v));
        const m = Math.min(Math.abs(x1 - x0), Math.abs(y1 - y0)) >= 2.2 ? 0.3 : 0;
        roads.push(rect(inside(Math.min(x0, x1) + m), inside(Math.max(x0, x1) - m), inside(Math.min(y0, y1) + m), inside(Math.max(y0, y1) - m)));
    };
    // 桥位沿河道长轴给出，转动街区时桥轴跟着转。整段水面仍禁建，桥下可透水。
    const water = (x0: number, x1: number, y0: number, y1: number,
        crossings: readonly [at: number, family: BridgeFamily, scale: number][] = []): void => {
        keep(x0 - 0.1, x1 + 0.1, y0 - 0.1, y1 + 0.1);
        waters.push(rect(x0, x1, y0, y1));
        const vertical = y1 - y0 > x1 - x0;
        for (const [at, family, scale] of crossings) {
            prop(`BRIDGE:${family}/${vertical !== swap ? 'i' : 'j'}`,
                vertical ? (x0 + x1) / 2 : at, vertical ? at : (y0 + y1) / 2, scale);
        }
    };
    /** 折线：沿线留空 width 宽，铺成河或斜街 */
    const stroke = (pts: readonly (readonly [number, number])[], width: number, into: string[]): void => {
        into.push(`<polyline points="${pts.map(([x, y]) => world(x, y).map((v) => v.toFixed(2)).join(',')).join(' ')}" fill="none" stroke="#fff" stroke-width="${width}" stroke-linejoin="round"/>`);
        for (let k = 1; k < pts.length; k++) {
            const [x0, y0] = pts[k - 1], [x1, y1] = pts[k], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.7);
            for (let i = 0; i <= n; i++) {
                const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n, h = width / 2 + 0.1;
                keep(x - h, x + h, y - h, y + h);
            }
        }
    };
    /** 河：bridges 给出桥位与桥身走向（ew＝桥东西向架，河在此处须是南北向） */
    const river = (pts: readonly (readonly [number, number])[], width: number,
        bridges: readonly (readonly [x: number, y: number, dir: 'ew' | 'ns', family: BridgeFamily, scale: number])[] = []): void => {
        stroke(pts, width, waters);
        for (const [x, y, dir, family, scale] of bridges) prop(`BRIDGE:${family}/${(dir === 'ew') !== swap ? 'i' : 'j'}`, x, y, scale);
    };
    const avenue = (pts: readonly (readonly [number, number])[], width: number): void => stroke(pts, width, roads);
    const prop = (asset: string, x: number, y: number, scale = 1, more: Partial<PlanProp> = {}): void => {
        const [a, bb] = world(x, y);
        plan.props.push({ asset, a, bb, scale, ...more });
    };
    const tree = (x: number, y: number): void => {
        if (!clear(x - 0.6, x + 0.6, y - 0.6, y + 0.6)) return;
        taken.push([x - 0.6, x + 0.6, y - 0.6, y + 0.6]);
        prop(pick(trees), x, y, 0.8 + rnd() * 0.25);
    };
    const pasture = (x: number, y: number): void => {
        if (!clear(x - 2, x + 2, y - 2, y + 2)) return;
        keep(x - 2, x + 2, y - 2, y + 2);
        prop('RESOURCE:PASTURE_SUMMER', x, y, 1, { flat: true });
    };
    const home = (x: number, y: number, b = 'HOUSE', age = 'AGE3'): boolean => put(plan.decor, b, x, y, age);
    const cross = (w = 2): void => { road(-w, w, -HALF, HALF); road(-HALF, HALF, -w, w); };
    const orchard = (n: number): void => {
        for (let k = 0; k < n; k++) tree((rnd() * 2 - 1) * (EDGE - 0.8), (rnd() * 2 - 1) * (EDGE - 0.8));
    };

    /**
     * 内城 / 卫城 / 克里姆林 / 神庙圣域围墙（自动对齐整格，把墙体与门道写入 taken 禁建区）。
     * 2026-12-28 主人「内城要让四个方向都有城门」：四面一律开门；离外墙不足 GATE_LANE 格的往城里挪，门外留得出夹道。
     */
    const citadelRing = (x: number, y: number, segX: number, segY: number): { cx: number; cy: number; hx: number; hy: number } => {
        const [wa, wb] = world(x, y);
        const segI = swap ? segY : segX;
        const segJ = swap ? segX : segY;
        const GATE_LANE = 4;
        const inward = (v: number, half: number): number => Math.max(half + GATE_LANE - seg, Math.min(seg - half - GATE_LANE, Math.round(v)));
        const ia = inward(wa, segI), ib = inward(wb, segJ);
        (plan.inners ??= []).push({ seg: segI, segJ, a: ia, bb: ib });
        const [cx, cy] = invWorld(ia, ib);
        const hx = segX + 2.5, hy = segY + 2.5;
        // 4 条内墙带（厚 3 格，确保墙内外各留 ≥ 1 整格通道）
        keep(cx - hx - 1.5, cx - hx + 1.5, cy - hy - 1.5, cy + hy + 1.5);
        keep(cx + hx - 1.5, cx + hx + 1.5, cy - hy - 1.5, cy + hy + 1.5);
        keep(cx - hx - 1.5, cx + hx + 1.5, cy - hy - 1.5, cy - hy + 1.5);
        keep(cx - hx - 1.5, cx + hx + 1.5, cy + hy - 1.5, cy + hy + 1.5);
        // 四门内外门道留空；小内城门内少留些，正中放得下主楼
        const apronX = Math.min(3.2, hx - 2.1), apronY = Math.min(3.2, hy - 2.1);
        for (const e of [-1, 1]) {
            keep(cx + e * (hx - apronX), cx + e * (hx + 3.2), cy - 2.2, cy + 2.2);
            keep(cx - 2.2, cx + 2.2, cy + e * (hy - apronY), cy + e * (hy + 3.2));
        }
        // 在内城四角放箭塔
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
            put(plan.aux, 'TOWER', cx + sx * (hx - 2), cy + sy * (hy - 2));
        }
        return { cx, cy, hx, hy };
    };

    const block = (x0: number, x1: number, y0: number, y1: number, missing: number, garden = 0.4, houseB = 'HOUSE', houseAge = 'AGE3'): void => {
        for (let x = x0 + 1; x <= x1 - 1; x += 2) {
            for (const y of y1 - y0 >= 4 ? [y0 + 1, y1 - 1] : [y0 + 1]) {
                if (rnd() >= missing) home(x, y, houseB, houseAge);
            }
        }
        for (let y = y0 + 3; y <= y1 - 3; y += 2) {
            for (const x of x1 - x0 >= 4 ? [x0 + 1, x1 - 1] : [x0 + 1]) {
                if (rnd() >= missing) home(x, y, houseB, houseAge);
            }
        }
        if (garden >= 0.5 && x1 - x0 >= 7 && y1 - y0 >= 6) fields.push(rect(x0 + 2.3, x1 - 2.3, y0 + 2.3, y1 - 2.3));
        else {
            for (let x = x0 + 3; x <= x1 - 3; x += 1.7) {
                for (let y = y0 + 3; y <= y1 - 3; y += 1.7) if (rnd() < garden) tree(x, y);
            }
        }
    };
    const gridZone = (x0: number, x1: number, y0: number, y1: number, wu: number, wv: number, lane: number, missing = 0.04, garden = 0.2, houseB = 'HOUSE'): void => {
        for (let u = x0; u + 2 <= x1; u += wu + lane) {
            const u1 = Math.min(x1, u + wu);
            if (u1 < x1 - 1) {
                const l0 = u1 + 0.2, l1 = Math.min(x1, u1 + lane - 0.2);
                roads.push(rect(l0, l1, y0, y1));
                keep(l0, l1, y0, y1);
            }
            for (let v = y0; v + 2 <= y1; v += wv + lane) {
                const v1 = Math.min(y1, v + wv);
                if (u === x0 && v1 < y1 - 1) {
                    const m0 = v1 + 0.2, m1 = Math.min(y1, v1 + lane - 0.2);
                    roads.push(rect(x0, x1, m0, m1));
                    keep(x0, x1, m0, m1);
                }
                block(u, u1, v, v1, missing, garden, houseB);
            }
        }
    };
    const grid = (wu: number, wv: number, lane: number, missing = 0.04, garden = 0.3, minX = -EDGE, maxX = EDGE, minY = -EDGE, maxY = EDGE, houseB = 'HOUSE'): void => {
        const start = 2;
        const symX = minX <= -EDGE && maxX >= EDGE;
        const symY = minY <= -EDGE && maxY >= EDGE;
        if (!symX && !symY) {
            gridZone(minX, maxX, minY, maxY, wu, wv, lane, missing, garden, houseB);
            return;
        }
        const xSegs: Array<[number, number, number]> = symX
            ? [[-1, start, EDGE], [1, start, EDGE]]
            : [[1, minX, maxX]];
        const ySegs: Array<[number, number, number]> = symY
            ? [[-1, start, EDGE], [1, start, EDGE]]
            : [[1, minY, maxY]];
        if (symX) {
            for (const e of [-1, 1]) {
                for (let u = start + wu; u < EDGE - 1; u += wu + lane) {
                    const l0 = e * (u + 0.2), l1 = e * Math.min(EDGE, u + lane - 0.2);
                    roads.push(rect(l0, l1, minY, maxY));
                    keep(Math.min(l0, l1), Math.max(l0, l1), minY, maxY);
                }
            }
        }
        if (symY) {
            for (const e of [-1, 1]) {
                for (let v = start + wv; v < EDGE - 1; v += wv + lane) {
                    const m0 = e * (v + 0.2), m1 = e * Math.min(EDGE, v + lane - 0.2);
                    roads.push(rect(minX, maxX, m0, m1));
                    keep(minX, maxX, Math.min(m0, m1), Math.max(m0, m1));
                }
            }
        }
        for (const [sx, uStart, uEnd] of xSegs) {
            for (const [sy, vStart, vEnd] of ySegs) {
                for (let u = uStart; u + 2 <= uEnd; u += wu + lane) {
                    const u1 = Math.min(uEnd, u + wu);
                    if (!symX && u1 < uEnd - 1) {
                        const l0 = u1 + 0.2, l1 = Math.min(uEnd, u1 + lane - 0.2);
                        roads.push(rect(l0, l1, minY, maxY));
                        keep(l0, l1, minY, maxY);
                    }
                    for (let v = vStart; v + 2 <= vEnd; v += wv + lane) {
                        const v1 = Math.min(vEnd, v + wv);
                        if (!symY && u === uStart && v1 < vEnd - 1) {
                            const m0 = v1 + 0.2, m1 = Math.min(vEnd, v1 + lane - 0.2);
                            roads.push(rect(minX, maxX, m0, m1));
                            keep(minX, maxX, m0, m1);
                        }
                        const bx0 = sx > 0 ? u : -u1, bx1 = sx > 0 ? u1 : -u;
                        const by0 = sy > 0 ? v : -v1, by1 = sy > 0 ? v1 : -v;
                        block(bx0, bx1, by0, by1, missing, garden, houseB);
                    }
                }
            }
        }
    };
    const infillGrid = (
        stepX = 2,
        stepY = 2,
        laneEveryX = 0,
        laneEveryY = 0,
        missing = 0.05,
        houseFn: () => string = () => 'HOUSE',
        x0 = -EDGE + 1,
        x1 = EDGE - 1,
        y0 = -EDGE + 1,
        y1 = EDGE - 1,
    ): void => {
        let ix = 0;
        for (let x = x0; x <= x1; x += stepX, ix++) {
            if (laneEveryX > 0 && ix % laneEveryX === 0) continue;
            let iy = 0;
            for (let y = y0; y <= y1; y += stepY, iy++) {
                if (laneEveryY > 0 && iy % laneEveryY === 0) continue;
                if (rnd() >= missing) home(x, y, houseFn());
            }
        }
    };
    const grown = (leaf: number, lane: number, missing: number, garden: number, houseB = 'HOUSE'): void => {
        const split = (x0: number, x1: number, y0: number, y1: number, depth: number): void => {
            const w = x1 - x0, h = y1 - y0;
            if (w < 2 || h < 2) return;
            if (Math.max(w, h) <= leaf) return block(x0, x1, y0, y1, missing, garden, houseB);
            const gap = depth < 2 ? lane : Math.max(1, lane - 1);
            const cut = 2 * Math.round(Math.max(w, h) * (0.35 + rnd() * 0.3) / 2);
            if (cut < 2 || cut + gap >= (w >= h ? w : h) - 1) return block(x0, x1, y0, y1, missing, garden, houseB);
            const m = gap > 1 ? 0.3 : 0.1;
            roads.push(w >= h ? rect(x0 + cut + m, x0 + cut + gap - m, y0, y1) : rect(x0, x1, y0 + cut + m, y0 + cut + gap - m));
            if (w >= h) { split(x0, x0 + cut, y0, y1, depth + 1); split(x0 + cut + gap, x1, y0, y1, depth + 1); }
            else { split(x0, x1, y0, y0 + cut, depth + 1); split(x0, x1, y0 + cut + gap, y1, depth + 1); }
        };
        for (const [x0, x1] of [[-EDGE, -2], [2, EDGE]]) {
            for (const [y0, y1] of [[-EDGE, -2], [2, EDGE]]) split(x0, x1, y0, y1, 0);
        }
    };
    const arc = (cx: number, cy: number, r: number, step: number, missing: number, what: readonly string[] = ['HOUSE'], spokes = 0): void => {
        const count = Math.max(4, Math.floor(2 * Math.PI * r / step));
        for (let k = 0; k < count; k++) {
            const t = (k + 0.5) / count * Math.PI * 2;
            if (rnd() < missing) continue;
            if (spokes) {
                const off = Math.abs(((t / (Math.PI * 2) * spokes) % 1 + 1.5) % 1 - 0.5) / spokes * Math.PI * 2;
                if (off * r < 1.6) continue;
            }
            home(cx + Math.cos(t) * r, cy + Math.sin(t) * r, pick(what));
        }
    };
    const squareRow = (r: number, missing: number, step = 2): void => {
        for (let u = -r; u <= r; u += step) for (const e of [-1, 1]) {
            if (rnd() >= missing) home(u, e * r);
            if (Math.abs(u) < r && rnd() >= missing) home(e * r, u);
        }
    };
    const cloister = (b: string, x: number, y: number): void => {
        const size = planBuildingFootprint(b), r = size / 2 + 1.2;
        site(b, x, y);
        for (const e of [-1, 1]) for (const f of [-1, 1]) tree(x + e * (size / 2 + 0.8), y + f * (size / 2 + 0.8));
        keep(x - r, x + r, y - r, y + r);
    };
    const placeOuterTowers = (): void => {
        const spots: Array<[number, number]> = [];
        for (const e of [-1, 1]) for (const f of [-1, 1]) {
            spots.push([e * (seg + 0.5), f * (seg + 0.5)], [e * (seg + 0.5), f * 2.5], [f * 2.5, e * (seg + 0.5)]);
        }
        for (const [x, y] of spots) {
            const [a, bb] = world(x, y);
            // 不压内城墙带
            if ((plan.inners ?? []).some((ir) => {
                const hx = ir.seg + 2.5, hy = (ir.segJ ?? ir.seg) + 2.5;
                const da = Math.abs(a - ir.a), db = Math.abs(bb - ir.bb);
                const onWallA = Math.abs(da - hx) <= 1.6 && db <= hy + 1.6;
                const onWallB = Math.abs(db - hy) <= 1.6 && da <= hx + 1.6;
                return onWallA || onWallB;
            })) continue;
            if (taken.some(([a0, a1, b0, b1]) => {
                const [tx, ty] = [x, y];
                return tx + 0.5 > a0 && tx - 0.5 < a1 && ty + 0.5 > b0 && ty - 0.5 < b1;
            })) continue;
            plan.aux.push({ b: 'TOWER', age: 'AGE3', a, bb });
        }
    };

    /** 铺地面、立外城箭塔、把出兵口凑成 9 个（主城堡排第一）、补桥 */
    const finish = (f: { castleKey: string; bridge: BridgeFamily; paved?: boolean; turfTile?: string }): SiegeCityPlan => {
        const { castleKey } = f;
        plan.paths = [
            { tile: 'rm2', svg: fields.join('') },
            { tile: f.paved ? 'rd1' : 'ds5', svg: roads.join('') },
            { tile: f.turfTile ?? 'gr2', svg: turf.join('') },
            { tile: 'wt5', svg: waters.join('') },
        ].filter((p) => p.svg);
        placeOuterTowers();
        // 主城堡恒居 plan.main[0]（确保永不被截出前 9 个出兵口且恒为主将出兵口）
        const castleIdx = plan.main.findIndex((p) => p.b === castleKey);
        if (castleIdx > 0) plan.main.unshift(...plan.main.splice(castleIdx, 1));
        // 出兵口严格凑为 9 个：多出转 aux，不足则从距城心适中且分散的民居/毡帐补入
        if (plan.main.length > 9) plan.aux.push(...plan.main.splice(9));
        const candidates = plan.decor
            .filter((p) => /HOUSE|HUT|YURT/.test(p.b))
            .sort((p, q) => Math.abs(Math.hypot(p.a, p.bb) - 11) - Math.abs(Math.hypot(q.a, q.bb) - 11));
        for (const p of candidates) {
            if (plan.main.length >= 9) break;
            if (plan.main.every((m) => Math.hypot(m.a - p.a, m.bb - p.bb) > 6.5)) {
                plan.main.push(p);
                plan.decor.splice(plan.decor.indexOf(p), 1);
            }
        }
        for (const p of candidates) {
            if (plan.main.length >= 9) break;
            if (plan.decor.includes(p)) {
                plan.main.push(p);
                plan.decor.splice(plan.decor.indexOf(p), 1);
            }
        }
        addMissingBridges(plan, roads, waters, [...plan.main, ...plan.aux, ...plan.decor].map((p) => {
            const h = planBuildingFootprint(p.b) / 2;
            return [p.a - h, p.a + h, p.bb - h, p.bb + h] as const;
        }), f.bridge);
        plan.spots = planFreeSpots(plan, rnd, EDGE, clear, world);
        return plan;
    };

    return {
        HALF, EDGE, plan, finish,
        swap, world, invWorld, roads, fields, turf, waters, rect, ringRoad, pick, taken, put, site, keep, road, water, stroke, river, avenue, prop, tree, pasture, home, cross, orchard, citadelRing, block, gridZone, grid, infillGrid, grown, arc, squareRow, cloister,
    };
}
