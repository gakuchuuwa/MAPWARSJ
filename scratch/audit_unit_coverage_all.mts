/** 各时代【野战】兵种套用覆盖率：哪些兵种一处都没被军团（文化+势力）用上。
 *  🔴 攻城器械不参与统计：主人定的——军团编制里不放攻城武器，
 *     攻城器是攻城战开打前 30 秒砸墙用的，走 Scene13 的 getColdSiegeWeaponsForCulture 按文化圈发，
 *     不是按兵种 id 一个个套进军团。别再把攻城器报成「未套用」。
 *  `npm run legion:unit-coverage` */
import { CULTURE_TIERS_MAP } from '../src/types/CultureFormations';
import { FACTION_COMPOSITIONS } from '../src/data/FactionCompositions';
import { LEVEL_2_CIV_62_LEGIONS } from '../src/data/level2Civ62Legions';
import { LEVEL_3_LEGIONS } from '../src/data/level3CustomLegions';
import { REGION_ORDER } from '../src/systems/RegionSystem';
import * as fs from 'fs';
// 🔴 [2026-11-09 主人令「战犬属于动物，不用必须套」] 动物类兵种不要求套进军团，不计入未套用
const ANIMAL_UNITS = new Set<string>(['war_dog']);
const src=fs.readFileSync('src/legion-editor/main.ts','utf8');
const AGE=new Map<string,string>(),CAT=new Map<string,string>(),NAME=new Map<string,string>();
for(const m of src.matchAll(/\{\s*id:\s*'([^']+)',\s*name:\s*'([^']+)',\s*category:\s*'([^']+)',\s*age:\s*'([^']+)'/g)){AGE.set(m[1],m[4]);CAT.set(m[1],m[3]);NAME.set(m[1],m[2]);}
const used=new Set<string>();
for(const r of REGION_ORDER as any[]) for(const s of ((CULTURE_TIERS_MAP as any)[r]?.[0]?.slots??[])) used.add(s.type);
// 🔴 [2026-10-25] 编制已不存 FACTION_COMPOSITIONS（纯指针表），改从军团真源表取已套用兵种
for(const L of [...(LEVEL_2_CIV_62_LEGIONS as any[]), ...(LEVEL_3_LEGIONS as any[]).filter((l) => !l.level4)]) for(const s of (L.slots ?? [])) used.add(s.type);
const s13=fs.readFileSync('src/ui/Scene13WarLayer.ts','utf8');
const i=s13.indexOf('getColdSiegeWeaponsForCulture');
for(const m of s13.slice(i,i+6000).matchAll(/items\.push\(([^)]*)\)/g)) for(const q of m[1].matchAll(/'([^']+)'/g)) used.add(q[1]);
const L:Array<[string,string]>=[['antiquity','古典'],['feudal','封建'],['castle','城堡'],['imperial','帝国']];
let total=0,missTotal=0;
for(const [tag,cn] of L){
  const all=[...AGE.entries()].filter(([id,a])=>a===tag&&CAT.get(id)!=='hero'&&CAT.get(id)!=='naval'&&CAT.get(id)!=='siege'&&CAT.get(id)!=='other'&&CAT.get(id)!=='civilian'&&!ANIMAL_UNITS.has(id)).map(([id])=>id);
  const miss=all.filter(id=>!used.has(id));
  total+=all.length; missTotal+=miss.length;
  console.log(`【${cn}】${all.length} 个，已套用 ${all.length-miss.length}（${((all.length-miss.length)/all.length*100).toFixed(0)}%），未套用 ${miss.length}`);
  miss.forEach(id=>console.log(`   ❌ ${NAME.get(id)}  (${id}, ${CAT.get(id)})`));
}
console.log(`\n合计 ${total} 个陆战兵种，未套用 ${missTotal} 个`);