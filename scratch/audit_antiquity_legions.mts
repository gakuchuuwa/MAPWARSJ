/** 古典时代军团审计：兵种时代一致性 / 海军登记 / 古典兵种套用覆盖率 */
import { CULTURE_TIERS_MAP, CULTURE_LEGION_NAMES } from '../src/types/CultureFormations';
import { getCultureNavalShip } from '../src/types/NavalShipTiers';
import * as fs from 'fs';

// 从军团编辑器目录抽取 age 标签（唯一权威的兵种时代表）
const src = fs.readFileSync('src/legion-editor/main.ts', 'utf8');
const AGE = new Map<string, string>();
const NAME = new Map<string, string>();
const CAT = new Map<string, string>();
for (const m of src.matchAll(/\{\s*id:\s*'([^']+)',\s*name:\s*'([^']+)',\s*category:\s*'([^']+)',\s*age:\s*'([^']+)'/g)) {
    AGE.set(m[1], m[4]); NAME.set(m[1], m[2]); CAT.set(m[1], m[3]);
}

const antiquityRegions = Object.entries(CULTURE_LEGION_NAMES)
    .filter(([, n]) => n.startsWith('古典'))
    .map(([r, n]) => ({ region: r, name: n }));

const used = new Set<string>();
console.log(`古典军团数：${antiquityRegions.length}\n`);
const rows: string[] = [];
for (const { region, name } of antiquityRegions) {
    const tiers = (CULTURE_TIERS_MAP as any)[region];
    if (!tiers || !tiers.length) { rows.push(`${region}\t${name}\t❌无编制`); continue; }
    const slots = tiers[0].slots;
    const sum = slots.reduce((a: number, s: any) => a + s.count, 0);
    const parts = slots.map((s: any) => {
        used.add(s.type);
        const age = AGE.get(s.type) ?? '?';
        const mark = age === 'antiquity' ? '' : `【${age}!】`;
        return `${NAME.get(s.type) ?? s.type}${s.count}${mark}`;
    });
    const bad = slots.filter((s: any) => AGE.get(s.type) !== 'antiquity');
    const has4 = slots.some((s: any) => s.count === 4);
    let ship = '';
    try { ship = getCultureNavalShip(region, null); } catch (e) { ship = 'ERR'; }
    rows.push([region, name, sum, parts.join(' / '), has4 ? '' : '⚠️无4档', bad.length ? '⚠️非古典' : '', ship].join('\t'));
}
console.log('区\t军团\t总数\t编制\t4档\t时代\t战船');
rows.forEach(r => console.log(r));

// 未被套用的古典兵种
const skip = (id: string) => CAT.get(id) === 'hero' || CAT.get(id) === 'naval';
const allAnt = [...AGE.entries()].filter(([id, a]) => a === 'antiquity' && !skip(id)).map(([id]) => id);
const unused = allAnt.filter(id => !used.has(id));
console.log(`\n古典陆战兵种总数（不含英雄/战船）：${allAnt.length}，已套用 ${allAnt.length - unused.length}，未套用 ${unused.length}`);
for (const id of unused) console.log(`  未套用\t${id}\t${NAME.get(id)}\t${CAT.get(id)}`);

// 全项目其他地方是否用到（非古典军团）
const all = fs.readFileSync('src/types/CultureFormations.ts', 'utf8') + fs.readFileSync('src/data/FactionCompositions.ts', 'utf8');
console.log('\n未套用兵种在其他军团/势力编制中的出现次数：');
for (const id of unused) {
    const n = (all.match(new RegExp(`'${id}'`, 'g')) || []).length;
    console.log(`  ${id}\t${NAME.get(id)}\t${n}`);
}
