/**
 * 战术开阵的像素排布（野战、攻城、晋级赛同一套；城里守军另见 planCityPosts）。
 * 规则唯一来源：LegionRowOrder.fieldFormationPlan。这里只负责：
 *   · 同排按真实队宽居中排，队间空隙固定；
 *   · 主将在「2 档那一排」的正中（那一排变成侧翼时主将独占中心）；
 *   · 侧翼左右分开，纵向中心与中排（主将和侧翼那一排）同深；
 *   · 相邻两排按真实队深 + 固定净空排，队宽队深不重叠。
 */
import type { FormationMode } from '../../types/CultureFormations';
import { fieldFormationPlan } from '../../types/LegionRowOrder';

export interface FieldFormationUnit {
    key: string;
    /** 队块横宽（px） */
    width: number;
    /** 出兵口（首排兵中心）到队块最后沿的距离（px） */
    back: number;
    /** 出兵口（首排兵中心）到队块最前沿的距离（px） */
    front: number;
    commander?: boolean;
}

export interface FieldFormationPlacement {
    /** -1 方阵主将（前排之前） / 0 前 / 1 中（含侧翼） / 2 后 */
    row: -1 | 0 | 1 | 2;
    wing: boolean;
    /** 横向偏移（px，右为正） */
    x: number;
    /** 纵向偏移（px，前进方向为正） */
    fwd: number;
}

/**
 * 把 9 队（或 9 队 + 主将）按 fieldFormationPlan 落到像素坐标。
 * 主阵（前、中、后三排）整体以原点为几何中心。
 */
export function placeFieldFormation(
    units: readonly FieldFormationUnit[],
    keys: readonly string[],
    mode: FormationMode,
    lateralGap = 120,
    depthGap = 60,
): FieldFormationPlacement[] {
    const plan = fieldFormationPlan(keys, mode);
    const placements: FieldFormationPlacement[] = units.map(() => ({ row: 0, wing: false, x: 0, fwd: 0 }));
    const mainRows = new Map<number, number[]>();
    const wings: number[] = [];
    let regular = 0;
    let cmd = -1;
    units.forEach((u, i) => {
        if (u.commander) {
            cmd = i;
            placements[i].row = plan.commander.row;
            return;
        }
        const cell = plan.cells[regular++] ?? { row: 0 as const, wing: false };
        placements[i].row = cell.row;
        placements[i].wing = cell.wing;
        if (cell.wing) wings.push(i);
        else {
            const row = mainRows.get(cell.row);
            if (row) row.push(i); else mainRows.set(cell.row, [i]);
        }
    });
    if (cmd >= 0) {
        const row = plan.commander.row;
        const list = mainRows.get(row) ?? [];
        list.splice(Math.min(plan.commander.left, list.length), 0, cmd);
        mainRows.set(row, list);
    }

    // 每排按自己的真实队宽居中（主将在自己那一排正中；各排队数不同，不强行凑同列）
    let mainHalf = 0;
    for (const list of mainRows.values()) {
        const total = list.reduce((n, i) => n + units[i].width, 0) + lateralGap * Math.max(0, list.length - 1);
        // 主将那一排队数成单时整排错开半个身位，让主将正好站在中线上
        const k = list.indexOf(cmd);
        let x = k < 0 ? -total / 2 : -(list.slice(0, k).reduce((n, i) => n + units[i].width + lateralGap, 0) + units[cmd].width / 2);
        mainHalf = Math.max(mainHalf, -x, x + total);
        for (const i of list) {
            placements[i].x = x + units[i].width / 2;
            x += units[i].width + lateralGap;
        }
    }

    // 两翼在主阵外侧，左右尽量平分；单数时左边多一队。
    // 同侧多队时不再继续往外摊宽，而是纵向叠成一列（组中心仍落在前后排正中），
    // 否则方阵（10×10）的宽翼会把三条野战道路挤得放不下。
    const leftCount = Math.ceil(wings.length / 2);
    const sides: [number[], -1 | 1][] = [[wings.slice(0, leftCount), -1], [wings.slice(leftCount), 1]];
    for (const [list, dir] of sides) {
        if (!list.length) continue;
        const widest = Math.max(...list.map((i) => units[i].width));
        list.forEach((i) => {
            placements[i].x = dir * (mainHalf + lateralGap + widest / 2);
        });
    }

    // 前后排：主将所在排之外，其余排按队深 + 固定纵向净空依次排；整军几何中心对原点
    const rowIds = [...mainRows.keys()].sort((a, b) => a - b);
    const rowFwd = new Map<number, number>();
    const extent = (r: number): { back: number; front: number } => {
        const list = mainRows.get(r)!;
        return {
            back: Math.max(...list.map((i) => units[i].back)),
            front: Math.max(...list.map((i) => units[i].front)),
        };
    };
    if (rowIds.length) {
        let prevF = 0, prev = extent(rowIds[0]);
        rowFwd.set(rowIds[0], prevF);
        for (let k = 1; k < rowIds.length; k++) {
            const r = rowIds[k], ext = extent(r);
            prevF -= prev.back + ext.front + depthGap;
            rowFwd.set(r, prevF);
            prev = ext;
        }
        const first = rowIds[0], last = rowIds[rowIds.length - 1];
        const frontmost = rowFwd.get(first)! + extent(first).front;
        const backmost = rowFwd.get(last)! - extent(last).back;
        const shift = (frontmost + backmost) / 2;
        for (const r of rowIds) rowFwd.set(r, rowFwd.get(r)! - shift);
    }
    for (const [r, list] of mainRows) for (const i of list) placements[i].fwd = rowFwd.get(r) ?? 0;
    // 侧翼与中排同深（中排整排抽空时取首尾两排之间；同侧多队再围绕这个中点纵向叠列）
    const wingCenter = rowIds.includes(1)
        ? rowFwd.get(1)! + (extent(1).front - extent(1).back) / 2
        : rowIds.length ? (rowFwd.get(rowIds[0])! + rowFwd.get(rowIds[rowIds.length - 1])!) / 2 : 0;
    for (const [list] of sides) {
        if (!list.length) continue;
        const pitch = Math.max(...list.map((i) => units[i].back + units[i].front)) + depthGap;
        list.forEach((i, k) => {
            placements[i].fwd = wingCenter + ((list.length - 1) / 2 - k) * pitch + (units[i].back - units[i].front) / 2;
        });
    }
    return placements;
}
