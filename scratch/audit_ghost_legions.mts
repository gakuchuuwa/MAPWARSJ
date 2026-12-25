// @ts-nocheck
/**
 * 幽灵军团审计（2026-09-18 主人要求「不要再搞这种幽灵军团了」；2026-11-14 对齐二级 62 + 三级 5 现行口径）
 *
 * 跑法：npm run legion:ghost-audit
 *
 * 幽灵军团 = 某处引用了一个军团名，但这个名字在现行真源表（二级 62 文明 / 三级自定义）里查无此军，
 *           或无将据点按「当年时代 × 据点文化（buildingStyle）」取不到有效二级军团。
 */
import { FACTION_COMPOSITIONS } from '../src/data/FactionCompositions';
import { FACTIONS } from '../src/data/factions';
import { REGION_ORDER, REGION_LABELS } from '../src/systems/RegionSystem';
import {
    CULTURE_LEGION_NAMES,
    CULTURE_TIERS_MAP,
    getLegionCompositionByName,
    resolveCityLegionComposition,
    resolveCityLegionName,
} from '../src/types/CultureFormations';
import { LEVEL_2_CIV_62_LEGIONS } from '../src/data/level2Civ62Legions';
import { LEVEL_3_LEGIONS } from '../src/data/level3CustomLegions';
import { CITIES_V2 } from '../src/data/cities_v2';

const base16 = new Set(
    Object.values(CULTURE_TIERS_MAP)
        .flatMap((tiers) => (tiers ?? []).map((t) => t?.name).filter(Boolean)),
);
const lv2 = new Set(LEVEL_2_CIV_62_LEGIONS.map((l) => l.name));
const lv3 = new Set(LEVEL_3_LEGIONS.map((l) => l.name));
const registered = new Set([...base16, ...lv2, ...lv3]);

console.log(`真源表：一级 ${base16.size} + 二级 ${lv2.size} + 三级 ${lv3.size} = ${registered.size} 支已登记军团`);

const factionGhosts = [];
for (const [fid, c] of Object.entries(FACTION_COMPOSITIONS)) {
    const name = c?.legionName;
    if (!name) continue;
    if (getLegionCompositionByName(name)) continue;
    const label = FACTIONS.find((f) => f.id === fid)?.name ?? fid;
    factionGhosts.push(`${label}(${fid}) -> 【${name}】 legionType=${c.legionType ?? '-'}`);
}

const cultureGhosts = [];
for (const rg of REGION_ORDER) {
    const name = CULTURE_LEGION_NAMES[rg];
    if (!name) continue;
    if (getLegionCompositionByName(name)) continue;
    cultureGhosts.push(`${REGION_LABELS[rg] ?? rg}(${rg}) -> 【${name}】`);
}

const ERA_SAMPLE_YEARS = [-550, 700, 1200, 1600];
const cityGhosts = [];
for (const c of CITIES_V2 as any[]) {
    if (c.type === 'battlefield') continue;
    for (const year of ERA_SAMPLE_YEARS) {
        const comp = resolveCityLegionComposition(c.factionId, null, {
            cityId: c.id,
            buildingStyle: c.buildingStyle,
            year,
        });
        if (!comp) {
            const resolvedName = resolveCityLegionName(c.factionId, null, {
                cityId: c.id,
                buildingStyle: c.buildingStyle,
                year,
            });
            cityGhosts.push(`${c.name}(${c.id}, style=${c.buildingStyle ?? '-'}, year=${year}) -> 【${resolvedName ?? '未取到'}】`);
            break;
        }
    }
}

console.log(`\n① 势力挂了查无此军的军团名：${factionGhosts.length} 个`);
for (const l of factionGhosts) console.log('   ' + l);
console.log(`\n② 显式文化区军团指针悬空：${cultureGhosts.length} 个`);
for (const l of cultureGhosts) console.log('   ' + l);
console.log(`\n③ 据点无将守城（四时代 × buildingStyle）取不到有效军团：${cityGhosts.length} 座`);
for (const l of cityGhosts) console.log('   ' + l);

const bad = factionGhosts.length + cultureGhosts.length + cityGhosts.length;
console.log(bad === 0 ? '\n✅ 无幽灵军团' : `\n🔴 幽灵军团 ${bad} 处`);
process.exit(bad === 0 ? 0 : 1);
