/** 每个文化军团是否真有武将在用：据点→势力→开局武将。
 *  `npm run legion:general-usage` */
import { CULTURE_LEGION_NAMES } from '../src/types/CultureFormations';
import { REGION_ORDER, REGION_LABELS } from '../src/systems/RegionSystem';
import { FACTION_GENERALS } from '../src/data/FactionGenerals';
import { CITIES_V2 } from '../src/data/cities_v2';

const cities = CITIES_V2 as any[];
const cityCount = new Map<string, number>();
const genCount = new Map<string, number>();
const gset = new Map<string, Set<string>>();
for (const c of cities) {
    const r = (c as any).region;
    if (!r) continue;
    cityCount.set(r, (cityCount.get(r) ?? 0) + 1);
    if ((FACTION_GENERALS as any)[(c as any).factionId]) {
        genCount.set(r, (genCount.get(r) ?? 0) + 1);
        if (!gset.has(r)) gset.set(r, new Set());
        gset.get(r)!.add((FACTION_GENERALS as any)[(c as any).factionId].generalName);
    }
}
const noCity: string[] = [], noGen: string[] = [];
for (const r of REGION_ORDER as any[]) {
    const legion = (CULTURE_LEGION_NAMES as any)[r];
    const label = `${(REGION_LABELS as any)[r] ?? r}(${r}) → ${legion}`;
    if (!(cityCount.get(r) ?? 0)) noCity.push(label);
    else if (!(genCount.get(r) ?? 0)) noGen.push(`${label}　据点${cityCount.get(r)}个但无一势力有开局武将`);
}
console.log(`文化军团 ${REGION_ORDER.length} 个`);
console.log(`\n① 文化区 0 据点（军团进不了游戏）：${noCity.length} 个`);
noCity.forEach((x) => console.log('   ❌ ' + x));
console.log(`\n② 有据点但无任何开局武将：${noGen.length} 个`);
noGen.forEach((x) => console.log('   ❌ ' + x));
