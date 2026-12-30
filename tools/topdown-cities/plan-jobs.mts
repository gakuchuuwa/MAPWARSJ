/**
 * 大城按据点与年代单独作画。其余算出每个文化要画哪几档城、几个变体、关隘朝哪几个方向、每座要塞用哪种形制、哪些文化要画战场小村子，写出：
 *   - tools/topdown-cities/jobs.json                    给 bake.mjs 用
 *   - src/data/paintedCitiesManifest.generated.ts       给游戏选图用
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/topdown-cities/plan-jobs.mts
 * 据点增减、改文化、改城级、改路之后重跑本脚本，再跑 bake.mjs（只补缺的图）。
 */
import { writeFileSync } from 'node:fs';
import { GameConfig } from '../../src/config/GameConfig';
import { CITIES_V2 } from '../../src/data/cities_v2';
import { CITY_FOUNDED_YEAR } from '../../src/data/cityFoundedYears';
import { CITY_TYPE_BY_ERA } from '../../src/data/cityTypeByEra';
// @ts-ignore 画图脚本没有类型声明
import { CULTURES } from './cultures.mjs';
// @ts-ignore 同上
import { GRAND_CITIES } from './grand/index.mjs';
// @ts-ignore 同上
import { DIM } from './town.mjs';
import { passLook } from './pass-look.mts';
import { FORT_SITES, fortWater } from './fort-look.mts';
// @ts-ignore 同上
import { FORTS } from './fort-styles.mjs';
import { BATTLEFIELDS } from '../../src/data/Battlefields';
import { nearestCityCulture } from '../../src/map/paintedCities';

const OUT = 'src/data/paintedCitiesManifest.generated.ts';
const LETTER: Record<string, string> = { big_city: 'b', medium_city: 'm', small_city: 's', stockade: 'c', pass: 'p' };
/** 堡垒要塞：据点 → 各年代用哪张图；同文化、同形制的几座轮换变体 */
const forts: Record<string, { peak: string; periods: [number, string][] }> = {}, fortJobs = new Map<string, object>(), fortTurn: Record<string, number> = {};
const fortJob = (cul: string, early: boolean, site?: string, water = 0, form?: string, v = 0): string => {
    const plain = !site && !water && !form && !v, name = `${cul}_f${early ? 'e' : 'l'}${plain ? '0' : `_${site ?? 'x'}${water}${form ?? ''}_${v}`}`;
    fortJobs.set(name, { name, culture: cul, type: 'fort', early, site, water, form, v }); return name;
};
for (const cul of Object.keys(CULTURES)) { if (!FORTS[cul]) throw new Error(`文化缺少要塞画法：${cul}`); fortJob(cul, false); if (CULTURES[cul].era !== undefined) fortJob(cul, true); }
const HEAD = '/* 由 tools/topdown-cities/plan-jobs.mts 生成，不要手改。 */\n';
const TYPES = 'export const PAINTED_CITY_DIM: Record<string, { w: number; h: number; cy: number; flag: number; south: number; span: number }>';

const jobs: object[] = [];
const big: Record<string, { peak: string; periods: [number, string][] }> = {};
const count: Record<string, Record<string, Set<string>>> = {}, axes: Record<string, Set<number>> = {}, looks: Record<string, number> = {}, missing = new Set<string>();
/** 早晚两套分开数：只有那个时代真有据点够到这一档，才画那一档 */
const add = (cul: string, type: string, e: string, id: string) => type !== 'big_city' && ((count[cul] ??= {})[LETTER[type] + e] ??= new Set()).add(id);
for (const c of CITIES_V2) {
    const cul = c.buildingStyle ?? ''; if (!CULTURES[cul]) { missing.add(`${c.id}:${cul}`); continue; }
    if (c.type === 'pass' && c.branch === '堡垒要塞') {
        const s = FORT_SITES[c.id]; if (!s) throw new Error(`要塞没有登记地势，请补 fort-look.mts：${c.name}（${c.id}）`);
        const k = [cul, s.site, s.water ?? '', s.form ?? ''].join('|'), v = fortTurn[k] = (fortTurn[k] ?? -1) + 1, start = CITY_FOUNDED_YEAR[c.id], era = CULTURES[cul].era;
        const steps: [number, boolean, string?][] = s.steps ?? (s.form || era === undefined || start >= era ? [[start, false, s.form]] : [[start, true, s.form], [era, false, s.form]]);
        const periods = steps.map(([from, early, form]): [number, string] => [from, fortJob(cul, early, s.site, fortWater(s.water), form, v % 3)]);
        forts[c.id] = { peak: periods[periods.length - 1][1], periods: periods.length > 1 ? periods.reverse() : [] };
        continue;
    }
    if (c.type === 'pass') { (axes[cul] ??= new Set()).add(looks[c.id] = passLook(c)); for (const e of 'el') add(cul, 'pass', e, c.id); continue; }
    const turn = CULTURES[cul].era ?? -Infinity, spans = CITY_TYPE_BY_ERA[c.id] ?? [];
    add(cul, c.type, 'l', c.id);
    if (!spans.length) add(cul, c.type, 'e', c.id);
    // 据点已显示但首段城级尚未开始时，地图沿用原城级。按城寨的做法备齐早期图，不改变已有变体数。
    const start = Math.max(GameConfig.TIME.TIMELINE_START_YEAR, CITY_FOUNDED_YEAR[c.id]);
    if (c.type !== 'big_city' && spans.length && start < turn && start < spans[0][0]) {
        (count[cul] ??= {})[LETTER[c.type] + 'e'] ??= new Set();
    }
    if (c.type === 'big_city' || spans.some(([, t]) => t === 'big_city')) {
        const forms: [number | null, unknown, boolean?][] = GRAND_CITIES[c.id];
        if (!forms?.length) throw new Error(`大城缺少专属画法：${c.name}（${c.id}）`);
        const periods: [number, string][] = [];
        let peak = '';
        forms.forEach(([from, , selected], v) => {
            const name = 'big_' + c.id.slice(5) + (from === null ? '' : '_' + from);
            jobs.push({ name, culture: cul, type: 'big_city', city: c.id, v });
            if (from !== null) periods.unshift([from, name]);
            if (selected || !peak && v === forms.length - 1) peak = name;
        });
        big[c.id] = { peak, periods };
    }
    spans.forEach(([from, t], i) => { if (t === 'pass') return; if (from < turn) add(cul, t, 'e', c.id); if ((spans[i + 1]?.[0] ?? Infinity) > turn) add(cul, t, 'l', c.id); });
}
/** 有战场的文化才画小村子：文化＋时代字母 */
const villages = new Set(BATTLEFIELDS.map(b => { const cul = nearestCityCulture(b.lat, b.lng) ?? '', turn = CULTURES[cul]?.era; return `${cul}|v${turn !== undefined && b.scriptYear < turn ? 'e' : 'l'}`; }));
const variants = (n: number) => n <= 2 ? 1 : n <= 8 ? 2 : n <= 25 ? 3 : 4;
const sheets: Record<string, Record<string, number[]>> = {}, era: Record<string, number> = {};
for (const cul of Object.keys(CULTURES)) {
    const turn = CULTURES[cul].era, use = count[cul] ?? {}; use.ce ??= new Set(); use.cl ??= new Set(); // 城寨档人人都备，主人新加小据点不会没图
    if (turn !== undefined) era[cul] = turn; sheets[cul] = {};
    for (const [type, l] of Object.entries(LETTER)) {
        for (const e of turn === undefined ? ['l'] : ['e', 'l']) {
            const ns = l === 'p' ? [...(axes[cul] ?? [])].sort((a, b) => a - b) : use[l + e] ? Array.from({ length: variants(use[l + e].size) }, (_, i) => i) : []; if (!ns.length) continue;
            sheets[cul][l + e] = ns; for (const n of ns) jobs.push({ name: `${cul}_${l}${e}${n}`, culture: cul, type, early: e === 'e', v: l === 'p' ? 0 : n, axis: n }); }
    }
}
for (const q of villages) { const [cul, l] = q.split('|'); if (!sheets[cul]) continue; sheets[cul][l] = [0, 1, 2]; for (const n of [0, 1, 2]) jobs.push({ name: `${cul}_${l}${n}`, culture: cul, type: 'village', early: l === 've', v: n }); }
jobs.push(...fortJobs.values());
const dim = Object.fromEntries([...Object.entries(LETTER), ['fort', 'f'], ['village', 'v']].map(([t, l]) => { const d = t === 'fort' ? { ...DIM[t], R: 35 } : DIM[t]; /* 要塞按成图量出的外沿放旗和城名 */ return [l, { w: d.W, h: d.H, cy: +(d.H * .54).toFixed(2), flag: Math.round(d.R * .88 - 14), south: Math.round(d.R * .88 + 3), span: d.R * 2 }]; }));
const bigTable = Object.entries(big).map(([id, spec]) => `    ${id}: ${JSON.stringify(spec)},`).join('\n');
const table = Object.entries(sheets).map(([k, v]) => `    ${k}: ${JSON.stringify(v).replace(/"/g, '')},`).join('\n');
writeFileSync(OUT, `${HEAD}/** 各城级图的画布大小（据点层 zoom 9 像素）；cy＝城心在画布里的纵坐标；flag＝旗杆底在城心以北多少像素；south＝南墙外沿在城心以南多少像素；span＝城墙直径 */\n${TYPES} = ${JSON.stringify(dim).replace(/"/g, '')};\n/** 换样貌的年份：这一年之前用早期样貌（e），之后用后期（l）；没列的文化只有一套 */\nexport const PAINTED_CITY_ERA: Record<string, number> = ${JSON.stringify(era).replace(/"/g, '')};\n/** 大城按据点编号独立选图，periods 按起始年倒序；peak 供无年代的模式使用。 */\nexport const PAINTED_BIG_CITIES: Record<string, { peak: string; periods: [number, string][] }> = {\n${bigTable}\n};\n/** 文化 → 城级字母＋时代字母 → 有哪些变体（险要是朝向号，见 PAINTED_PASS_LOOK） */\nexport const PAINTED_CITY_SHEETS: Record<string, Record<string, number[]>> = {\n${table}\n};\n/** 险要 → 朝向号：朝向 0～7 每档 22.5 度，一侧临水再加 8 或 16；算法与名关依据见 tools/topdown-cities/pass-look.mts */\nexport const PAINTED_PASS_LOOK: Record<string, number> = ${JSON.stringify(looks).replace(/"/g, '')};\n/** 堡垒要塞 → 各年代用哪张图（写法同大城）；没列的按文化取通用图 fl0、fe0。地势与形制见 tools/topdown-cities/fort-look.mts、fort-styles.mjs */\nexport const PAINTED_FORTS: Record<string, { peak: string; periods: [number, string][] }> = {\n${Object.entries(forts).map(([id, f]) => `    ${id}: ${JSON.stringify(f)},`).join('\n')}\n};\n`);
writeFileSync('tools/topdown-cities/jobs.json', JSON.stringify(jobs));
console.log(`要塞 ${Object.keys(forts).length} 座，要塞图 ${fortJobs.size} 张`);
console.log(`文化 ${Object.keys(sheets).length}，要画 ${jobs.length} 座；没有对应画法的据点 ${missing.size}`, [...missing].slice(0, 10).join(' '));
