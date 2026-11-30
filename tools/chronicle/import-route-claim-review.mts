/**
 * 把「路过改旗回表待核」核对结果（DD 两轮 ＋ BB 复核，2026-11-30）写进历年归属表 ChronicleCityOwnership.ts。
 * 只导「是」行：起年一行 [起年, 路过方]；失去年份早于表里原有下一次易手时，再加 [失去年份, 失去后归谁]。
 * 年份一律写史书那一年，表项本就「自次年起生效」（主人：变化一定要在次年）。
 * 起年可晚于路过（路过时没占，史书记后来才归）——照史写表，路过改旗自会在次年回表、到起年再翻。
 * 下列情况不导、列进冲突清单：起年与失去年份颠倒、失去后归谁不认得而又需要它、
 * 表里 (起年, 失去年份) 之间已有别家表项（表与核对结论打架，要人看）。
 *
 * 跑法：npx tsx --import ./tools/sim-preload.mjs tools/chronicle/import-route-claim-review.mts [--apply]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { FACTIONS } from '../../src/data/factions.ts';
import { CHRONICLE_CITY_OWNERSHIP as T } from '../../src/data/chronicle/ChronicleCityOwnership.ts';
import { GameConfig } from '../../src/config/GameConfig.ts';

const CSV = '剧本模式/99_GG任务与交付/路过改旗回表待核_2026-11-30.csv';
const TABLE = 'src/data/chronicle/ChronicleCityOwnership.ts';
const END = GameConfig.TIME.TIMELINE_END_YEAR;
const APPLY = process.argv.includes('--apply');

const nameToId = new Map<string, string>();
for (const f of FACTIONS as { id: string; name: string }[]) if (!nameToId.has(f.name)) nameToId.set(f.name, f.id);
const yearOf = (s: string): number | null => {
    const m = s.match(/(前|公元|-)?\s*(\d{1,4})/);
    return m ? (m[1] === '前' || m[1] === '-' ? -Number(m[2]) : Number(m[2])) : null;
};

type Row = { ev: string; claimYear: number; cityId: string; city: string; to: string; toId?: string; start: number | null; loss: number | null; heir: string; heirId?: string };
const rows: Row[] = [];
const lines = readFileSync(CSV, 'utf8').replace(/^﻿/, '').split(/\r?\n/).slice(1).filter(Boolean);
for (const l of lines) {
    const c = l.split(',').map((x) => x.replace(/^"|"$/g, ''));
    // BB 复核栏不是「同」就以 BB 为准（判定翻转、改年、纪年笔误）
    const verdict = c[9] && c[9] !== '同' ? c[9] : c[8];
    if (!verdict?.startsWith('是')) continue;
    rows.push({
        ev: c[0], claimYear: Number(c[1]), cityId: c[3], city: c[4], to: c[6], toId: nameToId.get(c[6]),
        start: yearOf(verdict.slice(1)), loss: c[10] ? yearOf(c[10]) : null, heir: c[11] ?? '', heirId: nameToId.get(c[11] ?? ''),
    });
}
rows.sort((a, b) => (a.start ?? 0) - (b.start ?? 0));

/** CC 复核否掉的行（城|路过方）：理由写在这里 */
const CC_REJECT = new Map<string, string>([
    // 准噶尔 1717 入藏一组里混进了新疆的城：1720 清军只驱准出藏，龟兹、克里雅山口 1759 平准回之前从未归清
    ['city_yiluolucheng|zhunge', 'CC：龟兹在塔里木，不在西藏；1720 清只收藏地，此城 1759 才归清'],
    ['city_keliyashankou|zhunge', 'CC：克里雅山口在昆仑北麓，同上，1720 不归清'],
    // BB 第二轮撤回：阿里一带 1717 准噶尔只是过兵未设治；吉麦城址未定。只留卫藏的萨迦、桑珠孜、江孜
    ...['city_qionglong', 'city_mapangyongcuo', 'city_rituzong', 'city_zhadunzong', 'city_longmucuo', 'city_gadake', 'city_payangyi', 'city_saga', 'city_jimai']
        .map((id) => [`${id}|zhunge`, 'BB 撤回：1717 准噶尔过兵未设治／城址未定'] as [string, string]),
]);
// 第二轮（未导入 67 行）的定案不走本脚本，已按 DD/BB 建议由 CC 逐条裁定后直接改表，行尾注「路过改旗核对第二轮2026-11-30」

const add = new Map<string, [number, string][]>();   // 每城要插的表项
const taken = new Map<string, { f: string; s: number; e: number }[]>();   // 已收的区间，同方同段多场路过只记一次
const bad: string[] = [];
for (const r of rows) {
    const tag = `${r.ev} ${r.claimYear} ${r.city}(${r.cityId}) →${r.to} 起${r.start} 失${r.loss} 归${r.heir}`;
    if (!r.toId) { bad.push(`${tag}｜路过方势力名不认得`); continue; }
    const rej = CC_REJECT.get(`${r.cityId}|${r.toId}`);
    if (rej) { bad.push(`${tag}｜${rej}`); continue; }
    if (r.start == null || r.loss == null) { bad.push(`${tag}｜起年或失去年份缺`); continue; }
    if (r.loss <= r.start) { bad.push(`${tag}｜失去年份不晚于起年`); continue; }
    if ((taken.get(r.cityId) ?? []).some((t) => t.f === r.toId && r.start! >= t.s && r.start! < t.e)) continue;
    const tbl = T[r.cityId] ?? [];
    const inside = tbl.filter(([y, f]) => y > r.start! && y < r.loss! && f !== r.toId);
    if (inside.length) { bad.push(`${tag}｜表里期间已有别家：${inside.map(([y, f]) => `${y} ${f}`).join('、')}`); continue; }
    const sameYear = tbl.find(([y, f]) => y === r.start && f !== r.toId);
    if (sameYear) { bad.push(`${tag}｜表里同年已有 ${sameYear[1]}`); continue; }
    const next = tbl.find(([y]) => y > r.start!);
    const needEnd = r.loss < END && (!next || next[0] > r.loss);
    if (needEnd && !r.heirId) { bad.push(`${tag}｜失去后归谁不认得（${r.heir || '空'}）`); continue; }
    (taken.get(r.cityId) ?? taken.set(r.cityId, []).get(r.cityId)!).push({ f: r.toId, s: r.start, e: r.loss });
    const list = add.get(r.cityId) ?? add.set(r.cityId, []).get(r.cityId)!;
    list.push([r.start, r.toId]);
    if (needEnd) list.push([r.loss, r.heirId!]);
}

// 合并、排序、去重（同年同方）
const merged = new Map<string, [number, string][]>();
for (const [cityId, extra] of add) {
    const all = [...(T[cityId] ?? []).map(([y, f]) => [y, f] as [number, string]), ...extra];
    all.sort((a, b) => a[0] - b[0]);
    const out: [number, string][] = [];
    for (const r of all) if (!out.some((o) => o[0] === r[0] && o[1] === r[1])) out.push(r);
    const sameYearDiff = out.filter((r, i) => out.findIndex((o) => o[0] === r[0]) !== i);
    if (sameYearDiff.length) { bad.push(`${cityId}｜合并后同年两家：${sameYearDiff.map(([y, f]) => `${y} ${f}`).join('、')}`); continue; }
    merged.set(cityId, out);
}

console.log(`「是」${rows.length} 行；可导 ${merged.size} 城（${[...add.values()].reduce((s, l) => s + l.length, 0)} 条表项）；不导 ${bad.length} 行`);
console.log(bad.join('\n'));
writeFileSync('tools/chronicle/_route-claim-import-plan.json', JSON.stringify({ add: Object.fromEntries(add), bad }, null, 1));

if (APPLY) {
    let src = readFileSync(TABLE, 'utf8');
    const stamp = '路过改旗核对2026-11-30（DD/BB，CC核）';
    for (const [cityId, out] of merged) {
        const re = new RegExp(`(\\n    ${cityId}: )\\[\\[[^\\n]*?\\]\\](,)( *//[^\\n]*)?`);
        const m = src.match(re);
        if (!m) { console.warn(`表里找不到 ${cityId}，跳过`); continue; }
        const arr = `[${out.map(([y, f]) => `[${y}, '${f}']`).join(', ')}]`;
        const comment = m[3] ? `${m[3]}｜${stamp}` : ` // ${stamp}`;
        src = src.replace(re, `$1${arr}$2${comment}`);
    }
    writeFileSync(TABLE, src);
    console.log(`已写入 ${merged.size} 城`);
}
