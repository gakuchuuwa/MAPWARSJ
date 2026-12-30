/** 出兵口分兵：一员武将整场只有一支主将队，兵先给主将队，其余的归九队；乱斗里几员武将平均分 */
import type { WarSpawn } from './Scene13Types';

/** 一批最多装几个满编（一万兵）：不超过就一次出完，也按它决定后面几员跟不跟着一起上 */
export const BATCH_FULL = 1.25;

/** 这些出兵口里还有多少人口没出 */
export function poolPop(ports: readonly WarSpawn[]): number {
    return ports.reduce((n, p) => n + Math.max(0, p.pool) * Math.max(1, p.pop), 0);
}

/** 按单波容量（1 万）与合零头上限（1.25 万），算全军一共分几批出兵 */
export function waveCountOf(totalPop: number, sideCap: number): number {
    if (totalPop <= 0 || sideCap <= 0) return 1;
    const full = sideCap * BATCH_FULL;
    return totalPop <= full ? 1 : 1 + Math.ceil((totalPop - full) / sideCap);
}

/**
 * 先算好兵力一共 W 批，再把 G 员武将均匀安排到各批（返回每员的 0-based 批次号）：
 * 🔴 [2026-12-28 主人令「武将上场，要有保底，要留一个武将，安排在最后一波上」
 *    「最好是先算好兵力一共是几批，然后看有几个武将，平均分批上阵」]
 * 🔴 [2026-12-30 主人「我觉得名将应该优先头阵，其次坐镇」「不是说优先头阵吗，怎么史实战没有弄吗」]
 *   · G = 1：打头阵 → 第 0 批，史实战役、乱斗同一条
 *   · W = 1：全军只有 1 批 → 全在该批上阵
 *   · 2 ≤ G ≤ W：头阵在第 0 批、保底在最后一批（W - 1）、中间诸将均匀分布
 *   · G > W：按批均摊，确保第 0 批有头阵、最后一批有保底
 */
export function planGeneralWaves(generalCount: number, waveCount: number): number[] {
    if (generalCount <= 0) return [];
    const W = Math.max(1, waveCount);
    if (W === 1) return Array(generalCount).fill(0);
    if (generalCount <= W) {
        return Array.from({ length: generalCount }, (_, i) =>
            i === 0 ? 0 : i === generalCount - 1 ? W - 1 : Math.round((i * (W - 1)) / (generalCount - 1)),
        );
    }
    return Array.from({ length: generalCount }, (_, i) => Math.min(W - 1, Math.floor((i * W) / generalCount)));
}

/**
 * 把各批（连同 extra）没出的兵合起来分给每一批；一批之内主将队先拿，装满 squad 人口（一千人）为止，但不超过这员武将名下的一半；其余九队平摊。
 * 🔴 [2026-12-29 主人令「兵力应该优先兑换主将队」「做，按最多占一半来改」]
 * 若传了 waveCap（单波满编 1000 模 = 1 万兵）且有多员武将，先算全军共几批、按 planGeneralWaves 定每员上阵批次，
 * 再按批分兵：一员管几批就领几批的兵，几员同在一批就平分那一批（4 万＝4 批各一万，头一批两员各五千）；最后一位保底将留到最后一波出场。
 * 人口守恒：主将队至少一人（没人武将就上不了阵），零头归九队，各批之间最多差一个大块头兵种的零头。
 */
export function sharePool(waves: readonly (readonly WarSpawn[])[], squad: number, extra: readonly WarSpawn[] = [], waveCap = 0): void {
    let total = poolPop(extra) + waves.reduce((n, w) => n + poolPop(w), 0);
    for (const p of [...extra, ...waves.flat()]) p.pool = 0;
    const n = waves.length;
    if (!n) return;
    let weights: number[] | null = null;
    if (waveCap > 0 && n > 1) {
        const W = waveCountOf(total, waveCap);
        const sched = planGeneralWaves(n, W);
        weights = sched.map((w) => ((sched.find((x) => x > w) ?? W) - w) / sched.filter((x) => x === w).length);
    }
    let remWeight = weights ? weights.reduce((a, b) => a + b, 0) : n;
    waves.forEach((ports, i) => {
        const w = weights ? weights[i] : 1;
        const share = i === n - 1 ? total : Math.ceil((total * w) / remWeight - 1e-9);
        const leads = ports.filter(p => p.commander).length, own = leads ? Math.min(share / 2 / leads, squad) : 0;
        const per = (share - own * leads) / (ports.length - leads);
        let left = share;
        for (const p of ports) { p.pool = Math.floor((p.commander ? own : per) / p.pop); left -= p.pool * p.pop; }
        const order = [...ports].sort((a, b) => Number(!!b.commander) - Number(!!a.commander));
        for (let moved = true; moved;) {
            moved = false;
            for (const p of order) if (left >= p.pop && !(p.commander && p.pool > 0 && (p.pool + 1) * p.pop > own)) { p.pool++; left -= p.pop; moved = true; }
        }
        total -= share - left;
        remWeight -= w;
    });
}
