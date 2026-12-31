/**
 * 骑兵绕侧（2026-12-27 主人令「近战骑兵是第二排，或者第三排……如果前方有己方第一排的兵，能绕道第一排的边上再发起冲锋吗」；
 *           2026-12-28 主人令「骑兵绕行，应该攻打对方的后排」「如果碰到了那么打也没关系」；
 *           2026-12-30 主人令「弓骑兵总是拥挤在一起，应该从两边包抄」）。
 *   · 两翼的近战骑兵（2026-12-31 主人令：中排骑兵开阵向两边展开）：离对方前排近了、或己方前排已接敌，就从外侧兜过去冲对方后排，碰上对方两翼骑兵先打。
 *   · 谁绕：① 两翼的和编在后排的近战骑兵（战象、器械、站岗的不算），第一排已经接敌、正前方又有第一排的人挡着；
 *          ② 弓骑兵（isHorseArcher，不限排次）：还没进射程开火、正前方被己方第一排或已在前方交战/射击的友军堵住时，同样从左右两翼包抄。
 *   · 主将队不绕（2026-12-31 主人令「主将队，不要绕路打」）：骑马、弓骑的主将队都从正面打，见 leadSquad。
 *   · 绕哪边：同队同边。优先不涉水的一头；哪头近走哪头；差不多近就往离阵线中心远的一头分；偏中的队按队号分给两翼；出图或撞城墙/要塞换另一头。
 *   · 怎么走：贴着己方阵线背后横着走到两翼外侧，再顺着侧翼往前包抄。近战骑兵绕过对方第一排、看见后排即冲锋；弓骑兵宽翼错开，绕到侧翼外沿、射程内够得着敌人即停下侧射（优先射后排，被贴身则自动回马射）。
 *   · 打谁：对方编在第二、三排的兵，先挑弓弩手一类远程兵，没有远程兵再挑别的，打完一个接着挑后排的；对方也绕出来的骑兵不算后排。后排没了照常找最近的。
 *   · 路上碰到前排：挡在正前面、或者被围住走不动，就打，打掉了接着绕；只是从旁边擦过、挨了一刀还走得动，不停。
 *   · 什么时候不绕了：绕满 FLANK_MAX_SEC 秒、两军阵线散了。
 * 双方同一套判据，玩家本人与士兵相同。有城墙的攻城战只管城外对打那段；晋级赛只管要塞外面。
 */
import type { Scene13WarLayer } from '../Scene13WarLayer';
import type { WarMan } from './Scene13Types';
import { squadOf } from './Scene13Squads';
import { WAR_TYPES } from '../../data/WarTypes';
import { canCharge, isHorseArcher, SPREAD_CAP } from './Scene13CombatMath';

const FLANK_MAX_SEC = 18;
const FLANK_REST_SEC = 15;        // 近战骑兵绕完一次隔这么久才可能再绕
const HA_FLANK_REST_SEC = 10;     // 弓骑兵重新拉翼包抄的冷却
const FLANK_FREE_SEC = 10;        // 绕过去以后这么久不归队、不受拴绳：不然又被拉回自己那一路
const FLANK_MAX_DIST = 900;
const WING_NEAR = 700;            // 两翼骑兵离对方前排这么近就开始兜
const PLAN_SEC = 0.3;
const BIN = 40, GAP_BINS = 4;     // 第一排里 160px 以上的空当才算到头（开局队与队之间的 120px 不算）
const MARGIN = 50, REAR_GAP = 40;
const TOUCH = 75;                 // 敌兵离得这么近、又在正前方，算挡路
const BAR_GIVE_UP = 110;          // 挡路的退到这么远就不追，接着绕
const PINNED_SEC = 0.5;           // 走不动这么久，算被围住

/** bar：路上挡道、正在打的敌兵；hunt：专打后排到这一刻为止，每挑中一个后排的兵就顺延 */
export interface FlankRun { f: 0 | 1; from: number; next: number; done?: number; bar?: WarMan; barAt?: number; hunt?: number }
export interface FlankPlan {
    side: 1 | -1;
    wet?: boolean;                // 这一侧绕行是否要涉水（选边时优先不涉水的一侧）
    ca: number; cl: number;       // 起步时本队的位置（纵、横）：边缘从这里往外找，不跟着队伍走
    ux: number; uy: number;       // 往敌方
    vx: number; vy: number;       // 横向
    edge: number;                 // 第一排这一头的横向坐标
    rear: number; front: number;  // 己方阵线（从本队到这一头）的后沿；要越过的最前沿（对方第一排的背后，没有就是己方前沿）
    deep: number;                 // 对方后排最深处；没有后排＝front
}

/** 主将队的兵（随主将队口上阵的观众兵不算）：不绕路，正面打 */
export const leadSquad = (w: Scene13WarLayer, m: WarMan): boolean => !m.vt && (!!m.leads || !!w.spawns[m.lane]?.commander);
/** 正在绕 */
export const flanking = (m: WarMan): boolean => !!m.flk && m.flk.done === undefined;
/** 正在绕，或刚绕过去还在冲 */
export const flankFree = (w: Scene13WarLayer, m: WarMan): boolean =>
    !!m.flk && m.flk.f === m.f && (m.flk.done === undefined || w.battleSec < Math.max(m.flk.done + FLANK_FREE_SEC, m.flk.hunt ?? 0));
/** 已经绕过去、正专打后排 */
export const hunting = (w: Scene13WarLayer, m: WarMan): boolean =>
    !!m.flk && m.flk.f === m.f && m.flk.done !== undefined && w.battleSec < (m.flk.hunt ?? 0);

/** 视野里最近的对方后排兵，先挑没被围满的；没有返回 null */
export function backPrey(w: Scene13WarLayer, m: WarMan, sight: number): WarMan | null {
    let best: WarMan | null = null, bd = sight * sight, free: WarMan | null = null, fd = bd;
    for (const o of w.backRow[m.f]) {
        if (o.hp <= 0 || o.f === m.f || o.unseen || flankFree(w, o)) continue;
        const d = (o.x - m.x) ** 2 + (o.y - m.y) ** 2;
        if (d >= bd && (d >= fd || o.claims >= SPREAD_CAP)) continue;
        if (w.wallSeparates(m, o)) continue;
        if (d < bd) { bd = d; best = o; }
        if (d < fd && o.claims < SPREAD_CAP) { fd = d; free = o; }
    }
    const prey = free ?? best;
    if (prey && m.flk) m.flk.hunt = w.battleSec + FLANK_FREE_SEC;
    return prey;
}
/** 敌兵 o 是不是正挡着去路 (gx, gy) */
export const inWay = (m: WarMan, o: WarMan, gx: number, gy: number): boolean => {
    const dx = o.x - m.x, dy = o.y - m.y, d = Math.hypot(dx, dy), g = Math.hypot(gx - m.x, gy - m.y);
    return d < TOUCH && (dx * (gx - m.x) + dy * (gy - m.y)) > 0.75 * d * g;
};
/** 专打后排时，贴身砍过来的 o 要不要先还手：他挡着去路，或自己被围住走不动 */
export const mustAnswer = (m: WarMan, o: WarMan): boolean =>
    m.stuckT > PINNED_SEC || !m.foe || inWay(m, o, m.foe.x, m.foe.y);

function finish(w: Scene13WarLayer, m: WarMan): void {
    m.flk!.done = w.battleSec;
    m.flk!.hunt = w.battleSec + FLANK_FREE_SEC;
    m.foe = null;                 // 原来盯的人在阵中间：绕过去重新挑
    m.aimFoe = null;
    m.next = 0;
    m.aimT = 0;
    m.noFoeSec = 0;
}

/** 每帧一次：每 PLAN_SEC 秒重算各骑兵队（近战骑兵＋弓骑兵）的绕法，并让被挡住的人开始绕 */
export function stepCavalryFlank(w: Scene13WarLayer): void {
    if (w.battleSec < w.flankAt) return;
    w.flankAt = w.battleSec + PLAN_SEC;
    const walled = w.battleType === 'siege' && w.siegeWithWalls;
    if (walled && !w.outsideWave1Alive) { w.flankPlans.clear(); w.backRow = [[], []]; return; }
    w.backRow = [[], []];
    const front: WarMan[][] = [[], []], wall: WarMan[][] = [[], []];
    const engaged = [0, 0], wallEngaged = [0, 0];
    const squads = new Map<number, WarMan[]>();
    for (const m of w.men) {
        const sp = w.spawns[m.lane];
        if (!sp || m.hp <= 0 || m.siegeW || m.guardPost || (m.march && !m.co) || m.rg) continue;
        if (walled ? w.insideRing(m.x, m.y) : w.inTournamentFort(m.x, m.y)) continue;
        const wt = WAR_TYPES[m.key];
        const hasFoe = !!m.foe && !('sprite' in m.foe);
        // 已经绕出去在两翼的弓骑不算中路人墙（防 edge 滚雪球越推越宽）
        const inCenter = !flankFree(w, m);
        const fighting = inCenter && (m.st !== 0 || (hasFoe && (m.foe!.x - m.x) ** 2 + (m.foe!.y - m.y) ** 2 < 240 * 240));
        if (sp.wing) {
            // 两翼自成一路：不算己方人墙，也不当对方要冲的后排
        } else if (sp.row <= 0) {
            front[m.f].push(m);
            if (inCenter) wall[m.f].push(m);
            if (hasFoe) engaged[m.f]++;
            if (inCenter && (hasFoe || m.st !== 0)) wallEngaged[m.f]++;
        } else {
            w.backRow[1 - m.f as 0 | 1].push(m);
            if (fighting) { wall[m.f].push(m); wallEngaged[m.f]++; }
        }
        if (!leadSquad(w, m) && (((sp.wing || sp.row > 0) && canCharge(wt)) || isHorseArcher(wt))) {
            const sq = squadOf(m), q = squads.get(sq);
            if (q) q.push(m); else squads.set(sq, [m]);
        }
    }
    // 后排有远程兵就只盯远程兵：同在后排的步骑挡路才打
    for (const f of [0, 1] as const) {
        const shooters = w.backRow[f].filter(o => !o.siegeW && w.statsFor(o.key, o.f, o.hero === true).rng > 65);
        if (shooters.length) w.backRow[f] = shooters;
    }
    for (const lane of w.flankPlans.keys()) if (!squads.has(lane)) w.flankPlans.delete(lane);
    for (const [lane, all] of squads) {
        const f = all[0].f, now = w.battleSec, old = all.some(flanking) ? w.flankPlans.get(lane) : undefined;
        const isHA = isHorseArcher(WAR_TYPES[all[0].key]);
        const restSec = isHA ? HA_FLANK_REST_SEC : FLANK_REST_SEC;
        const line = isHA ? wall[f] : front[f];
        const eng = isHA ? wallEngaged[f] : engaged[f];
        const men = all.filter(m => m.f === f && (!m.flk || m.flk.f !== m.f || m.flk.done === undefined || now - m.flk.done > restSec));
        const wing = !isHA && !!w.spawns[all[0].lane]?.wing;
        if (!men.length || line.length < 8 || (!old && eng < 3 && !(wing && closing(w, men, front[1 - f])))) { w.flankPlans.delete(lane); continue; }
        const plan = makePlan(w, lane, men, line, front[1 - f], w.backRow[f], old, isHA, wing);
        if (!plan) { w.flankPlans.delete(lane); continue; }
        w.flankPlans.set(lane, plan);
        const { ux, uy, vx, vy } = plan;
        const maxDa = isHA ? 240 : 500;
        const latHit = isHA ? 38 : 34;
        for (const m of men) {
            if (flanking(m) || m.st !== 0 || m.kiting || w.heroOrderPending(m)) continue;
            const keepR = isHA ? w.statsFor(m.key, m.f, m.hero === true).rng : 130;
            if (m.foe && !('sprite' in m.foe) && (m.foe.x - m.x) ** 2 + (m.foe.y - m.y) ** 2 < keepR * keepR) continue;
            // 两翼本来就在外侧，没有自家人挡着：直接兜
            const blocked = wing || line.some(o => {
                if (o === m) return false;
                const dx = o.x - m.x, dy = o.y - m.y, da = dx * ux + dy * uy;
                return da > 8 && da < maxDa && Math.abs(dx * vx + dy * vy) < latHit;
            });
            if (blocked) m.flk = { f, from: now, next: now + (m.zid % 5) * 0.04 };
        }
    }
}

function closing(w: Scene13WarLayer, men: WarMan[], foes: WarMan[]): boolean {
    if (!foes.length) return false;
    const u = w.fwdOf(men[0]), mean = (q: WarMan[]): number => q.reduce((s, m) => s + m.x * u.x + m.y * u.y, 0) / q.length;
    return mean(foes) - mean(men) < WING_NEAR;
}

function makePlan(w: Scene13WarLayer, lane: number, men: WarMan[], front: WarMan[], foes: WarMan[], back: WarMan[], old: FlankPlan | undefined, allowWet: boolean, wing: boolean): FlankPlan | null {
    const u = w.fwdOf(men[0]), v = w.sideOf(men[0]);
    const along = (m: { x: number; y: number }): number => m.x * u.x + m.y * u.y;
    const lat = (m: { x: number; y: number }): number => m.x * v.x + m.y * v.y;
    let ca = 0, cl = 0;
    for (const m of men) { ca += along(m); cl += lat(m); }
    ca /= men.length; cl /= men.length;
    if (old) ({ ca, cl } = old);
    // 本队前头的人墙，按横向分格；对方有后排可打，就把对方第一排也算进要绕过去的一段
    const own = new Map<number, number>(), both = new Map<number, number>();
    const line: { a: number; l: number }[] = [], far: { a: number; l: number }[] = [], deep: number[] = [];
    let mid = 0;
    const add = (q: { a: number; l: number }[], o: WarMan, ...bins: Map<number, number>[]): number => {
        const a = along(o), l = lat(o);
        if (a < ca - 60 || a > ca + 700) return 0;
        q.push({ a, l });
        const b = Math.floor(l / BIN);
        for (const n of bins) n.set(b, (n.get(b) ?? 0) + 1);
        return l;
    };
    for (const o of front) mid += add(line, o, own, both);
    if (line.length < 8) return null;
    mid /= line.length;
    for (const o of back) {
        const a = along(o);
        if (a > ca && a < ca + 1400 && Math.abs(lat(o) - cl) < 1100 && !flankFree(w, o)) deep.push(a);
    }
    if (deep.length) for (const o of foes) add(far, o, both);
    deep.sort((p, q) => p - q);
    const edgeOf = (side: 1 | -1, bins: Map<number, number>): number => {
        let last = Math.floor(cl / BIN);
        for (let b = last, empty = 0; empty < GAP_BINS; b += side) {
            if ((bins.get(b) ?? 0) > 1) { last = b; empty = 0; } else empty++;
        }
        return (side > 0 ? last + 1 : last) * BIN;
    };
    const tryside = (side: 1 | -1): FlankPlan | null => {
        // 优先不涉水且绕过对方第一排，其次绕过自己这一排；实在两侧都跨河时，弓骑允许涉水包抄
        const a = far.length ? trySpan(side, edgeOf(side, both), true) : null;
        const b = trySpan(side, edgeOf(side, own), false);
        if (a && !a.wet) return a;
        if (b && !b.wet) return b;
        return a ?? b;
    };
    const trySpan = (side: 1 | -1, edge: number, past: boolean): FlankPlan | null => {
        if ((edge - cl) * side > FLANK_MAX_DIST) return null;
        // 两翼的量整条阵线：只量外侧那一条看不见里面的对方前排，齐着自家前沿就当绕过去了
        const lo = wing ? -Infinity : Math.min(cl, edge) - BIN, hi = wing ? Infinity : Math.max(cl, edge) + BIN;
        const span = (q: { a: number; l: number }[]): number[] => q.filter(o => o.l >= lo && o.l <= hi).map(o => o.a).sort((p, q) => p - q);
        const depth = span(line), beyond = past ? span(far) : [];
        if (!depth.length) return null;
        const pick = (q: number[], k: number): number => q[Math.floor((q.length - 1) * k)];
        const rear = pick(depth, 0.1), fore = Math.max(pick(depth, 0.9), beyond.length ? pick(beyond, 0.9) : -Infinity);
        let wet = false;
        for (const a of [rear - REAR_GAP, (rear + fore) / 2, fore]) {
            const l = edge + side * (MARGIN + 45), x = u.x * a + v.x * l, y = u.y * a + v.y * l, [bx, by] = w.fieldBound(x, y);
            if (Math.abs(bx - x) + Math.abs(by - y) > 1 || walledIn(w, x, y)) return null;
            if (w.terrainSpeedAt(x, y) < 0.5) {
                if (!allowWet) return null;
                wet = true;
            }
        }
        return { side, wet: wet || undefined, ca, cl, ux: u.x, uy: u.y, vx: v.x, vy: v.y, edge, rear, front: fore, deep: deep.length ? Math.max(fore, pick(deep, 0.8)) : fore };
    };
    if (wing) {   // 两翼的走自己那一侧，从两军最外沿之外兜
        const side: 1 | -1 = old?.side ?? (cl > mid ? 1 : -1);
        let edge = cl;
        for (const o of [...line, ...far]) if ((o.l - edge) * side > 0) edge = o.l;
        return trySpan(side, edge, true);
    }
    if (old) return tryside(old.side);   // 定了哪边就走到底
    const p = tryside(1), n = tryside(-1);
    if (!p || !n) return p ?? n;
    if (!!p.wet !== !!n.wet) return p.wet ? n : p;
    const dp = p.edge - cl, dn = cl - n.edge;
    if (Math.abs(dp - dn) > 120) return dp < dn ? p : n;
    if (Math.abs(cl - mid) > 60) return cl > mid ? p : n;
    return lane % 2 ? p : n;
}
const walledIn = (w: Scene13WarLayer, x: number, y: number): boolean =>
    w.battleType === 'siege' && w.siegeWithWalls ? w.insideRing(x, y) : w.inTournamentFort(x, y);

/** 先打挡路的 o，打完再接着绕 */
function clearWay(w: Scene13WarLayer, m: WarMan, o: WarMan): null {
    m.flk!.bar = o;
    m.flk!.barAt = w.battleSec;
    m.foe = o;
    m.next = 0.2;
    m.stuckT = 0;
    return null;
}

/** 正在绕的人这一帧该去的点；不在绕、停下打挡路的、或就在这一帧绕完，返回 null */
export function flankSpot(w: Scene13WarLayer, m: WarMan, sight: number): [number, number] | null {
    const r = m.flk;
    if (!r || r.done !== undefined) return null;
    const p = w.flankPlans.get(squadOf(m)), now = w.battleSec;
    if (r.f !== m.f) { m.flk = undefined; return null; }
    if (m.foe && !('sprite' in m.foe) && m.foe.hp > 0 && m.foe.f !== m.f
        && (m.foe.x - m.x) ** 2 + (m.foe.y - m.y) ** 2 < TOUCH * TOUCH) {
        if (!r.bar) r.barAt = now;
        r.bar = m.foe;
        return null;
    }
    if (r.bar) {
        if (r.bar.hp > 0 && r.bar.f !== m.f && m.foe === r.bar && (r.bar.x - m.x) ** 2 + (r.bar.y - m.y) ** 2 < BAR_GIVE_UP ** 2) return null;
        r.from += now - (r.barAt ?? now);
        r.bar = undefined;
    }
    const over = !p || !!m.rg || now - r.from > FLANK_MAX_SEC || m.stuckT > 1;
    if (over || !p) { finish(w, m); return null; }
    m.noFoeSec = 0;
    if (m.stuckT > PINNED_SEC && m.hurtBy && m.hurtBy.hp > 0 && m.hurtBy.f !== m.f && now - (m.hurtAt ?? -99) < 0.5
        && (m.hurtBy.x - m.x) ** 2 + (m.hurtBy.y - m.y) ** 2 < TOUCH * TOUCH) return clearWay(w, m, m.hurtBy);
    const ranged = isHorseArcher(WAR_TYPES[m.key]);
    const a = m.x * p.ux + m.y * p.uy, l = m.x * p.vx + m.y * p.vy;
    const goalL = p.edge + p.side * (MARGIN + (ranged ? (m.zid % 6) * 24 : (m.zid % 5) * 22));   // 错开几路，免得排成一根线
    let ga: number, gl: number;
    const look = now >= r.next;
    if (look) r.next = now + 0.2;
    if ((goalL - l) * p.side > (ranged ? 60 : 45)) {
        gl = goalL;
        ga = Math.max(p.rear - REAR_GAP, a - 60);                  // 已经挤进前排的退出来一点再横走
    } else {
        if (ranged) {
            // 弓骑兵已绕到侧翼外侧：射程内够得着敌人就展开侧射（优先后排），不必顶到脸上白刃
            const rng = w.statsFor(m.key, m.f, m.hero === true).rng;
            if (a >= p.front - 10 || (a >= p.rear - 40 && look && (backPrey(w, m, rng) || w.search(m, rng, 0, false)))) {
                finish(w, m);
                return null;
            }
        } else if (a >= p.front - 10 && (a >= p.deep - 10 || (look && backPrey(w, m, sight)))) {
            // 近战骑兵过了对方第一排：看见后排就冲，看不见再往里走，走到最深处还没有就算绕完
            finish(w, m);
            return null;
        }
        gl = (goalL - l) * p.side > 0 ? goalL : l;
        ga = Math.max(p.front, a) + 80;
    }
    const spot = w.fieldBound(p.ux * ga + p.vx * gl, p.uy * ga + p.vy * gl);
    if (look) {
        const foe = w.search(m, TOUCH, 0, false);
        if (foe && !('sprite' in foe) && inWay(m, foe, spot[0], spot[1])) return clearWay(w, m, foe);
    }
    return spot;
}
