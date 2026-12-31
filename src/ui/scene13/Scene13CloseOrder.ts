/**
 * 步兵接战才散阵（2026-12-31 主人令「近战步兵要接战，才散阵」）。
 *   · 谁：近战步兵各队；步兵还列着阵时，主将队在阵中跟着走，不独自冲出去。骑兵、远程照旧看见敌人就动。
 *   · 什么时候接手：全军散开的那一刻（开局列阵、晋级赛后几批列阵、两波之间重新整队、城外列阵待敌），步兵不散，按当时的队形整块往前压。
 *   · 往哪走：正面有敌人就直着压上；敌人偏在一边，边走边往那边靠，不挤进旁边的自家队。
 *   · 什么时候散：本队有人碰上敌兵，全队散开迎战；主将队等任何一队步兵接战就散。
 *     另外几种不再硬撑：敌人绕到侧后、跟前没有敌兵、隔着城墙、走了 MAX_SEC 秒还没碰上（多半是被弓骑吊着）、只剩几个人。
 * 双方同一套，玩家与士兵相同（玩家本人点了地面就先听他的）。
 */
import type { Scene13WarLayer } from '../Scene13WarLayer';
import type { WarMan } from './Scene13Types';
import { rowClassOf } from '../../types/LegionRowOrder';
import { squadOf } from './Scene13Squads';

const CONTACT = 75;        // 敌兵离得这么近算碰上（近战够得着是 65）
const SEEK_R = 900;        // 这么远以内没有敌兵就不用再列着
const MAX_SEC = 20;
const MIN_MEN = 6;
const CHECK_SEC = 0.1;
const SIDE_GAP = 20;       // 往旁边靠时与邻队至少留的空

export interface CloseOrder {
    f: 0 | 1;
    /** 主将队：不看自己，等步兵接战 */
    lead: boolean;
    /** 阵前沿中点；每帧往前移 */
    x: number; y: number;
    /** 阵的朝向（定下就不转） */
    ux: number; uy: number;
    vx: number; vy: number;
    half: number; depth: number;
    spd: number;
    since: number;
    lagging: boolean;
    over?: boolean;
}

const isFoot = (w: Scene13WarLayer, m: WarMan): boolean => rowClassOf(m.key) === '步兵' && w.statsFor(m.key, m.f).rng <= 65;

/** 这些人正要散开：其中的近战步兵队（连同主将队）改为整块往前压。u＝阵的朝向，不给就用本方进军方向 */
export function holdFoot(w: Scene13WarLayer, men: readonly WarMan[], u?: { x: number; y: number }): void {
    const squads = new Map<number, WarMan[]>();
    for (const m of men) {
        if (m.hp <= 0 || m.siegeW || m.guardPost || m.co || m.unseen || m.lane < 0 || w.heroOrderPending(m)) continue;
        const id = squadOf(m), q = squads.get(id);
        if (q) q.push(m); else squads.set(id, [m]);
    }
    const foot = [Infinity, Infinity], made: CloseOrder[] = [];
    const make = (q: WarMan[], lead: boolean): void => {
        const f = q[0].f, d = u ?? w.fwdOf(q[0]);
        let a1 = -Infinity, a0 = Infinity, l0 = Infinity, l1 = -Infinity, spd = Infinity;
        for (const m of q) {
            const a = m.x * d.x + m.y * d.y, l = -m.x * d.y + m.y * d.x;
            a1 = Math.max(a1, a); a0 = Math.min(a0, a); l0 = Math.min(l0, l); l1 = Math.max(l1, l);
            if (!m.hero) spd = Math.min(spd, w.statsFor(m.key, f).spd);
        }
        if (spd === Infinity) return;
        const mid = (l0 + l1) / 2;
        const g: CloseOrder = { f, lead, x: a1 * d.x - mid * d.y, y: a1 * d.y + mid * d.x, ux: d.x, uy: d.y, vx: d.x, vy: d.y, half: (l1 - l0) / 2, depth: a1 - a0, spd, since: w.battleSec, lagging: false };
        const foe = ahead(w, g);
        if (!foe || foe.side || w.wallSeparates(q[0], foe.o)) return;
        for (const m of q) {
            m.co = { g, dep: a1 - (m.x * d.x + m.y * d.y), lat: -m.x * d.y + m.y * d.x - mid };
            m.march = true;
            m.port = null;
            m.stuckT = 0;
        }
        made.push(g);
        if (!lead) foot[f] = Math.min(foot[f], spd);
    };
    const leads: WarMan[][] = [];
    for (const q of squads.values()) {
        if (w.spawns[q[0].lane]?.commander || q.some(m => m.std)) leads.push(q);
        else if (q.length >= MIN_MEN && isFoot(w, q.find(m => !m.hero) ?? q[0])) make(q, false);
    }
    for (const q of leads) if (foot[q[0].f] < Infinity) make(q, true);
    for (const g of made) if (g.lead) g.spd = Math.min(g.spd, foot[g.f]);
    w.closeOrders.push(...made);
}

/** 阵前最近的敌兵；side＝他在侧后，正面对不上了 */
function ahead(w: Scene13WarLayer, g: CloseOrder): { o: WarMan; along: number; off: number; side: boolean } | null {
    let best: WarMan | null = null, bd = SEEK_R * SEEK_R, ba = 0, bo = 0;
    for (const o of w.men) {
        if (o.f === g.f || o.hp <= 0 || o.unseen || o.siegeW) continue;
        const dx = o.x - g.x, dy = o.y - g.y, a = dx * g.ux + dy * g.uy, l = -dx * g.uy + dy * g.ux;
        const off = Math.sign(l) * Math.max(0, Math.abs(l) - g.half), d = a * a + off * off;
        if (d < bd) { bd = d; best = o; ba = a; bo = off; }
    }
    return best && { o: best, along: ba, off: bo, side: ba < Math.abs(bo) * 0.6 };
}

/** 每帧一次：该散的散，没散的往前走 */
export function stepCloseOrder(w: Scene13WarLayer, dt: number): void {
    if (!w.closeOrders.length) return;
    const t = w.battleSec;
    if (t >= w.closeAt) {
        w.closeAt = t + CHECK_SEC;
        const squads = new Map<CloseOrder, WarMan[]>(w.closeOrders.map(g => [g, []]));
        for (const m of w.men) {
            if (!m.co) continue;
            const q = squads.get(m.co.g);
            // 倒戈、中计被打散、玩家点了地面的，不再算这一队的人
            if (!q || m.hp <= 0 || !m.march || m.f !== m.co.g.f || w.heroOrderPending(m)) { m.co = undefined; if (m.hp > 0) m.march = false; continue; }
            q.push(m);
        }
        const met = [false, false], footLeft = [0, 0];
        for (const [g, q] of squads) {
            const hit = q.some(m => m.st !== 0 || (!!m.foe && !('sprite' in m.foe) && (m.foe.x - m.x) ** 2 + (m.foe.y - m.y) ** 2 < CONTACT * CONTACT));
            const foe = ahead(w, g);
            g.over = hit || q.length < MIN_MEN || t - g.since > MAX_SEC || !foe || foe.side || w.wallSeparates(q[0], foe.o);
            if (!g.lead) { if (hit) met[g.f] = true; if (!g.over) footLeft[g.f]++; }
            if (g.over || !foe) continue;
            let off = 0;
            for (const m of q) { const [x, y] = closeSpot(w, m)!; if ((x - m.x) ** 2 + (y - m.y) ** 2 > 40 * 40) off++; }
            g.lagging = off > q.length * 0.15;
            // 敌人偏在一边：往那边靠，最多斜 45 度；那一侧紧挨着自家队就直走
            let k = Math.max(-1, Math.min(1, foe.off / Math.max(1, foe.along)));
            if (k && w.closeOrders.some(o => o !== g && o.f === g.f && !o.over && beside(g, o, Math.sign(k)))) k = 0;
            const n = Math.hypot(1, k);
            g.vx = (g.ux - g.uy * k) / n; g.vy = (g.uy + g.ux * k) / n;
        }
        for (const [g, q] of squads) {
            if (g.lead && (met[g.f] || !footLeft[g.f])) g.over = true;
            if (g.over) for (const m of q) scatter(m);
        }
        w.closeOrders = w.closeOrders.filter(g => !g.over);
    }
    for (const g of w.closeOrders) {
        const step = g.spd * (g.lagging ? 0.7 : 1) * dt;
        g.x += g.vx * step;
        g.y += g.vy * step;
    }
}
function beside(g: CloseOrder, o: CloseOrder, side: number): boolean {
    const dx = o.x - g.x, dy = o.y - g.y, a = dx * g.ux + dy * g.uy, l = (-dx * g.uy + dy * g.ux) * side;
    return l > 0 && l < g.half + o.half + SIDE_GAP && a < o.depth && a > -g.depth;
}
function scatter(m: WarMan): void {
    m.co = undefined;
    m.march = false;
    m.port = null;
    m.stuckT = 0;
    m.netT = 0;
    m.next = 0;
    m.aimT = (m.zid % 5) * 0.03;
}

/** 还列着阵的步兵这一帧该去的点；不在阵里返回 null */
export function closeSpot(w: Scene13WarLayer, m: WarMan): [number, number] | null {
    if (!m.co || !m.march) return null;
    const { g, dep, lat } = m.co;
    return w.fieldBound(g.x - g.ux * dep - g.uy * lat, g.y - g.uy * dep + g.ux * lat);
}
