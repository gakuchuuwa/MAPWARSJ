/**
 * 开阵与多员武将同批上阵自检（2026-12-31）：真实军团两两、三三组合，走游戏里的 layoutFormation → abreast，量每队实际占地。
 *   · 两翼在主阵最外侧，左右都有；各员主将站在自己 2 档那一排的正中、同排的并肩；队与队不重叠（大象排在别家骑兵身后会挨近 4 像素，容许 8）；前、中、后三排次序不乱；整军在远景画面以内。
 *   · 单员：主将正好在中线上。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-field-corps.mts
 */
import assert from 'node:assert/strict';
const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => null, appendChild() {}, append() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { window: globalThis, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
  document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null }, addEventListener() {}, removeEventListener() {}, screen: {}, devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080,
  location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }) });
const { Scene13WarLayer } = await import('../src/ui/Scene13WarLayer') as any;
const { LEVEL_2_CIV_62_LEGIONS } = await import('../src/data/level2Civ62Legions');
const { LEVEL_3_LEGIONS } = await import('../src/data/level3CustomLegions');
const { arrangeLegionRows } = await import('../src/types/LegionRowOrder');
const { marchSpacingOf, marchDepthSpacingOf } = await import('../src/ui/scene13/Scene13UnitTables') as any;
const { popCostOf } = await import('../src/data/UnitPopCost');

const legions = ([...LEVEL_2_CIV_62_LEGIONS, ...LEVEL_3_LEGIONS] as any[]).filter(l => l.slots?.length).map(l => {
    const a = arrangeLegionRows(l.slots, l.region);
    return { name: l.name ?? l.legionName ?? l.id, mode: a.formationMode, keys: [...a.slots.flatMap((s: any) => Array(s.count).fill(s.type)), l.commanderUnit ?? a.slots[0].type] };
}).filter(l => l.mode && l.keys.length === 10);
const bad: Record<string, number> = {}, example: Record<string, string> = {};
const miss = (what: string, who: string): void => { bad[what] = (bad[what] ?? 0) + 1; example[what] ??= who; };
let count = 0;
function army(f: 0 | 1, team: typeof legions, sprites: number): void {
    const L = new Scene13WarLayer(), CX = 6000, CY = 3000, u = [{ x: 1, y: 0 }, { x: -1, y: 0 }], who = `${f ? '守' : '攻'} ${team.map(t => t.name).join('＋')}`;
    Object.assign(L, { worldCX: CX, worldCY: CY, battleType: 'field', advanceVec: u, sideVec: [{ x: 0, y: 1 }, { x: 0, y: 1 }], spawnBases: [{ x: CX - 900, y: CY }, { x: CX + 900, y: CY }] });
    const ports = team.flatMap(t => {
        const q = t.keys.map((key: string, i: number) => { const pop = popCostOf(key); return { f, key, x: 0, y: 0, pool: Math.max(1, Math.round(sprites / team.length / 10 / pop)), pop, lane: f * 10 + i, row: 0, commander: i === 9 }; });
        L.layoutFormation(q, t.keys, t.mode);
        return q;
    }) as any[];
    const shift = L.abreast(f, ports);
    const R = ports.map(p => {
        const files = L.filesOfSide(p.key, f), r = L.radiusOf(p.key), s = shift.get(p) ?? { side: 0, back: 0 };
        const fwd = (p.x - L.spawnBases[f].x) * u[f].x - s.back, x = p.y - CY + s.side, half = (files - 1) / 2 * marchSpacingOf(p.key) + r;
        return { p, x, l: x - half, r: x + half, front: fwd + r, back: fwd - (Math.ceil(p.pool / files) - 1) * marchDepthSpacingOf(p.key) - r };
    });
    count++;
    const main = R.filter(q => !q.p.wing), wing = R.filter(q => q.p.wing), leads = R.filter(q => q.p.commander);
    const lo = Math.min(...main.map(q => q.l)), hi = Math.max(...main.map(q => q.r));
    if (wing.some(q => q.l < hi && q.r > lo)) miss('翼队不在最外侧', who);
    if (wing.length && (!wing.some(q => q.x < 0) || !wing.some(q => q.x > 0))) miss('只有一边有翼', who);
    if (Math.abs((Math.min(...leads.map(q => q.l)) + Math.max(...leads.map(q => q.r))) / 2) > 1) miss(team.length > 1 ? '多员：主将们不在正中' : '单员：主将不在正中', who);
    for (let i = 0; i < R.length; i++) for (let j = 0; j < i; j++) {
        const a = R[i], b = R[j];
        if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.front, b.front) - Math.max(a.back, b.back) > 8) { miss('队压队', who); i = R.length; break; }
    }
    for (const r of [0, 1]) {
        const q = main.filter(m => m.p.row === r), n = main.filter(m => m.p.row === r + 1);
        if (q.length && n.length && Math.min(...q.map(m => m.back)) < Math.max(...n.map(m => m.front)) - 1) miss('前后排次序乱', who);
    }
    if (R.some(q => Math.abs(q.l) > 2400 || Math.abs(q.r) > 2400)) miss('太宽', who);
}
for (const f of [0, 1] as const) {
    for (const l of legions) army(f, [l], 1000);
    legions.forEach((l, i) => { army(f, [l, legions[(i * 7 + 3) % legions.length]], 1000); army(f, [l, l], 1200); army(f, [l, legions[(i * 5 + 1) % legions.length], legions[(i * 11 + 4) % legions.length]], 1200); });
}
console.log(`量了 ${count} 支军`, bad, example);
assert.deepEqual(bad, {});
console.log('全部合格');
