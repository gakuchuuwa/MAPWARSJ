/**
 * 全时代兵种套用覆盖 + 军团解析完整性。`npm run legion:full-audit`
 *
 * 🔴 [2026-10-24 修] 旧版直接读 `FACTION_COMPOSITIONS[].slots`，但该表自 2026-09-14 起
 *    只存「势力→军团名」指针（编制在 一级 16 / 二级 62 / 三级 145 军团表里），旧读法会崩。
 *    现改为从**军团表本身**收集兵种：CULTURE_TIERS_MAP（一级）+ LEVEL_2 + LEVEL_3。
 *    第二段也不再拿 `FACTION_GENERALS[c.factionId]` 当武将对象（那是数组），改为：
 *      ① 66 文化 × 据点 / 武將覆盖（0 据点或 0 武将 = 硬伤）；
 *      ② 军团解析完整性：每位武将都有军团（与游戏同一入口 resolveGeneralLegionName），
 *         每个「建筑风格 × 时代」都能取到无武将守城用的文化军团。
 *    文化军团是**后备层**（势力没挂专属军团 / 无武将守城 / 百岁旗号才用），
 *    「无武将直接套用」只作情报，不算错误。
 */
import { CULTURE_TIERS_MAP, CULTURE_LEGION_NAMES, resolveGeneralLegionName, resolveCultureEraLegionName } from '../src/types/CultureFormations';
import { LEVEL_2_CIV_62_LEGIONS, LEVEL_2_CIV_62_MAP } from '../src/data/level2Civ62Legions';
import { LEVEL_3_LEGIONS, LEVEL_3_LEGION_MAP } from '../src/data/level3CustomLegions';
import { FACTION_COMPOSITIONS } from '../src/data/FactionCompositions';
import { FACTION_GENERALS, type FactionGeneral } from '../src/data/FactionGenerals';
import { GENERAL_CULTURE } from '../src/data/GeneralCulture';
import { CITIES_V2 } from '../src/data/cities_v2';
import { toCulture66 } from '../src/systems/CultureHierarchy';
import * as fs from 'fs';

const src = fs.readFileSync('src/legion-editor/main.ts', 'utf8');
const AGE = new Map<string, string>(), CAT = new Map<string, string>(), NAME = new Map<string, string>();
for (const m of src.matchAll(/\{\s*id:\s*'([^']+)',\s*name:\s*'([^']+)',\s*category:\s*'([^']+)',\s*age:\s*'([^']+)'/g)) {
    AGE.set(m[1], m[4]); CAT.set(m[1], m[3]); NAME.set(m[1], m[2]);
}

type Slot = { type?: string } | undefined;
const usedC = new Set<string>();   // 被「文化/地区军团」套用的兵种
const usedF = new Set<string>();   // 被「势力专属（三级）军团」套用的兵种
const add = (set: Set<string>, slots: readonly Slot[] | undefined) => {
    for (const s of slots ?? []) if (s?.type) set.add(s.type);
};
// 一级 16 母体军团（CULTURE_TIERS_MAP 每个区一层，含 slots）
for (const tiers of Object.values(CULTURE_TIERS_MAP as any)) {
    for (const t of (tiers as any[]) ?? []) add(usedC, t?.slots);
}
// 二级 62 文明军团
for (const l of LEVEL_2_CIV_62_LEGIONS) add(usedC, (l as any).slots);
// 三级 145 自建军团（势力专属为主）
for (const l of LEVEL_3_LEGIONS) { add(usedC, (l as any).slots); add(usedF, (l as any).slots); }
// 势力指针指向的军团也算「势力在用」
for (const p of Object.values(FACTION_COMPOSITIONS)) {
    const name = (p as any)?.legionName;
    if (!name) continue;
    const l3 = LEVEL_3_LEGION_MAP.get(name);
    if (l3) add(usedF, (l3 as any).slots);
    const l2 = LEVEL_2_CIV_62_MAP.get(name);
    if (l2) add(usedF, (l2 as any).slots);
}

const FIELD = (id: string) => ['infantry', 'cavalry', 'ranged'].includes(CAT.get(id) ?? '');
const ERAS: Array<[string, string]> = [['antiquity', '古典'], ['feudal', '封建'], ['castle', '城堡'], ['imperial', '帝国']];
let T = 0, M = 0, ORPH = 0;
console.log('══ 一、步兵/骑兵/远程 被军团套用情况（一级＋二级＋三级军团表）══');
for (const [tag, cn] of ERAS) {
    const all = [...AGE.keys()].filter((id) => AGE.get(id) === tag && FIELD(id));
    const miss = all.filter((id) => !usedC.has(id));
    const orph = miss.filter((id) => { const p = id.startsWith('elite_') ? id.slice(6) : 'elite_' + id; return !usedC.has(p); });
    T += all.length; M += miss.length; ORPH += orph.length;
    console.log(`\n【${cn}】${all.length} 个（步${all.filter(x => CAT.get(x) === 'infantry').length}/骑${all.filter(x => CAT.get(x) === 'cavalry').length}/远${all.filter(x => CAT.get(x) === 'ranged').length}）　已套用 ${all.length - miss.length}，未套用 ${miss.length}，其中整线落空 ${orph.length}`);
    for (const id of miss) {
        const p = id.startsWith('elite_') ? id.slice(6) : 'elite_' + id;
        const o = !usedC.has(p);
        console.log(`   ${o ? '🔴整线落空' : '　同线已用'} ${NAME.get(id)} (${id}, ${CAT.get(id)})${o && usedF.has(id) ? '　[势力军团有用]' : ''}`);
    }
}
console.log(`\n合计 ${T} 个常规战斗兵种，未套用 ${M} 个，其中整线一处未用 ${ORPH} 个`);

// ── 二、66 文化 × 据点 / 武将 ──
const cityN = new Map<string, number>();
for (const c of CITIES_V2 as any[]) {
    const k = toCulture66(c.buildingStyle ?? c.region ?? '');
    if (k) cityN.set(k, (cityN.get(k) ?? 0) + 1);
}
const genCult = new Map<string, Set<string>>();
const genLegion = new Map<string, Set<string>>();
const missingGenLegion: string[] = [];
let genTotal = 0;
for (const [blockFaction, entry] of Object.entries(FACTION_GENERALS as any)) {
    for (const g of (Array.isArray(entry) ? entry : [entry]) as FactionGeneral[]) {
        genTotal++;
        const fid = g.factionId ?? blockFaction;
        const cult = GENERAL_CULTURE[g.generalId] ? toCulture66(GENERAL_CULTURE[g.generalId]) : null;
        if (cult) {
            if (!genCult.has(cult)) genCult.set(cult, new Set());
            genCult.get(cult)!.add(g.generalName);
        }
        // 与游戏同一入口：剧本军团 → 武将 legionName → 势力挂的军团
        const leg = resolveGeneralLegionName(fid, g.generalId);
        if (leg) {
            if (!genLegion.has(leg)) genLegion.set(leg, new Set());
            genLegion.get(leg)!.add(g.generalName);
        } else {
            missingGenLegion.push(`${g.generalName}(${g.generalId}) 势力=${fid}`);
        }
    }
}
const cultures = [...new Set([...cityN.keys(), ...genCult.keys()])].sort();
console.log('\n══ 二、66 文化覆盖（据点 / 武将）══');
let bad = 0;
for (const c of cultures) {
    const cities = cityN.get(c) ?? 0;
    const gens = genCult.get(c)?.size ?? 0;
    if (!cities || !gens) {
        bad++;
        console.log(`   ${!cities ? '❌ 0据点' : ''}${!cities && !gens ? ' / ' : ''}${!gens ? '❌ 0武将' : ''} ${c}`);
    }
}
console.log(`   文化 ${cultures.length} 个，0 据点或 0 武将的 ${bad} 个`);

// ── 三、军团解析完整性 ──
const ERA_YEAR: Record<string, number> = { antiquity: -300, feudal: 800, castle: 1200, imperial: 1600 };
console.log('\n══ 三、军团解析完整性 ══');
console.log(`   武将 ${genTotal} 位，解析不到军团 ${missingGenLegion.length} 位`);
for (const x of missingGenLegion.slice(0, 20)) console.log('   ❌ ' + x);

const styles = [...new Set((CITIES_V2 as any[]).map((c) => c.buildingStyle).filter(Boolean))] as string[];
const styleMiss: string[] = [];
for (const style of styles) {
    for (const [tag] of ERAS) {
        if (!resolveCultureEraLegionName(ERA_YEAR[tag], style)) styleMiss.push(`${style}|${tag}`);
    }
}
console.log(`   无武将守城：建筑风格 ${styles.length} 种 × 4 时代，解析不到文化军团 ${styleMiss.length} 个`);
for (const x of styleMiss.slice(0, 12)) console.log('   ❌ ' + x);

// 情报：哪些文化军团没有武将直接套用（后备层，不算错误）
const legionNames = [...new Set(Object.values(CULTURE_LEGION_NAMES as any))] as string[];
const unused = legionNames.filter((n) => !genLegion.has(n));
console.log(`   情报：文化军团 ${legionNames.length} 支，无武将直接套用 ${unused.length} 支（作无将守城/百岁旗号后备层，不算错）`);
for (const n of unused.slice(0, 10)) console.log(`      · ${n}`);
if (unused.length > 10) console.log(`      …其余 ${unused.length - 10} 支`);
