/**
 * 重新整队（2026-12-26 主人令「做，从重新整队开始」）：打完眼前这批敌人、下一批还没到的空档，本方就近重排成阵，再一起压上。
 *   · 什么时候整：本方接过战，满 QUIET_SEC 秒没人在打，最近的敌人也在 START_GAP 以外。附近自己人还在打也不整；接敌或挨打的超过几个人就当场散开迎战，零星一两个不散（2026-12-30）。
 *   · 往哪里整：主将队居中，其他队在两侧，前后排照原编制，开阵在两翼的队仍排在最外侧；阵位放在人群前方，谁也不往回走（10-27 主人令「不要往回找队」）。
 *   · 怎么补位：活着的人重新分位，前排站满，最后一排居中，不留死人空位；新位子写回 dep/slotY，之后归队也按它。
 *   · 整多久：最多 FORM_MAX_SEC 秒，没排齐也走；走的时候迁就最慢的兵，掉队的人多就放慢等一等。
 *   · 不抖：每人一个互不重叠的固定位子，到了就站定；整队中的人不吃推挤（同开局列阵推进）。
 * 只管野战和晋级赛的城外；有城墙的攻城战、城里的兵、攻城器械、站岗的都不整。双方同一套判据。
 */
import type { Scene13WarLayer } from '../Scene13WarLayer';
import type { WarMan } from './Scene13Types';
import { TAC_TILE_W } from './Scene13GroundLayerGL';
import { marchDepthSpacingOf, marchSpacingOf } from './Scene13UnitTables';
import { squadOf } from './Scene13Squads';
import { teamOf } from './Scene13SquadFlag';
import { holdFoot } from './Scene13CloseOrder';

const QUIET_SEC = 0.8;
const START_GAP = 580;
const FORM_MAX_SEC = 7;
const COOLDOWN_SEC = 8;
const MIN_MEN = 60;
const GATHER_R = 1100;        // 离大队太远的不叫回来，照旧各自寻敌
const BLOCK_GAP = 48, ROW_GAP = 90, ROW_MAX_W = 3200;
const FORT_NEAR = 23;         // 离敌要塞城心不到这么多格就不整、整好的也散开攻城（外圈墙在 20.5 格）

export interface Regroup {
    phase: 'forming' | 'advance';
    since: number;
    /** 阵前沿中点；整队时不动，开走后每帧往前移 */
    x: number; y: number;
    /** 阵的朝向（定下就不转） */
    ux: number; uy: number;
    /** 开走后的行进方向 */
    vx: number; vy: number;
    /** 全阵脸朝哪（8 向） */
    dir: number;
    checkAt: number;
    guide: WarMan | null;
    lagging: boolean;
    /** 本阵最慢的兵的速度 */
    spd: number;
}
export interface RegroupState { fought: boolean; hotAt: number; endAt: number; tryAt: number }
export const newRegroupState = (): RegroupState => ({ fought: false, hotAt: -99, endAt: -99, tryAt: 0 });

/** 每帧一次：该散的散、该整的整、整好的往前走 */
export function stepRegroup(w: Scene13WarLayer, dt: number): void {
    const n = [0, 0], hot = [0, 0], now = w.battleSec;
    for (const m of w.men) {
        if (m.hp <= 0 || m.siegeW || m.guardPost) continue;
        n[m.f]++;
        if (m.foe || (m.hurtAt !== undefined && now - m.hurtAt < 0.4)) hot[m.f]++;
    }
    for (const f of [0, 1] as const) {
        const st = w.regroupState[f], g = w.regroup[f];
        if (hot[f] > Math.min(4, Math.max(1, Math.floor(n[f] * 0.005)))) {
            st.fought = true;
            st.hotAt = now;
            if (g) release(w, f);
        } else if (g) {
            advance(w, f, g, dt);
        } else if (st.fought && n[f] >= MIN_MEN && now >= st.tryAt && now - st.hotAt >= QUIET_SEC && now - st.endAt >= COOLDOWN_SEC) {
            st.tryAt = now + 0.5;
            start(w, f, n);
        }
    }
}

/** 整队中的人这一帧该去的点；不在整队里返回 null */
export function regroupSpot(w: Scene13WarLayer, m: WarMan): [number, number] | null {
    const r = m.rg;
    if (!r) return null;
    const g = r.g;
    if (g !== w.regroup[m.f]) { m.rg = undefined; return null; }   // 散了，或人倒戈了
    if (g.phase === 'forming') {
        if (!r.held && m.stuckT > 0.4 && now(g, w) > 1) r.held = true;   // 被树石房屋顶住，走不到位子：就地站好
        if (r.held) return [m.x, m.y];
    }
    let x = g.x - g.ux * r.dep - g.uy * r.lat, y = g.y - g.uy * r.dep + g.ux * r.lat;
    const back = (x - m.x) * g.ux + (y - m.y) * g.uy;
    if (back < 0) {                                                    // 站在自己位子前面的不退，等阵走上来
        if (g.phase === 'advance') return [m.x, m.y];                  // 阵在走，横着一点点挪就是抖：站住等
        x -= g.ux * back; y -= g.uy * back;
    }
    return w.fieldBound(x, y);
}
const now = (g: Regroup, w: Scene13WarLayer): number => w.battleSec - g.since;

function release(w: Scene13WarLayer, f: 0 | 1): void {
    const g = w.regroup[f], ranks: WarMan[] = [];
    w.regroup[f] = null;
    w.regroupState[f].endAt = w.battleSec;
    for (const m of w.men) {
        if (m.f !== f || !m.rg) continue;
        ranks.push(m);
        m.rg = undefined;
        m.stuckT = 0;
        m.netT = 0;
        m.aimT = (m.zid % 5) * 0.03;
    }
    // 排好了的步兵接战才散；还在排队就遇敌的，位子没站齐，照旧散开迎战
    if (g?.phase === 'advance') holdFoot(w, ranks, { x: g.ux, y: g.uy });
}

function advance(w: Scene13WarLayer, f: 0 | 1, g: Regroup, dt: number): void {
    const t = w.battleSec;
    if (t >= g.checkAt) {
        g.checkAt = t + 0.25;
        let total = 0, off = 0, slow = Infinity, guide: WarMan | null = null, gd = Infinity;
        for (const m of w.men) {
            if (m.rg?.g !== g || m.hp <= 0) continue;
            total++;
            const s = regroupSpot(w, m);
            if (s && Math.hypot(s[0] - m.x, s[1] - m.y) > (g.phase === 'forming' ? 2 : 40)) off++;
            slow = Math.min(slow, w.statsFor(m.key, f, false).spd);
            const c = Math.abs(m.rg.lat) + m.rg.dep;
            if (c < gd) { gd = c; guide = m; }
        }
        if (!guide || total < MIN_MEN / 2) return release(w, f);
        g.guide = guide;
        g.lagging = off > total * 0.1;
        if (g.phase === 'forming' && (off <= total * 0.05 || t - g.since >= FORM_MAX_SEC)) { g.phase = 'advance'; g.since = t; }
        const goal = enemyNear(w, f, g.x, g.y);
        if (!goal || (w.tournament && (w.tournamentRingR(1 - f, g.x, g.y) < FORT_NEAR || w.tournamentIntruderFor(guide, guide)))) return release(w, f);
        if (g.phase === 'advance') {
            const dx = goal.x - g.x, dy = goal.y - g.y, d = Math.hypot(dx, dy) || 1;
            // 敌人绕到侧后、或走了一分钟还没碰上：散开各自寻敌
            if ((dx * g.ux + dy * g.uy) / d < 0.5 || t - g.since > 60) return release(w, f);
            const [vx, vy] = w.wadeDir(guide, dx / d, dy / d, d, 0.25);   // 领头的绕水走，全阵跟着
            const mx = g.vx * 0.6 + vx * 0.4, my = g.vy * 0.6 + vy * 0.4, ml = Math.hypot(mx, my) || 1;
            g.vx = mx / ml; g.vy = my / ml;
            g.dir = w.dir8Hyst(g.dir, g.vx, g.vy);
        }
        g.spd = slow;
    }
    if (g.phase !== 'advance') return;
    const step = g.spd * (g.lagging ? 0.7 : 1) * dt;
    g.x += g.vx * step;
    g.y += g.vy * step;
}

/** 离 (x,y) 最近的敌人那一片的中心；场上没有就朝对方出兵的地方 */
function enemyNear(w: Scene13WarLayer, f: 0 | 1, x: number, y: number): { x: number; y: number } | null {
    let best: WarMan | null = null, bd = Infinity;
    for (const o of w.men) {
        if (o.f === f || o.hp <= 0 || o.unseen) continue;
        const d = (o.x - x) ** 2 + (o.y - y) ** 2;
        if (d < bd) { bd = d; best = o; }
    }
    if (!best) return w.spawnBases?.[1 - f] ?? null;
    let sx = 0, sy = 0, n = 0;
    for (const o of w.men) if (o.f !== f && o.hp > 0 && !o.unseen && Math.abs(o.x - best.x) < 500 && Math.abs(o.y - best.y) < 500) { sx += o.x; sy += o.y; n++; }
    return { x: sx / n, y: sy / n };
}

interface Block { men: WarMan[]; row: number; wing: boolean; commander: boolean; files: number; sp: number; spDep: number; w: number; d: number; lat: number }

function start(w: Scene13WarLayer, f: 0 | 1, n: number[]): void {
    let foes = 0;
    for (const s of w.troopPools) if (s.f !== f) foes += Math.max(0, s.pool);
    if (foes + n[1 - f] < Math.max(40, n[f] * 0.08)) return;   // 对方只剩零星几个：直接去收尾，不停下来排队
    let men = w.men.filter(m => m.f === f && m.hp > 0 && m.lane >= 0 && !m.siegeW && !m.guardPost && !m.march && !m.foe
        && !w.heroOrderPending(m) && !(w.playerCmd === 'hold' && (m === w.heroMan || w.playerCtlLanes.has(m.lane))) && !w.inTournamentFort(m.x, m.y));
    const std = men.find(m => m.std) ?? null;
    let cx = 0, cy = 0;
    for (let pass = 0; pass < 3 && men.length; pass++) {
        cx = men.reduce((s, m) => s + m.x, 0) / men.length;
        cy = men.reduce((s, m) => s + m.y, 0) / men.length;
        men = men.filter(m => (m.x - cx) ** 2 + (m.y - cy) ** 2 < GATHER_R * GATHER_R);
    }
    if (men.length < MIN_MEN) return;
    // 大队范围 GATHER_R 内只要仍有任一友军正在交战或刚挨打，绝不触发全军整队
    for (const m of w.men) {
        if (m.f !== f || m.hp <= 0 || m.siegeW || m.guardPost) continue;
        if ((m.x - cx) ** 2 + (m.y - cy) ** 2 >= GATHER_R * GATHER_R) continue;
        if (m.foe || (m.hurtAt !== undefined && w.battleSec - m.hurtAt < 0.6)) return;
    }
    // 先按大队四至外扩筛一遍，真近的才逐个量
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const m of men) { x0 = Math.min(x0, m.x); x1 = Math.max(x1, m.x); y0 = Math.min(y0, m.y); y1 = Math.max(y1, m.y); }
    for (const o of w.men) {
        if (o.f === f || o.hp <= 0 || o.unseen || o.x < x0 - START_GAP || o.x > x1 + START_GAP || o.y < y0 - START_GAP || o.y > y1 + START_GAP) continue;
        for (let i = 0; i < men.length; i += 2) if ((o.x - men[i].x) ** 2 + (o.y - men[i].y) ** 2 < START_GAP * START_GAP) return;
    }
    const goal = enemyNear(w, f, cx, cy);
    if (!goal || (w.tournament && (w.tournamentRingR(1 - f, cx, cy) < FORT_NEAR + 3 || w.tournamentIntruderFor(men[0], men[0])))) return;

    // 朝向取离敌人方向最近的八方之一，阵线横平竖直，和兵的脸向对得上
    const a = Math.round(Math.atan2(goal.y - cy, goal.x - cx) / (Math.PI / 4)) * (Math.PI / 4);
    const ux = Math.cos(a), uy = Math.sin(a);
    const along = (m: { x: number; y: number }): number => m.x * ux + m.y * uy;
    const lat = (m: { x: number; y: number }): number => -m.x * uy + m.y * ux;

    const { rows, wings, mid } = layRows(w, f, men, lat, along);
    const slots: { m: WarMan; dep: number; lat: number; inDep: number; inLat: number }[] = [];
    let front = 0, half = 0, midDep = -1;
    /** b 队摆在第 dep 深、左沿 left 处 */
    const place = (b: Block, dep: number, left: number): void => {
        b.men.sort((p, q) => along(q) - along(p));   // 靠前的人站前排，同排里左边的人站左边：路最短、不交叉
        for (let k = 0, r = 0; k < b.men.length; k += b.files, r++) {
            const rank = b.men.slice(k, k + b.files).sort((p, q) => lat(p) - lat(q));
            rank.forEach((m, i) => {
                const inLat = (i - (rank.length - 1) / 2) * b.sp;
                slots.push({ m, dep: dep + r * b.spDep, lat: left + b.w / 2 + inLat, inDep: r * b.spDep, inLat });
            });
        }
    };
    for (const row of rows) {
        const width = row.reduce((s, b) => s + b.w, 0) + BLOCK_GAP * (row.length - 1);
        let left = -width / 2, deep = 0;
        for (const b of row) {
            place(b, front, left);
            left += b.w + BLOCK_GAP;
            deep = Math.max(deep, b.d);
        }
        half = Math.max(half, width / 2);
        if (row === mid) midDep = front + deep / 2;
        front += deep + ROW_GAP;
    }
    // 两翼：左右各一列，中点和中排对齐；没有中排就对着全阵正中
    if (midDep < 0) midDep = Math.max(0, front - ROW_GAP) / 2;
    wings.sort((p, q) => p.lat - q.lat);
    const cutAt = Math.ceil(wings.length / 2);
    for (const [col, dir] of [[wings.slice(0, cutAt), -1], [wings.slice(cutAt), 1]] as const) {
        let dep = Math.max(0, midDep - (col.reduce((s, b) => s + b.d + ROW_GAP, 0) - ROW_GAP) / 2);
        for (const b of col) {
            place(b, dep, dir > 0 ? half + BLOCK_GAP : -half - BLOCK_GAP - b.w);
            dep += b.d + ROW_GAP;
        }
    }
    // 前沿往前放到九成的人都不用后退，但不超出最前的人 400px，也不顶到敌人跟前
    const need = slots.map(s => along(s.m) + s.dep).sort((p, q) => p - q);
    const n90 = need[Math.floor(need.length * 0.9)], last = need[need.length - 1];
    const p = Math.min(last - n90 < 60 ? last : n90, Math.max(...men.map(along)) + 400, along(goal) - START_GAP + 150);
    const midLat = lat({ x: cx, y: cy });
    const q = std ? Math.max(midLat - 300, Math.min(midLat + 300, lat(std))) : midLat;
    const [x, y] = clearGround(w, ux, uy, p, q, slots);

    const g: Regroup = { phase: 'forming', since: w.battleSec, x, y, ux, uy, vx: ux, vy: uy, dir: w.dir8(ux, uy), spd: 0, checkAt: w.battleSec, guide: null, lagging: false };
    w.regroup[f] = g;
    let off = 0;
    // 整队合编时同步合并入列士兵的分队号 m.sq（全员入列则归回基础队号），防散开后 dep/slotY 与分队错位
    const joined = new Set(slots.map(s => s.m));
    const minSqByLane = new Map<number, number>();
    const allInByLane = new Map<number, boolean>();
    for (const s of slots) {
        const l = s.m.lane, sq = squadOf(s.m), cur = minSqByLane.get(l);
        if (cur === undefined || sq < cur) minSqByLane.set(l, sq);
        allInByLane.set(l, true);
    }
    for (const m of w.men) {
        if (m.f === f && m.hp > 0 && m.lane >= 0 && !m.siegeW && !m.hero && allInByLane.has(m.lane) && !joined.has(m)) {
            allInByLane.set(m.lane, false);
        }
    }
    let sqChanged = false;
    // 横向轴在本方口径里可能反着：写回 slotY 时按它的正负
    for (const s of slots) {
        const l = s.m.lane;
        const nextSq = allInByLane.get(l) ? undefined : minSqByLane.get(l);
        const normSq = nextSq === l ? undefined : nextSq;
        if (s.m.sq !== normSq) { s.m.sq = normSq; sqChanged = true; }
        const side = w.sideOf(s.m), fwd = w.fwdOf(s.m);
        s.m.dep = s.inDep;
        s.m.slotY = side.x * -fwd.y + side.y * fwd.x < 0 ? -s.inLat : s.inLat;
        s.m.rg = { g, dep: s.dep, lat: s.lat };
        const spot = regroupSpot(w, s.m) ?? [s.m.x, s.m.y], d = Math.hypot(spot[0] - s.m.x, spot[1] - s.m.y);
        if (d < 60) s.m.rg.near = true;
        if (d > 12) off++;
        s.m.stuckT = 0;
        s.m.netT = 0;
    }
    if (sqChanged) w.rosterVer++;
    if (off <= slots.length * 0.1) g.phase = 'advance';   // 本来就齐的（刚列阵来的新一批）不停步
    w.regroupState[f].fought = false;
}

/** 分队 → 排：前中后排照出兵口的编制，主将队插在它那一排正中，其余按现在的左右次序 */
function layRows(w: Scene13WarLayer, f: 0 | 1, men: WarMan[], lat: (m: WarMan) => number, along: (m: WarMan) => number): { rows: Block[][]; wings: Block[]; mid: Block[] | undefined } {
    const own = w.spawns.filter(s => s.f === f && !s.viewers);
    const groups = new Map<object | string | number, WarMan[]>();
    for (const m of men) {
        const id = teamOf(m), q = groups.get(id);
        if (q) q.push(m); else groups.set(id, [m]);
    }
    const blocks: Block[] = [];
    for (const list of groups.values()) {
        const sp = w.spawns[list[0].lane], home = sp?.f === f ? sp : own.find(s => s.row === sp?.row) ?? own[0];
        const commander = list.some(m => m.std) || (!!home?.commander && !list[0].vt);
        blocks.push({ men: list, row: commander ? commanderRow(w, f) : Math.max(0, home?.row ?? 0), wing: !commander && !!home?.wing, commander, files: 1, sp: 0, spDep: 0, w: 0, d: 0, lat: 0 });
    }
    // 打得只剩几个人的队并进同排人最多的那队
    for (const b of blocks) {
        if (b.men.length >= 6 || b.commander) continue;
        const host = blocks.filter(o => o !== b && !o.commander && o.row === b.row && o.wing === b.wing && o.men.length >= 6).sort((p, q) => q.men.length - p.men.length)[0];
        if (host) { host.men.push(...b.men); b.men = []; }
    }
    const rows = new Map<number, Block[]>(), wings: Block[] = [];
    for (const b of blocks) {
        const n = b.men.length;
        if (!n) continue;
        for (const m of b.men) { b.sp = Math.max(b.sp, marchSpacingOf(m.key)); b.spDep = Math.max(b.spDep, marchDepthSpacingOf(m.key)); }
        const full = w.filesOfSide(b.men[0].key, f);
        b.files = n < full * 2 ? Math.max(1, Math.ceil(n / 2)) : full;
        b.w = b.files * b.sp;
        b.d = (Math.ceil(n / b.files) - 1) * b.spDep;
        b.lat = b.men.reduce((s, m) => s + lat(m), 0) / n;
        if (b.wing) { wings.push(b); continue; }
        const r = rows.get(b.row);
        if (r) r.push(b); else rows.set(b.row, [b]);
    }
    const out: Block[][] = [];
    let mid: Block[] | undefined;
    for (const k of [...rows.keys()].sort((p, q) => p - q)) {
        const row = rows.get(k)!, lead = row.filter(b => b.commander);
        // 一排太宽就分两排：靠前的几队在前
        const rest = row.filter(b => !b.commander), width = row.reduce((s, b) => s + b.w + BLOCK_GAP, 0), parts = Math.ceil(width / ROW_MAX_W);
        const ahead = (b: Block): number => b.men.reduce((s, m) => s + along(m), 0) / b.men.length;
        if (parts > 1) rest.sort((p, q) => ahead(q) - ahead(p));
        const per = Math.ceil(rest.length / parts);
        for (let i = 0; i < parts; i++) {
            const line = rest.slice(i * per, (i + 1) * per).sort((p, q) => p.lat - q.lat);
            if (i === 0) line.splice(line.length >> 1, 0, ...lead);
            if (line.length) out.push(line);
            if (k === 1 && i === 0) mid = line;
        }
    }
    return { rows: out, wings, mid };
}

/** 主将队站哪一排：开局编制里它最靠近的那一排；站在最前头的（方阵矛头）单独一排 */
function commanderRow(w: Scene13WarLayer, f: 0 | 1): number {
    const base = w.spawnBases?.[f], u = w.advanceVec[f];
    if (!base) return 0;
    const at = [0, 0, 0], n = [0, 0, 0];
    let c: number | undefined;
    for (const s of w.spawns) {
        if (s.f !== f || s.playerElite || s.viewers) continue;
        const o = s.turn?.base ?? base, v = s.turn?.fwd ?? u, p = (s.x - o.x) * v.x + (s.y - o.y) * v.y;
        if (s.commander) c ??= p;
        else if (s.row >= 0 && s.row < 3) { at[s.row] += p; n[s.row]++; }
    }
    if (c === undefined) return 0;
    let best = 0, bd = Infinity;
    for (let r = 0; r < 3; r++) if (n[r] && Math.abs(at[r] / n[r] - c) < bd) { bd = Math.abs(at[r] / n[r] - c); best = r; }
    return best === 0 && bd > 100 ? -1 : best;
}

/** 前沿中点：原地要是压着水面、树石、房屋，就在左右和前方就近挪到最空的一处；四角都收在战场里 */
function clearGround(w: Scene13WarLayer, ux: number, uy: number, p: number, q: number, slots: { dep: number; lat: number }[]): [number, number] {
    const obs = w.decorSprites.filter(s => s.layer === 'world' && s.obstruction && !s.obstructionDisabled && !s.destroyed);
    const step = Math.max(1, Math.floor(slots.length / 60));
    let l0 = Infinity, l1 = -Infinity, deep = 0;
    for (const s of slots) { l0 = Math.min(l0, s.lat); l1 = Math.max(l1, s.lat); deep = Math.max(deep, s.dep); }
    const corners = [[0, l0], [0, l1], [deep, l0], [deep, l1]];
    let best: [number, number] = [0, 0], bs = Infinity;
    for (const [dq, dp] of [[0, 0], [150, 0], [-150, 0], [0, 150], [300, 0], [-300, 0], [450, 0], [-450, 0]]) {
        let x = (p + dp) * ux - (q + dq) * uy, y = (p + dp) * uy + (q + dq) * ux, mx = 0, my = 0;
        for (const [cd, cl] of corners) {
            const sx = x - ux * cd - uy * cl, sy = y - uy * cd + ux * cl, [bx, by] = w.fieldBound(sx, sy);
            if (Math.abs(bx - sx) > Math.abs(mx)) mx = bx - sx;
            if (Math.abs(by - sy) > Math.abs(my)) my = by - sy;
        }
        x += mx; y += my;
        let bad = 0;
        for (let i = 0; i < slots.length; i += step) {
            const s = slots[i], sx = x - ux * s.dep - uy * s.lat, sy = y - uy * s.dep + ux * s.lat;
            if (w.terrainSpeedAt(sx, sy) < 0.5) bad++;
            else if (obs.some(o => Math.abs(o.x - sx) < o.obstruction!.x * TAC_TILE_W * 0.5 + 12 && Math.abs(o.y - sy) < o.obstruction!.y * TAC_TILE_W * 0.3 + 12)) bad++;
        }
        const score = bad * 40 + Math.abs(dq) + dp + Math.abs(mx) + Math.abs(my);
        if (score < bs) { bs = score; best = [x, y]; }
        if (!bad) break;
    }
    return best;
}
