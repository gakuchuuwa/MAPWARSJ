/**
 * 只读审计脚本（2026-11-24 CC追加）：
 * 扫描全库 CITIES_V2，列出「挂在该据点的武将登场年（getGeneralDebutYear）早于建城年（CITY_FOUNDED_YEAR）」的据点清单。
 * 跑法：npx tsx --import ./tools/sim-preload.mjs tools/chronicle/audit-city-debut-vs-founded.mts
 */
(import.meta as { env?: unknown }).env ??= { DEV: false };
import { writeFileSync } from 'node:fs';
import { CITIES_V2 } from '../../src/data/cities_v2';
import { CITY_FOUNDED_YEAR } from '../../src/data/cityFoundedYears';
import { getCityAnchoredGenerals } from '../../src/data/CityGeneralBridge';
import { getGeneralDebutYear } from '../../src/data/GeneralLifeYears';

interface Row {
    cityId: string;
    cityName: string;
    founded: number;
    generalId: string;
    generalName: string;
    debut: number;
    diff: number;
}

const rows: Row[] = [];
let noFoundedCount = 0;
let noFoundedWithDebut = 0;
const citySet = new Set<string>();

for (const c of CITIES_V2) {
    const founded = CITY_FOUNDED_YEAR[c.id];
    const gens = getCityAnchoredGenerals(c.id);
    if (founded === undefined) {
        noFoundedCount++;
        if (gens.some((g) => getGeneralDebutYear(g.generalId) !== null)) noFoundedWithDebut++;
        continue;
    }
    for (const g of gens) {
        const debut = getGeneralDebutYear(g.generalId);
        if (debut !== null && debut < founded) {
            citySet.add(c.id);
            rows.push({
                cityId: c.id,
                cityName: c.name,
                founded,
                generalId: g.generalId,
                generalName: g.generalName,
                debut,
                diff: founded - debut,
            });
        }
    }
}

rows.sort((a, b) => b.diff - a.diff || a.cityId.localeCompare(b.cityId));

const fmtY = (y: number) => (y < 0 ? `前${-y}` : `${y}`);
const md: string[] = [
    '# AA 交付｜武将登场年早于建城年据点清单（2026-11-24）',
    '',
    '> 给 CC 审断（判断是史书有更早记载需改建城年，还是武将挂错了据点）。由只读脚本 `tools/chronicle/audit-city-debut-vs-founded.mts` 自动扫描全库 `CITIES_V2`（' + CITIES_V2.length + ' 座）生成。',
    '',
    `- **命中据点**：**${citySet.size} 座**（共 **${rows.length} 条** 武将记录，按「差值从大到小」排序）`,
    `- **附报未填建城年据点**：全库共 ${noFoundedCount} 座未登记建城年（其中 ${noFoundedWithDebut} 座有武将登场年，现按新规则暂以最早登场年显示）。`,
    '',
    '| 据点名 | cityId | 建城年 | 武将 | generalId | 登场年 | 早于建城年 |',
    '|---|---|---:|---|---|---:|---:|',
];
for (const r of rows) {
    md.push(`| ${r.cityName} | \`${r.cityId}\` | ${fmtY(r.founded)} | ${r.generalName} | \`${r.generalId}\` | ${fmtY(r.debut)} | ${r.diff} 年 |`);
}

const outPath = '剧本模式/99_GG任务与交付/AA交付_武将登场年早于建城年据点清单_2026-11-24.md';
writeFileSync(outPath, md.join('\n') + '\n', 'utf8');
console.log(`扫描全库 ${CITIES_V2.length} 座据点：命中 ${citySet.size} 座（${rows.length} 条武将记录）；未填建城年 ${noFoundedCount} 座（有登场年 ${noFoundedWithDebut} 座）`);
console.log(`已输出：${outPath}`);
