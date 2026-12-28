/**
 * 攻城战攻方从来向那一边进场：营寨在中间，两处阵地分占两角、各冲一座城门。营栅、阵尾都要留在开场远景里。
 */
import { SPAWN_VIEW_HALF_W } from '../../systems/battlefield/spawnPlan.mjs';
import { TAC_MAP_HALF_H, TAC_MAP_HALF_W, TAC_TILE_H, TAC_TILE_W } from './Scene13GroundLayerGL';

type Vec = { x: number; y: number };
/** 一队兵占的地：front＝前排中点，half＝半宽，depth＝往后排开的纵深 */
export interface TroopBlock { front: Vec; fwd: Vec; side: Vec; half: number; depth: number }

/** 栅栏外再留的空（px） */
const CLEAR = 60;
/** 离外墙至少几格 */
const CITY_GAP = 4;
const STEP = 48;
/** 行军方向与城门朝向的夹角余弦至少这么多，免得斜着擦过城角 */
const MIN_FACING = 0.6;
/** 大城加护城河两军都很厚时，最前沿至少仍要隔开这么多（px） */
const MIN_SIEGE_GAP = 400;
/** 营寨中心最远放到哪：连栅栏、旗杆都在画面里 */
const CAMP_X = SPAWN_VIEW_HALF_W - 8 * TAC_TILE_W, CAMP_Y = TAC_MAP_HALF_H - 10.5 * TAC_TILE_H;
// 开局远景内能列阵的范围。预排阵地和临水挪阵要给阵尾留同样的余量。
export const FORMATION_HALF_W = SPAWN_VIEW_HALF_W - 48;
export const FORMATION_HALF_H = TAC_MAP_HALF_H - 96;
const dot = (a: Vec, b: Vec): number => a.x * b.x + a.y * b.y;

/** 营寨菱形（横向半轴 w、纵向半轴 w/2）与一队兵之间有没有空地 */
export function clearOf(c: Vec, w: number, t: TroopBlock): boolean {
    const mid = { x: t.front.x - t.fwd.x * t.depth / 2, y: t.front.y - t.fwd.y * t.depth / 2 };
    const n = Math.hypot(TAC_TILE_W, TAC_TILE_H);
    return [t.fwd, t.side, { x: TAC_TILE_H / n, y: TAC_TILE_W / n }, { x: -TAC_TILE_H / n, y: TAC_TILE_W / n }].some((u) =>
        Math.abs(dot(u, c) - dot(u, mid)) > Math.max(w * Math.abs(u.x), w / 2 * Math.abs(u.y))
            + t.half * Math.abs(dot(u, t.side)) + t.depth / 2 * Math.abs(dot(u, t.fwd)) + CLEAR);
}

/**
 * @param troops   攻方各队占的地（坐标以地图中心为原点，城就在中心）
 * @param ringHalf 最外一圈城墙的半径（格）
 * @param w        营寨横向半轴（px）
 * @returns 营寨中心（以地图中心为原点）；实在放不下 = null
 */
export function campSite(troops: readonly TroopBlock[], ringHalf: number, w: number): Vec | null {
    if (!troops.length) return null;
    const fwd = troops[0].fwd, n = troops.length;
    const mid = { x: troops.reduce((s, t) => s + t.front.x - t.fwd.x * t.depth / 2, 0) / n, y: troops.reduce((s, t) => s + t.front.y - t.fwd.y * t.depth / 2, 0) / n };
    const back = dot(mid, fwd) - Math.min(...troops.map((t) => dot(t.front, fwd) - t.depth)) + w * 0.75;
    const want = { x: mid.x - fwd.x * back, y: mid.y - fwd.y * back };
    const maxX = TAC_MAP_HALF_W - w - 32, maxY = TAC_MAP_HALF_H - w / 2 - 32;
    let best: Vec | null = null, bd = Infinity;
    for (let x = -maxX; x <= maxX; x += STEP) for (let y = -maxY; y <= maxY; y += STEP) {
        const d = Math.hypot(x - want.x, y - want.y);
        if (d >= bd || dot({ x, y }, fwd) > dot(mid, fwd)) continue;   // 不挡在军队与城之间
        if (Math.abs(x) / TAC_TILE_W + Math.abs(y) / TAC_TILE_H < ringHalf + w / TAC_TILE_W + CITY_GAP) continue;
        if (troops.every((t) => clearOf({ x, y }, w, t))) { bd = d; best = { x, y }; }
    }
    return best;
}

/** 一处阵地：阵心、朝城的方向、横排方向 */
export interface SiegeSite { base: Vec; fwd: Vec; side: Vec }

/** 两块阵地、阵地与营寨之间：两个矩形有没有空地 */
function apart(a: TroopBlock, b: TroopBlock): boolean {
    const mid = (t: TroopBlock): Vec => ({ x: t.front.x - t.fwd.x * t.depth / 2, y: t.front.y - t.fwd.y * t.depth / 2 });
    const reach = (t: TroopBlock, u: Vec): number => t.half * Math.abs(dot(u, t.side)) + t.depth / 2 * Math.abs(dot(u, t.fwd));
    const p = mid(a), q = mid(b);
    return [a.fwd, a.side, b.fwd, b.side].some((u) => Math.abs(dot(u, p) - dot(u, q)) > reach(a, u) + reach(b, u) + CLEAR);
}

/** 一座迎敌的城门：门的位置、朝外的方向（以地图中心为原点）；foes＝守军在门前朝 fwd 列阵时各队前沿 */
export interface SiegeGate { at: Vec; out: Vec; foes: (fwd: Vec) => readonly Vec[] }

/**
 * 攻方正冲城门列阵。城是菱形，四座城门正对画面四角：两处阵地各占来向那一边的一个角，直冲自己那座门；营寨扎在这一边的中间。
 * 🔴 [2026-12-28 主人令「攻方要冲着城门行军，守方的出兵口要在城门前列阵」]
 * 🔴 [2026-12-28 主人「阵型可以摆正点吗，攻守双方，正冲着」] 攻方、城门、守方在同一条直线上，两军面对面（守方的朝向＝攻方反过来）；
 * 从最平的角度试起，能隔开 gap 就直接用最平的那个；城大放不满 gap 时，取两军隔得最远的那个角度（仍正冲城门、面对面）。
 * @param toward 来向：正左、正右、正上、正下之一
 */
export function siegeSites(army: { front: number; rear: number; half: number }, toward: Vec, ringHalf: number, gates: readonly [SiegeGate, SiegeGate], gap: number, w: number): { sites: [SiegeSite, SiegeSite]; camp: Vec } | null {
    const ringOf = (p: Vec): number => Math.abs(p.x) / TAC_TILE_W + Math.abs(p.y) / TAC_TILE_H;
    const siteAt = ({ at, out, foes }: SiegeGate, deg: number): { site: SiegeSite; block: TroopBlock; gap: number } | null => {
        const ax = Math.cos(deg * Math.PI / 180), ay = Math.sin(deg * Math.PI / 180);
        const fwd = { x: -Math.sign(out.x) * ax, y: -Math.sign(out.y) * ay }, side = { x: -fwd.y, y: fwd.x };
        if (-dot(fwd, out) < MIN_FACING) return null;
        const d = Math.min((FORMATION_HALF_W - ay * army.half - Math.abs(at.x)) / ax,
            (FORMATION_HALF_H - ax * army.half - Math.abs(at.y)) / ay) - army.rear;
        const base = { x: at.x - fwd.x * d, y: at.y - fwd.y * d };
        const front = { x: base.x + fwd.x * army.front, y: base.y + fwd.y * army.front };
        const clear = Math.min(...foes({ x: -fwd.x, y: -fwd.y }).map((q) => dot(q, fwd) - dot(front, fwd)));
        if (clear < MIN_SIEGE_GAP) return null;
        if ([-1, 0, 1].some((k) => ringOf({ x: front.x + side.x * army.half * k, y: front.y + side.y * army.half * k }) < ringHalf + CITY_GAP)) return null;
        return { site: { base, fwd, side }, block: { front, fwd, side, half: army.half, depth: army.front + army.rear }, gap: clear };
    };
    let best: { sites: [SiegeSite, SiegeSite]; camp: Vec; gap: number } | null = null;
    for (let deg = 1; deg < 90; deg++) {
        const a = siteAt(gates[0], deg), b = siteAt(gates[1], deg);
        if (!a || !b || !apart(a.block, b.block)) continue;
        // 营寨靠画面边，往里让到不压两边的阵地
        let camp: Vec | null = null;
        for (let d = toward.x ? CAMP_X : CAMP_Y; d > 0; d -= STEP) {
            const p = { x: toward.x * d, y: toward.y * d };
            if (ringOf(p) < ringHalf + w / TAC_TILE_W + CITY_GAP) break;
            if (clearOf(p, w, a.block) && clearOf(p, w, b.block)) { camp = p; break; }
        }
        if (!camp) continue;
        const pairGap = Math.min(a.gap, b.gap);
        if (pairGap >= gap) return { camp, sites: [a.site, b.site] };
        if (!best || pairGap > best.gap) best = { camp, sites: [a.site, b.site], gap: pairGap };
    }
    return best ? { camp: best.camp, sites: best.sites } : null;
}
