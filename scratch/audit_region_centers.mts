/** REGION_CENTERS 完整性：锚点据点必须存在，且该据点的 region 必须就是它所锚定的区。
 *  ⚠️ 这张表主人明令「任何 AI 不许擅自改」，本脚本只检查不改。`npm run region:center-audit` */
import { REGION_CENTERS, REGION_ORDER, REGION_LABELS } from '../src/systems/RegionSystem';
import { CITIES_V2 } from '../src/data/cities_v2';
const byId = new Map<string, any>();
for (const c of CITIES_V2 as any[]) byId.set(c.id, c);
const ghost: string[] = [], wrongRegion: string[] = [], noCenter: string[] = [], dead: string[] = [];
for (const [region, ids] of Object.entries(REGION_CENTERS as Record<string, string[]>)) {
    if (!ids?.length) { noCenter.push(`${(REGION_LABELS as any)[region] ?? region}(${region})`); continue; }
    for (const id of ids) {
        const c = byId.get(id);
        if (!c) { ghost.push(`${(REGION_LABELS as any)[region] ?? region}(${region}) → ${id}　据点不存在`); continue; }
        if (c.region !== region) {
            const dissolved = !(REGION_ORDER as any[]).includes(region);
            const line = `${(REGION_LABELS as any)[region] ?? region}(${region}) → ${c.name}(${id}) 实际属于 ${c.region}`;
            (dissolved ? dead : wrongRegion).push(line + (dissolved ? '　[该区已解散·自身无据点·仅类型占位]' : ''));
        }
    }
}
const miss = (REGION_ORDER as any[]).filter((r) => !(REGION_CENTERS as any)[r]?.length);
console.log(`① 锚点指向不存在的据点：${ghost.length} 条`); ghost.forEach((x) => console.log('   ❌ ' + x));
console.log(`② 锚点据点不属于它锚定的区：${wrongRegion.length} 条`); wrongRegion.forEach((x) => console.log('   ⚠️ ' + x));
console.log(`　（已解散区占位，不算违规）：${dead.length} 条`); dead.forEach((x) => console.log('   · ' + x));
console.log(`③ 文化区没有任何中心：${miss.length} 个`); miss.forEach((r) => console.log(`   ❌ ${(REGION_LABELS as any)[r] ?? r}(${r})`));
