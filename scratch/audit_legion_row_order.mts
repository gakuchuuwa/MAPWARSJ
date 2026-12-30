/**
 * 审计：每支军团的三排是否符合主人两套排序（口径＝src/types/LegionRowOrder.ts，战略与战术同读）。
 *   占位排序（谁站前面）、档位排序（谁档少）、阵型与人数模式一致。
 * 用法：npm run legion:row-order-audit
 */
import { LEVEL_2_CIV_62_LEGIONS } from '../src/data/level2Civ62Legions';
import { LEVEL_3_LEGIONS } from '../src/data/level3CustomLegions';
import { FACTION_COMPOSITIONS } from '../src/data/FactionCompositions';
import { arrangeLegionRows, rowClassOf } from '../src/types/LegionRowOrder';

type Def = { name: string; slots: { type: string; count: number }[]; formationMode?: string };
const groups: [string, Def[]][] = [
    ['二级', LEVEL_2_CIV_62_LEGIONS as any],
    ['三级', LEVEL_3_LEGIONS.filter((l) => !l.level4) as any],   // 四级自定义军团不受限制
    ['势力专属', Object.entries(FACTION_COMPOSITIONS).map(([k, v]: any) => ({ name: v.name ?? k, ...v }))],
];
let bad = 0;
for (const [label, defs] of groups) {
    let n = 0, b = 0;
    for (const d of defs) {
        if (!d?.slots || d.slots.length !== 3) continue;
        n++;
        const want = arrangeLegionRows(d.slots as any, (d as any).region);
        const same = want.slots.every((s, i) => s.type === d.slots[i].type && s.count === d.slots[i].count)
            && (!d.formationMode || want.formationMode === d.formationMode);
        if (same) continue;
        b++;
        if (b <= 15) {
            const fmt = (ss: { type: string; count: number }[]) => ss.map((s) => `${s.type}(${rowClassOf(s.type)})×${s.count}`).join(' | ');
            console.log(`  ✗ [${label}] ${d.name}\n      现：${fmt(d.slots)} ${d.formationMode ?? ''}\n      应：${fmt(want.slots)} ${want.formationMode}`);
        }
    }
    console.log(`${label}：${n} 支，不符 ${b} 支`);
    bad += b;
}
console.log(`\n合计不符：${bad}`);
