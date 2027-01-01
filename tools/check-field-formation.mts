/**
 * 战术开阵自检（2026-12-31）：
 *   · 旧中排全是骑兵/弓骑 → 整排变两侧中段翼；不是 → 留在中排不动；
 *   · 主将在「2 档那一排」正中（那一排整排变侧翼时独占中心）；
 *   · 同排队间净空 120px、相邻排净空 60px，主将不压队，两翼与中排主将同深。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-field-formation.mts
 */
import assert from 'node:assert/strict';
import { LEVEL_2_CIV_62_LEGIONS } from '../src/data/level2Civ62Legions';
import { LEVEL_3_LEGIONS } from '../src/data/level3CustomLegions';
import { arrangeLegionRows, commanderRowOf, fieldFormationPlan, rowClassOf, FORMATION_ROW_COUNTS } from '../src/types/LegionRowOrder';
import type { FormationMode } from '../src/types/CultureFormations';
import { placeFieldFormation, type FieldFormationUnit } from '../src/ui/scene13/Scene13FieldFormation';

const isWingClass = (k: string): boolean => {
    const c = rowClassOf(k);
    return c === '骑兵' || c === '弓骑';
};

let n = 0;
for (const l of [...LEVEL_2_CIV_62_LEGIONS, ...LEVEL_3_LEGIONS] as any[]) {
    if (!l.slots?.length) continue;
    const a = arrangeLegionRows(l.slots, l.region);
    const mode = a.formationMode as FormationMode | null;
    if (!mode) continue;
    const keys = a.slots.flatMap((s: any) => Array(s.count).fill(s.type) as string[]);
    const counts = FORMATION_ROW_COUNTS[mode];
    const plan = fieldFormationPlan(keys, mode);
    const moved = keys.slice(counts[0], counts[0] + counts[1]).every(isWingClass);
    assert.equal(plan.moved, moved, `${l.name} 中排是否骑兵判错`);
    const oldRow = (i: number): 0 | 1 | 2 => (i < counts[0] ? 0 : i < counts[0] + counts[1] ? 1 : 2);
    const rowCounts: [number, number, number] = [0, 0, 0];
    keys.forEach((_, i) => {
        const c = plan.cells[i], r = oldRow(i);
        assert.equal(c.wing, moved && r === 1, `${l.name} 第${i}队翼位错`);
        assert.equal(c.row, r, `${l.name} 第${i}队排错`);
        if (!c.wing) rowCounts[c.row]++;
    });
    const lead = commanderRowOf(mode);
    assert.equal(plan.commander.row, lead, `${l.name} 主将不在 2 档那一排`);
    assert.equal(plan.commander.left, lead < 0 ? 0 : Math.floor(rowCounts[lead] / 2), `${l.name} 主将列位错`);
    n++;
}

// —— 像素级：汉军 4-2-3 的实际尺寸 ——
const keys = [
    'white_feather_guard', 'white_feather_guard', 'white_feather_guard', 'white_feather_guard',
    'tiger_rider', 'tiger_rider',
    'elite_chukonu', 'elite_chukonu', 'elite_chukonu',
];
const unit = (width: number, depth: number, commander = false): FieldFormationUnit => ({
    key: commander ? 'cmd' : 'u', width, back: depth - 8, front: 8, commander,
});
const units: FieldFormationUnit[] = [
    ...keys.slice(0, 4).map(() => unit(112, 472)),
    ...keys.slice(4, 6).map(() => unit(116, 476)),
    ...keys.slice(6, 9).map(() => unit(112, 472)),
    unit(116, 476, true),
];
const p = placeFieldFormation(units, keys, 'balance_yoke', 120, 60);
assert.deepEqual(p.map((q) => q.row), [0, 0, 0, 0, 1, 1, 2, 2, 2, 1]);
assert.deepEqual(p.map((q) => q.wing), [false, false, false, false, true, true, false, false, false, false]);
assert.equal(p[9].x, 0, '主将应在中线上');
// 同排相邻：中心距 >= 两队半宽 + 120
for (const row of [0, 2]) {
    const idx = p.map((q, i) => ({ q, i })).filter(({ q }) => q.row === row && !q.wing).sort((a, b) => a.q.x - b.q.x);
    for (let k = 1; k < idx.length; k++) {
        const a = idx[k - 1], b = idx[k];
        assert.ok(b.q.x - a.q.x >= (units[a.i].width + units[b.i].width) / 2 + 120 - 0.01, `第${row}排第${k}对队距不足`);
    }
}
// 主将包围盒不压同排任一队
const cmd = { l: p[9].x - units[9].width / 2, r: p[9].x + units[9].width / 2 };
for (let i = 0; i < 9; i++) {
    if (p[i].row !== p[9].row || p[i].wing) continue;
    assert.ok(cmd.r <= p[i].x - units[i].width / 2 || cmd.l >= p[i].x + units[i].width / 2, `主将压到第${i}队`);
}
// 前—中—后相邻排真实队块净空 >= 60；全阵以原点居中
const rearEdge = Math.min(...p.map((q, i) => q.fwd - units[i].back));
const frontEdge = Math.max(...p.map((q, i) => q.fwd + units[i].front));
assert.ok(Math.abs(frontEdge + rearEdge) < 0.01, '全阵没有以原点居中');
const frontBack = Math.min(...p.slice(0, 4).map((q) => q.fwd - 464));
const cmdFront = p[9].fwd + 8, cmdBack = p[9].fwd - 464;
const rearFront = Math.max(...p.slice(6, 9).map((q) => q.fwd + 8));
assert.ok(frontBack - cmdFront >= 60 - 0.01, `前中排净空不足：${frontBack - cmdFront}`);
assert.ok(cmdBack - rearFront >= 60 - 0.01, `中后排净空不足：${cmdBack - rearFront}`);
// 侧翼队块中心 = 中排（主将）队块中心
const rowCenter = (idx: number[], fwd: number): number =>
    fwd + (Math.max(...idx.map((i) => units[i].front)) - Math.max(...idx.map((i) => units[i].back))) / 2;
const mid = rowCenter([9], p[9].fwd);
for (const i of [4, 5]) assert.ok(Math.abs(p[i].fwd + (units[i].front - units[i].back) / 2 - mid) < 0.01, '两翼不在中排同一深度');

// 中排不是骑兵：三排不动；鱼鳞 3-4-2，2 档在后排
const infKeys = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'];
const plan = fieldFormationPlan(infKeys, 'fish_scale');
assert.equal(plan.moved, false);
assert.deepEqual(plan.cells.map((c) => c.row), [0, 0, 0, 1, 1, 1, 1, 2, 2]);
assert.deepEqual(plan.commander, { row: 2, left: 1 });

console.log(`${n} 支军团全部合格；像素级间距 / 主将位 / 两翼中段自检通过`);
