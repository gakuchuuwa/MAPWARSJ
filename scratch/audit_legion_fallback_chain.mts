// @ts-nocheck
/**
 * 军团保底链路审计（2026-10-25 重写：旧版按「78 种建筑风格 / 59 支二级」写的，已与现行 66 文化×4 时代 不符）
 *
 * 跑法：npm run legion:fallback-audit
 *
 * 逐环节查：
 *   ① 每座据点的 buildingStyle 都落在 66 文化（现行二级军团表实际登记的文化）之内
 *   ② 每个文化的每个时代都能取到「时代×文化」那一格的军团（缺格只作情报，不算错）
 *   ③ 三级军团逐一模拟删除，挂它的势力都能算出接收军团（panjun/panshu 占位势力跳过）
 *   ④ 安置结果的军团名必须在三层真源表里已登记（不许产生幽灵军团）
 */
import { CITIES_V2 } from '../src/data/cities_v2';
import { LEVEL_2_CIV_62_LEGIONS } from '../src/data/level2Civ62Legions';
import { LEVEL_3_LEGIONS } from '../src/data/level3CustomLegions';
import { planFallbackForDeletedLegion } from '../src/systems/LegionFallbackOnDelete';
import { getLegionCompositionByName } from '../src/types/CultureFormations';

const fail: string[] = [];
// 起义占位/叛军：按 AGENTS 2026-10-24 令不算正规势力，不判
const SKIP_FACTIONS = new Set(['panjun', 'panshu']);
const AGE_ORDER = ['antiquity', 'feudal', 'castle', 'imperial'] as const;

/* ── ① 据点 → 66 文化 ───────────────────────────────── */
const gridCultures = new Set(LEVEL_2_CIV_62_LEGIONS.map((l) => String(l.buildingStyle)));
const noStyle: string[] = [];
for (const c of CITIES_V2 as any[]) {
    const s = String(c.buildingStyle ?? '');
    if (!s || !gridCultures.has(s)) noStyle.push(`${c.name}(${c.id}) style=${s || '(空)'}`);
}
console.log(`① 据点 → 66 文化：共 ${(CITIES_V2 as any[]).length} 座，文化不在 66 之内的 ${noStyle.length} 座`);
if (noStyle.length) { fail.push(`${noStyle.length} 座据点的 buildingStyle 不在 66 文化内`); console.log('   ' + noStyle.slice(0, 20).join(' , ')); }

/* ── ② 文化 × 时代 → 军团格 ─────────────────────────── */
const grid = new Map<string, string>();
for (const l of LEVEL_2_CIV_62_LEGIONS as any[]) grid.set(`${l.buildingStyle}|${l.age}`, l.name);
const missing: string[] = [];
for (const style of gridCultures) {
    for (const age of AGE_ORDER) if (!grid.has(`${style}|${age}`)) missing.push(`${style}×${age}`);
}
console.log(`\n② 时代×文化 264 格：已登记 ${grid.size} 格，缺 ${missing.length} 格（历史缺口，只作情报）`);
if (missing.length) console.log('   ' + missing.join(' , '));

/* ── ③ 三级军团逐一模拟删除 ─────────────────────────── */
let plans = 0, items = 0, skipped = 0;
const skipReasons = new Map<string, number>();
const skippedFactions: string[] = [];
for (const l3 of LEVEL_3_LEGIONS as any[]) {
    const plan = planFallbackForDeletedLegion(l3.name) as any;
    const nItems = plan.items?.length ?? 0;
    const nSkip = plan.skipped?.length ?? 0;
    if (nItems === 0 && nSkip === 0) continue;
    plans++;
    items += nItems;
    for (const s of plan.skipped ?? []) {
        if (SKIP_FACTIONS.has(String(s.factionId))) continue;
        skipped++;
        skippedFactions.push(String(s.factionId));
        skipReasons.set(s.reason, (skipReasons.get(s.reason) ?? 0) + 1);
    }
}
console.log(`\n③ 三级军团模拟删除：${(LEVEL_3_LEGIONS as any[]).length} 支里 ${plans} 支被势力挂着；能算出接收军团 ${items} 家 / 算不出被跳过 ${skipped} 家`);
for (const [r, n] of [...skipReasons].sort((a, b) => b[1] - a[1])) console.log(`     ${String(n).padStart(3)} 家：${r}（${skippedFactions.slice(0, 5).join(',')}）`);
if (skipped) fail.push(`${skipped} 家势力在三级军团被删后算不出接收军团`);

/* ── ④ 幽灵军团 ─────────────────────────────────────── */
let ghost = 0;
const ghostNames = new Set<string>();
for (const l3 of LEVEL_3_LEGIONS as any[]) {
    const plan = planFallbackForDeletedLegion(l3.name) as any;
    for (const it of plan.items ?? []) {
        if (!getLegionCompositionByName(it.newLegionName)) { ghost++; ghostNames.add(it.newLegionName); }
    }
}
console.log(`\n④ 安置结果里出现幽灵军团：${ghost} 处`);
if (ghost) { fail.push(`安置结果产生 ${ghost} 处幽灵军团`); console.log('   ' + [...ghostNames].join(' , ')); }

console.log(fail.length === 0 ? '\n✅ 全链路通过' : '\n🔴 ' + fail.length + ' 项不合格：\n   - ' + fail.join('\n   - '));
process.exit(fail.length === 0 ? 0 : 1);
