/** 军团时代 vs 所用兵种时代：城堡军团不该塞古典/帝国兵。`npm run legion:era-mix-audit` */
import { CULTURE_TIERS_MAP, CULTURE_LEGION_NAMES } from '../src/types/CultureFormations';
import { REGION_ORDER } from '../src/systems/RegionSystem';
import * as fs from 'fs';
const src = fs.readFileSync('src/legion-editor/main.ts', 'utf8');
const AGE = new Map<string, string>(), NAME = new Map<string, string>();
for (const m of src.matchAll(/\{\s*id:\s*'([^']+)',\s*name:\s*'([^']+)',\s*category:\s*'([^']+)',\s*age:\s*'([^']+)'/g)) { AGE.set(m[1], m[4]); NAME.set(m[1], m[2]); }
const CN: any = { antiquity: '古典', feudal: '封建', castle: '城堡', imperial: '帝国' };
const ORD: any = { 古典: 0, 封建: 1, 城堡: 2, 帝国: 3 };
const rows: Array<[number, string]> = [];
for (const r of REGION_ORDER as any[]) {
    const legion = String((CULTURE_LEGION_NAMES as any)[r] ?? ''); const era = legion.slice(0, 2);
    if (!(era in ORD)) continue;
    const bad = ((CULTURE_TIERS_MAP as any)[r]?.[0]?.slots ?? [])
        .filter((s: any) => AGE.has(s.type) && CN[AGE.get(s.type)!] !== era)
        .map((s: any) => `${NAME.get(s.type)}[${CN[AGE.get(s.type)!]}]×${s.count}`);
    if (bad.length) rows.push([Math.max(...bad.map((b: string) => Math.abs(ORD[b.match(/\[(..)\]/)![1]] - ORD[era]))), `${legion}(${r})　${bad.join(' / ')}`]);
}
rows.sort((a, b) => b[0] - a[0]);
console.log(`军团用了跨时代兵种：${rows.length} 支（共 ${REGION_ORDER.length} 支）`);
console.log('　差 2 代以上的先列：\n');
rows.forEach(([d, s]) => console.log(`   ${d >= 2 ? '🔴差' + d + '代' : '　差1代'} ${s}`));
