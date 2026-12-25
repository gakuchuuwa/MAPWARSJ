/**
 * 算出每个文化要画哪几档城、几个变体、险要朝哪几个方向，写出：
 *   - tools/topdown-cities/jobs.json                    给 bake.mjs 用
 *   - src/data/paintedCitiesManifest.generated.ts       给游戏选图用
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/topdown-cities/plan-jobs.mts
 * 据点增减、改文化、改城级、改路之后重跑本脚本，再跑 bake.mjs（只补缺的图）。
 */
import { existsSync, writeFileSync } from 'node:fs';
import { CITIES_V2 } from '../../src/data/cities_v2';
import { CITY_TYPE_BY_ERA } from '../../src/data/cityTypeByEra';
// @ts-ignore 画图脚本没有类型声明
import { CULTURES } from './cultures.mjs';
// @ts-ignore 同上
import { DIM } from './town.mjs';

const OUT = 'src/data/paintedCitiesManifest.generated.ts';
const LETTER: Record<string, string> = { big_city: 'b', medium_city: 'm', small_city: 's', stockade: 'c', pass: 'p' };
const HEAD = '/* 由 tools/topdown-cities/plan-jobs.mts 生成，不要手改。 */\n';
const TYPES = 'export const PAINTED_CITY_DIM: Record<string, { w: number; h: number; cy: number; flag: number; south: number; span: number }>';
if (!existsSync(OUT)) writeFileSync(OUT, `${HEAD}${TYPES} = {};\nexport const PAINTED_CITY_ERA: Record<string, number> = {};\nexport const PAINTED_CITY_SHEETS: Record<string, Record<string, number[]>> = {};\n`);
const { paintedPassAxis } = await import('../../src/map/paintedCities');

const count: Record<string, Record<string, Set<string>>> = {}, axes: Record<string, Set<number>> = {}, missing = new Set<string>();
/** 早晚两套分开数：只有那个时代真有据点够到这一档，才画那一档 */
const add = (cul: string, type: string, e: string, id: string) => ((count[cul] ??= {})[LETTER[type] + e] ??= new Set()).add(id);
for (const c of CITIES_V2) {
    const cul = c.buildingStyle ?? ''; if (!CULTURES[cul]) { missing.add(`${c.id}:${cul}`); continue; }
    if (c.type === 'pass') { (axes[cul] ??= new Set()).add(paintedPassAxis(c.id, c.lat, c.lng)); for (const e of 'el') add(cul, 'pass', e, c.id); continue; }
    const turn = CULTURES[cul].era ?? -Infinity, spans = CITY_TYPE_BY_ERA[c.id] ?? []; add(cul, c.type, 'l', c.id); if (!spans.length) add(cul, c.type, 'e', c.id);
    spans.forEach(([from, t], i) => { if (t === 'pass') return; if (from < turn) add(cul, t, 'e', c.id); if ((spans[i + 1]?.[0] ?? Infinity) > turn) add(cul, t, 'l', c.id); });
}
const variants = (n: number) => n <= 2 ? 1 : n <= 8 ? 2 : n <= 25 ? 3 : 4;
const sheets: Record<string, Record<string, number[]>> = {}, era: Record<string, number> = {}, jobs: object[] = [];
for (const cul of Object.keys(CULTURES)) {
    const turn = CULTURES[cul].era, use = count[cul] ?? {}; use.ce ??= new Set(); use.cl ??= new Set(); // 城寨档人人都备，主人新加小据点不会没图
    if (turn !== undefined) era[cul] = turn; sheets[cul] = {};
    for (const [type, l] of Object.entries(LETTER)) {
        for (const e of turn === undefined ? ['l'] : ['e', 'l']) {
            const ns = l === 'p' ? [...(axes[cul] ?? [])].sort() : use[l + e] ? Array.from({ length: variants(use[l + e].size) }, (_, i) => i) : []; if (!ns.length) continue;
            sheets[cul][l + e] = ns; for (const n of ns) jobs.push({ name: `${cul}_${l}${e}${n}`, culture: cul, type, early: e === 'e', v: l === 'p' ? 0 : n, axis: n }); }
    }
}
const dim = Object.fromEntries(Object.entries(LETTER).map(([t, l]) => { const d = DIM[t]; return [l, { w: d.W, h: d.H, cy: +(d.H * .54).toFixed(2), flag: Math.round(d.R * .88 - 14), south: Math.round(d.R * .88 + 3), span: d.R * 2 }]; }));
const table = Object.entries(sheets).map(([k, v]) => `    ${k}: ${JSON.stringify(v).replace(/"/g, '')},`).join('\n');
writeFileSync(OUT, `${HEAD}/** 各城级图的画布大小（据点层 zoom 9 像素）；cy＝城心在画布里的纵坐标；flag＝旗杆底在城心以北多少像素；south＝南墙外沿在城心以南多少像素；span＝城墙直径 */\n${TYPES} = ${JSON.stringify(dim).replace(/"/g, '')};\n/** 换样貌的年份：这一年之前用早期样貌（e），之后用后期（l）；没列的文化只有一套 */\nexport const PAINTED_CITY_ERA: Record<string, number> = ${JSON.stringify(era).replace(/"/g, '')};\n/** 文化 → 城级字母＋时代字母 → 有哪些变体（险要是朝向 0～3） */\nexport const PAINTED_CITY_SHEETS: Record<string, Record<string, number[]>> = {\n${table}\n};\n`);
writeFileSync('tools/topdown-cities/jobs.json', JSON.stringify(jobs));
console.log(`文化 ${Object.keys(sheets).length}，要画 ${jobs.length} 座；没有对应画法的据点 ${missing.size}`, [...missing].slice(0, 10).join(' '));
