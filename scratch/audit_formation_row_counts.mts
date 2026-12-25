import { applyLegionCultureComposition, FORMATION_ROW_COUNTS, getCultureTier } from '../src/types/CultureFormations';
import { FACTIONS } from '../src/data/factions';
import { CITIES_V2 } from '../src/data/cities_v2';
import { FACTION_GENERALS } from '../src/data/FactionGenerals';
import { FACTION_COMPOSITIONS } from '../src/data/FactionCompositions';

const regionOf = new Map<string, string>();
for (const c of CITIES_V2 as any[]) if (c.factionId && !regionOf.has(c.factionId)) regionOf.set(c.factionId, c.region);

const group = (arr: string[]) => { const o: number[] = []; let p = '', n = 0;
  for (const s of arr) { if (s === p) n++; else { if (p) o.push(n); p = s; n = 1; } } o.push(n); return o; };

let badCount = 0, badIdentity = 0, converted = 0;
for (const f of FACTIONS as any[]) {
  const region = regionOf.get(f.id); if (!region) continue;
  const rawGen = (FACTION_GENERALS as any)[f.id];
  const gen = Array.isArray(rawGen) ? rawGen[0] : rawGen;
  const army: any = { factionId: f.id, generalId: gen?.generalId ?? null, cultureRegion: region,
    cultureSlots: null, cultureScales: null, legionType: 'mixed', formationMode: null, getTroops: () => 30000 };
  applyLegionCultureComposition(army, region as any);
  if (!army.cultureSlots || !army.formationMode) continue;

  const want = FORMATION_ROW_COUNTS[army.formationMode];
  const got = group(army.cultureSlots);
  if (got.length !== 3 || got.some((v, i) => v !== want[i])) { badCount++;
    if (badCount <= 5) console.log(`  ✗ 人数 ${f.id} ${army.formationMode} 需${want.join('+')} 实${got.join('+')}`); }

  // 前中后兵种身份必须与源编成一致
  const src = (FACTION_COMPOSITIONS as any)[f.id]?.slots ?? getCultureTier(region as any, 30000)?.slots;
  if (src && src.length === 3) {
    const rows: string[] = []; let acc = 0;
    for (const c of want) { rows.push(army.cultureSlots[acc]); acc += c; }
    if (rows.some((t, i) => t !== src[i].type)) { badIdentity++;
      if (badIdentity <= 5) console.log(`  ✗ 身份 ${f.id} 源[${src.map((s:any)=>s.type).join(',')}] 实[${rows.join(',')}]`); }
    if (src.some((s: any, i: number) => s.count !== want[i])) converted++;
  }
}
console.log(`\n每排人数不符阵型：${badCount} 个`);
console.log(`前中后兵种身份被打乱：${badIdentity} 个`);
console.log(`被闸门按阵型重排人数的势力：${converted} 个`);

const zfRegion = regionOf.get('langzhou') ?? 'CENTRAL';
const zf: any = { factionId: 'langzhou', generalId: 'langzhou_zhangfei', cultureRegion: zfRegion,
  cultureSlots: null, cultureScales: null, legionType: 'mixed', formationMode: null, getTroops: () => 30000 };
applyLegionCultureComposition(zf, zfRegion as any);
const w = FORMATION_ROW_COUNTS[zf.formationMode]; let a = 0;
console.log(`\n张飞军团 阵型=${zf.formationMode} (${w.join('+')})`);
for (let r = 0; r < 3; r++) { const seg = zf.cultureSlots.slice(a, a + w[r]); a += w[r];
  console.log(`  排${r}${r===0?' 最靠敌':''}: ${seg.length} 人 ${seg[0]}`); }
