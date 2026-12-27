/**
 * 骑兵绕侧（2026-12-27 主人令「近战骑兵是第二排，或者第三排……如果前方有己方第一排的兵，能绕道第一排的边上再发起冲锋吗」）。
 *   · 谁绕：编在第二、三排的近战骑兵（战象、弓骑、器械、站岗的不算），第一排已经接敌、正前方又有第一排的人挡着。前面没人挡的照旧直冲。
 *   · 绕哪边：同队同边。哪头近走哪头；差不多近就往离第一排中心远的一头分；那头是水、出图或要塞就换另一头，两头都不行就不绕。
 *   · 怎么走：先贴着第一排背后横着走到头，再往前越过第一排，按平常速度；一越过去就重新挑最近的敌人，照 CAVALRY_CHARGE_MOVE 冲锋。
 *   · 什么时候不绕了：碰上敌人、被近身砍到、走不动、绕满 FLANK_MAX_SEC 秒、第一排没了。
 * 双方同一套判据，玩家本人与士兵相同。有城墙的攻城战只管城外第一波对打那段；晋级赛只管要塞外面。
 */
import type { Scene13WarLayer } from '../Scene13WarLayer';
import type { WarMan } from './Scene13Types';
import { WAR_TYPES } from '../../data/WarTypes';
import { canCharge } from './Scene13CombatMath';

const FLANK_MAX_SEC = 14;
const FLANK_REST_SEC = 15;        // 绕完一次隔这么久才可能再绕
const FLANK_FREE_SEC = 8;         // 绕过去以后这么久不归队、不受拴绳：不然又被拉回自己那一路
const FLANK_MAX_DIST = 750;
const PLAN_SEC = 0.3;
const BIN = 40, GAP_BINS = 4;     // 第一排里 160px 以上的空当才算到头（开局队与队之间的 120px 不算）
const MARGIN = 50, REAR_GAP = 40;
const FOE_NEAR = 100;

export interface FlankRun { f: 0 | 1; from: number; next: number; done?: number }
export interface FlankPlan {
    side: 1 | -1;
    ca: number; cl: number;       // 起步时本队的位置（纵、横）：边缘从这里往外找，不跟着队伍走
    ux: number; uy: number;       // 往敌方
    vx: number; vy: number;       // 横向
    edge: number;                 // 第一排这一头的横向坐标
    rear: number; front: number;  // 第一排（从本队到这一头）的后沿、前沿
}

/** 正在绕 */
export const flanking = (m: WarMan): boolean => !!m.flk && m.flk.done === undefined;
/** 正在绕，或刚绕过去还在冲 */
export const flankFree = (w: Scene13WarLayer, m: WarMan): boolean =>
    !!m.flk && m.flk.f === m.f && (m.flk.done === undefined || w.battleSec - m.flk.done < FLANK_FREE_SEC);

function finish(w: Scene13WarLayer, m: WarMan): void {
    m.flk!.done = w.battleSec;
    m.foe = null;                 // 原来盯的人在阵中间：到了边上重新挑最近的
    m.aimFoe = null;
    m.next = 0;
    m.aimT = 0;
    m.noFoeSec = 0;
}

/** 每帧一次：每 PLAN_SEC 秒重算各骑兵队的绕法，并让被挡住的人开始绕 */
export function stepCavalryFlank(w: Scene13WarLayer): void {
    if (w.battleSec < w.flankAt) return;
    w.flankAt = w.battleSec + PLAN_SEC;
    const walled = w.battleType === 'siege' && w.siegeWithWalls;
    if (walled && !w.outsideWave1Alive) { w.flankPlans.clear(); return; }
    const front: WarMan[][] = [[], []], engaged = [0, 0], squads = new Map<number, WarMan[]>();
    for (const m of w.men) {
        const sp = w.spawns[m.lane];
        if (!sp || m.hp <= 0 || m.siegeW || m.guardPost || m.march || m.rg) continue;
        if (walled ? w.insideRing(m.x, m.y) : w.inTournamentFort(m.x, m.y)) continue;
        if (sp.row <= 0) {
            front[m.f].push(m);
            if (m.foe && !('sprite' in m.foe)) engaged[m.f]++;
        } else if (canCharge(WAR_TYPES[m.key])) {
            const q = squads.get(m.lane);
            if (q) q.push(m); else squads.set(m.lane, [m]);
        }
    }
    for (const lane of w.flankPlans.keys()) if (!squads.has(lane)) w.flankPlans.delete(lane);
    for (const [lane, all] of squads) {
        const f = all[0].f, now = w.battleSec, old = all.some(flanking) ? w.flankPlans.get(lane) : undefined;
        const men = all.filter(m => m.f === f && (!m.flk || m.flk.f !== m.f || m.flk.done === undefined || now - m.flk.done > FLANK_REST_SEC));
        if (!men.length || front[f].length < 8 || (!old && engaged[f] < 3)) { w.flankPlans.delete(lane); continue; }
        const plan = makePlan(w, lane, men, front[f], old);
        if (!plan) { w.flankPlans.delete(lane); continue; }
        w.flankPlans.set(lane, plan);
        const { ux, uy, vx, vy } = plan;
        for (const m of men) {
            if (flanking(m) || m.st !== 0 || w.heroOrderPending(m)) continue;
            if (m.foe && !('sprite' in m.foe) && (m.foe.x - m.x) ** 2 + (m.foe.y - m.y) ** 2 < 130 * 130) continue;
            const blocked = front[f].some(o => {
                const dx = o.x - m.x, dy = o.y - m.y, da = dx * ux + dy * uy;
                return da > 8 && da < 500 && Math.abs(dx * vx + dy * vy) < 34;
            });
            if (blocked) m.flk = { f, from: now, next: now + (m.zid % 5) * 0.04 };
        }
    }
}

function makePlan(w: Scene13WarLayer, lane: number, men: WarMan[], front: WarMan[], old: FlankPlan | undefined): FlankPlan | null {
    const u = w.fwdOf(men[0]), v = w.sideOf(men[0]);
    const along = (m: { x: number; y: number }): number => m.x * u.x + m.y * u.y;
    const lat = (m: { x: number; y: number }): number => m.x * v.x + m.y * v.y;
    let ca = 0, cl = 0;
    for (const m of men) { ca += along(m); cl += lat(m); }
    ca /= men.length; cl /= men.length;
    if (old) ({ ca, cl } = old);
    // 本队前头的第一排，按横向分格
    const bins = new Map<number, number>();
    const line: { a: number; l: number }[] = [];
    let mid = 0;
    for (const o of front) {
        const a = along(o), l = lat(o);
        if (a < ca - 60 || a > ca + 700) continue;
        line.push({ a, l });
        mid += l;
        const b = Math.floor(l / BIN);
        bins.set(b, (bins.get(b) ?? 0) + 1);
    }
    if (line.length < 8) return null;
    mid /= line.length;
    const edgeOf = (side: 1 | -1): number => {
        let last = Math.floor(cl / BIN);
        for (let b = last, empty = 0; empty < GAP_BINS; b += side) {
            if ((bins.get(b) ?? 0) > 1) { last = b; empty = 0; } else empty++;
        }
        return (side > 0 ? last + 1 : last) * BIN;
    };
    const tryside = (side: 1 | -1): FlankPlan | null => {
        const edge = edgeOf(side);
        if ((edge - cl) * side > FLANK_MAX_DIST) return null;
        const lo = Math.min(cl, edge) - BIN, hi = Math.max(cl, edge) + BIN;
        const depth = line.filter(o => o.l >= lo && o.l <= hi).map(o => o.a).sort((p, q) => p - q);
        if (!depth.length) return null;
        const rear = depth[Math.floor(depth.length * 0.1)], fore = depth[Math.floor((depth.length - 1) * 0.9)];
        for (const a of [rear - REAR_GAP, (rear + fore) / 2, fore]) {
            const l = edge + side * (MARGIN + 45), x = u.x * a + v.x * l, y = u.y * a + v.y * l, [bx, by] = w.fieldBound(x, y);
            if (Math.abs(bx - x) + Math.abs(by - y) > 1 || w.terrainSpeedAt(x, y) < 0.5) return null;
            if (walledIn(w, x, y)) return null;
        }
        return { side, ca, cl, ux: u.x, uy: u.y, vx: v.x, vy: v.y, edge, rear, front: fore };
    };
    if (old) return tryside(old.side);   // 定了哪边就走到底
    const p = tryside(1), n = tryside(-1);
    if (!p || !n) return p ?? n;
    const dp = p.edge - cl, dn = cl - n.edge;
    if (Math.abs(dp - dn) > 120) return dp < dn ? p : n;
    if (Math.abs(cl - mid) > 60) return cl > mid ? p : n;
    return lane % 2 ? p : n;
}
const walledIn = (w: Scene13WarLayer, x: number, y: number): boolean =>
    w.battleType === 'siege' && w.siegeWithWalls ? w.insideRing(x, y) : w.inTournamentFort(x, y);

/** 正在绕的人这一帧该去的点；不在绕、或就在这一帧绕完，返回 null */
export function flankSpot(w: Scene13WarLayer, m: WarMan): [number, number] | null {
    const r = m.flk;
    if (!r || r.done !== undefined) return null;
    const p = w.flankPlans.get(m.lane), now = w.battleSec;
    if (r.f !== m.f) { m.flk = undefined; return null; }
    let over = !p || !!m.rg || now - r.from > FLANK_MAX_SEC || m.stuckT > 1;
    if (!over && m.hurtBy && m.hurtBy.hp > 0 && now - (m.hurtAt ?? -99) < 0.5
        && (m.hurtBy.x - m.x) ** 2 + (m.hurtBy.y - m.y) ** 2 < FOE_NEAR * FOE_NEAR) over = true;
    if (!over && now >= r.next) {
        r.next = now + 0.2;
        const foe = w.search(m, FOE_NEAR, 0, false);
        if (foe && !('sprite' in foe)) over = true;
    }
    if (over || !p) { finish(w, m); return null; }
    m.noFoeSec = 0;
    const a = m.x * p.ux + m.y * p.uy, l = m.x * p.vx + m.y * p.vy;
    const goalL = p.edge + p.side * (MARGIN + (m.zid % 5) * 22);   // 错开几路，免得排成一根线
    let ga: number, gl: number;
    if ((goalL - l) * p.side > 45) {
        gl = goalL;
        ga = Math.max(p.rear - REAR_GAP, a - 60);                  // 已经挤进第一排的退出来一点再横走
    } else {
        if (a >= p.front - 10) { finish(w, m); return null; }
        gl = (goalL - l) * p.side > 0 ? goalL : l;
        ga = p.front + 80;
    }
    return w.fieldBound(p.ux * ga + p.vx * gl, p.uy * ga + p.vy * gl);
}
