/** 军团战力均衡审计（2026-09-07 主人定：4 档放什么兵不限，关键是战力要平均）
 *  口径 = CombatPower.getLegionPower（按格位人数加权平均，全表中位兵 = 100）。 */
import { CULTURE_TIERS_MAP, CULTURE_LEGION_NAMES } from '../src/types/CultureFormations';
import { FACTION_COMPOSITIONS } from '../src/data/FactionCompositions';
import { REGION_ORDER } from '../src/systems/RegionSystem';
import { getLegionPower } from '../src/data/CombatPower';
import { CITIES_V2 } from '../src/data/cities_v2';
import { WAR_TYPES } from '../src/data/WarTypes';
const nm=(t:string)=>(WAR_TYPES as any)[t]?.name??t;
// 🔴 [2026-09-07] 一座据点都没有的空文化区要单列：它的军团在游戏里根本不会出现，
//    混进分布里会制造「幽灵离群军团」，让人去优化一个玩家永远看不到的数字。
const cityCount=new Map<string,number>();
for (const c of CITIES_V2 as any[]) cityCount.set(c.region,(cityCount.get(c.region)??0)+1);
type R={who:string;p:number;detail:string};
const rows:R[]=[]; const ghosts:string[]=[];
for (const r of REGION_ORDER as any[]) {
    const s=(CULTURE_TIERS_MAP as any)[r]?.[0]?.slots; if(!s) continue;
    const row={who:(CULTURE_LEGION_NAMES as any)[r], p:getLegionPower(s)!.index,
               detail:s.map((x:any)=>`${nm(x.type)}×${x.count}`).join(' / ')};
    if ((cityCount.get(r)??0)===0) { ghosts.push(`${row.who}(${r}) 战力 ${row.p}`); continue; }
    rows.push(row);
}
rows.sort((a,b)=>a.p-b.p);
const ps=rows.map(r=>r.p);
const mean=ps.reduce((a,b)=>a+b,0)/ps.length;
const sd=Math.sqrt(ps.reduce((a,b)=>a+(b-mean)**2,0)/ps.length);
const med=ps[Math.floor(ps.length/2)];
console.log(`文化军团 ${rows.length} 支：${ps[0]} ~ ${ps[ps.length-1]}，均值 ${mean.toFixed(1)}，中位 ${med}，标准差 ${sd.toFixed(1)}，极差 ${(ps[ps.length-1]/ps[0]).toFixed(2)} 倍`);
const lo=mean-1.5*sd, hi=mean+1.5*sd;
console.log(`\n【偏低 ＜${lo.toFixed(0)}】`);
rows.filter(r=>r.p<lo).forEach(r=>console.log(`  ${String(r.p).padStart(4)}  ${r.who.padEnd(16)} ${r.detail}`));
console.log(`\n【偏高 ＞${hi.toFixed(0)}】`);
rows.filter(r=>r.p>hi).forEach(r=>console.log(`  ${String(r.p).padStart(4)}  ${r.who.padEnd(16)} ${r.detail}`));
const inBand=rows.filter(r=>r.p>=lo&&r.p<=hi).length;
console.log(`\n带内 ${inBand}/${rows.length}（${(inBand/rows.length*100).toFixed(0)}%）`);
if (ghosts.length) {
    console.log('');
    console.log('【已排除·空文化区（0 据点，其军团进不了游戏，不该算进平衡）】');
    ghosts.forEach(g => console.log('  ' + g));
}
