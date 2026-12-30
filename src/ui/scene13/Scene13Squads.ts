/**
 * 分队（2026-12-30 主人「一支军队本来正在战斗，然后敌方又杀出一批，然后这支军队就去打新杀出的敌人……走一点，又掉头反复」）。
 * 同一个出兵口先后出来的几批兵队号（lane）相同，但人在战场两头。寻敌、队级目标、归队都按「分队」算：
 *   · 新出来的一批自成一队，不和前线的老兵算在一起；不然队的位置取平均，会从眼前一下跳到远处，盯着它的人就掉头。
 *   · 走到老兵跟前（MERGE_R 以内）才并进老队，并了就不再拆。
 * 出兵、兵源、人头旗、指挥仍按队号。双方、玩家与士兵同一套。
 */
import type { Scene13WarLayer } from '../Scene13WarLayer';
import type { WarMan } from './Scene13Types';

const STRIDE = 1000;       // 分队号 = 队号 + STRIDE × 第几批
export const MERGE_R = 260;
const CHECK_SEC = 0.5;

/** 这个兵现在属于哪支分队；不入队的伏兵按阵营归一队（-10、-11） */
export const squadOf = (m: { f: number; lane: number; sq?: number }): number =>
    m.lane < 0 ? -10 - m.f : m.sq !== undefined && m.sq % STRIDE === m.lane ? m.sq : m.lane;

/** 士兵因招降/策反归入 (m.f, lane) 时，只并进跟前 MERGE_R 内的同口分队；否则单立新分队，不拉跳远处分队的重心 */
export function joinSquadNear(w: Scene13WarLayer, m: WarMan, lane: number): void {
    const groups = new Map<number, { x: number; y: number; n: number }>();
    for (const u of w.men) {
        if (u.f !== m.f || u === m || u.hp <= 0 || u.lane !== lane || u.siegeW || u.hero) continue;
        const id = squadOf(u);
        const c = groups.get(id);
        if (c) { c.x += u.x; c.y += u.y; c.n++; } else groups.set(id, { x: u.x, y: u.y, n: 1 });
    }
    m.lane = lane;
    if (!groups.size) {
        m.sq = undefined;
    } else {
        let bestSq = lane, bestDist = Infinity;
        for (const [id, c] of groups) {
            const d = Math.hypot(c.x / c.n - m.x, c.y / c.n - m.y);
            if (d < bestDist) { bestDist = d; bestSq = id; }
        }
        m.sq = bestDist <= MERGE_R ? (bestSq === lane ? undefined : bestSq) : lane + STRIDE * ++w.squadSeq;
    }
    w.rosterVer++;
}

/** men[from] 起是刚出来的一批：本队在场上还有老兵的，单独成队 */
export function freshSquads(w: Scene13WarLayer, from: number): void {
    const old = new Set<number>(), ids = new Map<number, number>();
    for (let i = 0; i < from; i++) { const m = w.men[i]; if (m.hp > 0 && m.lane >= 0) old.add(m.lane); }
    for (let i = from; i < w.men.length; i++) {
        const m = w.men[i];
        if (m.lane < 0 || !old.has(m.lane)) continue;
        let id = ids.get(m.lane);
        if (id === undefined) ids.set(m.lane, id = m.lane + STRIDE * ++w.squadSeq);
        m.sq = id;
    }
}

/** 每 CHECK_SEC 秒：同队号的两支分队走到一起就并成一队；玩家、维序者的分队没了普通兵，就跟同队号里离他最近的那支 */
export function stepSquads(w: Scene13WarLayer): void {
    if (w.battleSec < w.squadAt) return;
    w.squadAt = w.battleSec + CHECK_SEC;
    const lanes = new Map<number, Map<number, { x: number; y: number; n: number; march: boolean }>>(), heroes: WarMan[] = [];
    for (const m of w.men) {
        if (m.hp <= 0 || m.lane < 0 || m.siegeW) continue;
        if (m.hero) { heroes.push(m); continue; }
        const key = m.lane * 2 + m.f, id = squadOf(m);
        let q = lanes.get(key);
        if (!q) lanes.set(key, q = new Map());
        const c = q.get(id);
        if (c) { c.x += m.x; c.y += m.y; c.n++; c.march ||= m.march; } else q.set(id, { x: m.x, y: m.y, n: 1, march: m.march });
    }
    const into = new Map<number, number>();
    for (const [key, q] of lanes) {
        if (q.size < 2) continue;
        const ids = [...q.keys()].sort((a, b) => a - b);
        for (let i = ids.length - 1; i > 0; i--) for (let j = 0; j < i; j++) {
            const a = q.get(ids[i])!, b = q.get(ids[j])!;
            if (a.march || b.march || Math.hypot(a.x / a.n - b.x / b.n, a.y / a.n - b.y / b.n) > MERGE_R) continue;
            into.set(ids[i] * 2 + key % 2, ids[j]);
            b.x += a.x; b.y += a.y; b.n += a.n;
            q.delete(ids[i]);
            break;
        }
    }
    if (into.size) {
        w.rosterVer++;
        for (const m of w.men) for (let to = into.get(squadOf(m) * 2 + m.f); to !== undefined && m.lane >= 0; to = into.get(to * 2 + m.f)) m.sq = to;
    }
    for (const m of heroes) {
        const q = lanes.get(m.lane * 2 + m.f);
        if (!q || q.has(squadOf(m))) continue;
        let bd = Infinity;
        for (const [id, c] of q) { const d = Math.hypot(c.x / c.n - m.x, c.y / c.n - m.y); if (d < bd) { bd = d; m.sq = id; } }
    }
}
