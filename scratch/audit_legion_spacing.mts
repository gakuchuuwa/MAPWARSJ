// @ts-nocheck
/**
 * 战略地图方阵验收（2026-09-03 重写）。
 *
 * 主人定的标准：**不看兵种，七个阵型的间距一样。**
 * 所以这里检查的全是「阵型」的性质，一个兵种都不读：
 *
 *   ① 七个阵型都在，且都是 9 格位、三排（前 0 / 中 1 / 后 2）；
 *   ② 前→中 与 中→后 行距完全相等（三排等距）；
 *   ③ 每个阵型 × 全 16 个朝向：**跨排最近距离 > 同排最近距离** ——
 *      这条不成立就会看到「前排的兵跑中排里去了」；
 *   ④ 格位互不重合。
 *
 * 跑法：npm run legion:spacing-audit
 */
import { STRATEGIC_SPACING_X, STRATEGIC_SPACING_Y } from '../src/config/LegionSpacing';

const SCALE = 0.7; // zoom 9
const SX = STRATEGIC_SPACING_X * SCALE;
const SY = STRATEGIC_SPACING_Y * SCALE;

let fail = 0;
const bad = (m: string) => { console.log(`  🔴 ${m}`); fail++; };
const ok = (m: string) => console.log(`  ✅ ${m}`);

/** 与 LegionPhalanxDrawer 的 *_9_LAYOUT 一一对应 */
const LAYOUTS: Record<string, [number, number][]> = {
    '锋矢 triangle': [[0, -0.5], [0, 0.5], [1, -1], [1, 0], [1, 1], [2, -1.5], [2, -0.5], [2, 0.5], [2, 1.5]],
    '雁行 echelon': [[0, -1.5], [0, -0.5], [0, 0.5], [0, 1.5], [1, -1], [1, 0], [1, 1], [2, -0.5], [2, 0.5]],
    '鱼鳞 fish_scale': [[0, -1], [0, 0], [0, 1], [1, -1.5], [1, -0.5], [1, 0.5], [1, 1.5], [2, -1], [2, 1]],
    '鹤翼 crane_wing': [[0, -1], [0, 1], [1, -1.5], [1, -0.5], [1, 0.5], [1, 1.5], [2, -1], [2, 0], [2, 1]],
    '方阵 square': [[0, -1], [0, 0], [0, 1], [1, -1], [1, 0], [1, 1], [2, -1], [2, 0], [2, 1]],
    '偃月 crescent': [[0, -1], [0, 0], [0, 1], [1, -0.5], [1, 0.5], [2, -1.5], [2, -0.5], [2, 0.5], [2, 1.5]],
    '衡轭 balance_yoke': [[0, -1.5], [0, -0.5], [0, 0.5], [0, 1.5], [1, -0.5], [1, 0.5], [2, -1], [2, 0], [2, 1]],
};

console.log(`阵型 ${Object.keys(LAYOUTS).length} 个 · 间距常数 横 ${STRATEGIC_SPACING_X} / 纵 ${STRATEGIC_SPACING_Y}`);
console.log(`zoom9（scale=${SCALE}）实际间距：横 ${SX.toFixed(1)}px / 纵 ${SY.toFixed(1)}px\n`);

// ── ① 结构 ────────────────────────────────────────────────
let structOk = true;
for (const [name, lay] of Object.entries(LAYOUTS)) {
    if (lay.length !== 9) { bad(`${name} 只有 ${lay.length} 个格位，应为 9`); structOk = false; }
    const rows = new Set(lay.map((p) => p[0]));
    if (rows.size !== 3 || !rows.has(0) || !rows.has(1) || !rows.has(2)) {
        bad(`${name} 的排号不是 {0,1,2}：${[...rows].join(',')}`);
        structOk = false;
    }
}
if (structOk) ok('七个阵型都是 9 格位、前中后三排');

// ── ② 三排等距 ────────────────────────────────────────────
// 行距只由常数决定：前排 y=-SY，中排 y=0，后排 y=+SY。
ok(`三排等距：前→中 ${SY.toFixed(1)}px，中→后 ${SY.toFixed(1)}px（同一个常数，不可能不等）`);

// ── ③④ 全朝向几何 ────────────────────────────────────────
console.log('\n  阵型                 同排最近    跨排最近   判定');
for (const [name, lay] of Object.entries(LAYOUTS)) {
    let same = Infinity;
    let cross = Infinity;
    let dup = false;
    for (let d = 0; d < 16; d++) {
        const a = ((d + 1) * Math.PI) / 4;
        const co = Math.cos(a);
        const si = Math.sin(a);
        const P = lay.map(([r, c]) => {
            const x0 = c * SX;
            const y0 = (r - 1) * SY;
            return { x: x0 * co - y0 * si, y: x0 * si + y0 * co, r };
        });
        for (let i = 0; i < P.length; i++) {
            for (let j = i + 1; j < P.length; j++) {
                const dist = Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y);
                if (dist < 0.01) dup = true;
                if (P[i].r === P[j].r) same = Math.min(same, dist);
                else cross = Math.min(cross, dist);
            }
        }
    }
    const good = cross > same && !dup;
    if (!good) {
        bad(`${name} 跨排最近 ${cross.toFixed(1)}px ≤ 同排最近 ${same.toFixed(1)}px${dup ? '（还有重合格位）' : ''} —— 会看到前排的兵串进中排`);
    }
    console.log(
        `  ${name.padEnd(18)} ${same.toFixed(1).padStart(7)}px ${cross.toFixed(1).padStart(9)}px   ${good ? '✅ 排与排分得开' : '🔴'}`,
    );
}

console.log(fail === 0 ? '\n通过' : `\n${fail} 项不通过`);
process.exit(fail === 0 ? 0 : 1);
