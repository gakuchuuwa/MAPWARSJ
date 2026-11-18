/**
 * 机检 GG「据点历年归属补全」交付（2026-11-18）。
 * 跑法：npx tsx --import ./tools/sim-preload.mjs tools/chronicle/check-gg-city-owner-fill.mts <底表> <交付>
 */
import { readFileSync } from 'node:fs';
import { FACTION_SPAN } from '../../src/data/FactionLifeYears';
import { FACTIONS } from '../../src/data/factions';

const [sheetPath, delPath] = process.argv.slice(2);
const sheet = JSON.parse(readFileSync(sheetPath, 'utf8')).cities as any[];
const del = JSON.parse(readFileSync(delPath, 'utf8')) as any[];
const S = new Map(sheet.map((c) => [c.cityId, c]));
const fid = new Set(FACTIONS.map((f) => f.id));
const NOVEL = /演义|小说|传说|相传|据记载|一般认为|杨家将|说岳|隋唐|英烈传|评书|戏曲/;
const err: string[] = [], warn: string[] = [];
let rows = 0, outSeg = 0;
const D = new Map(del.map((d) => [d.cityId, d]));
for (const c of sheet) if (!D.has(c.cityId)) err.push(`${c.cityId} ${c.名称} 交付里没有`);
for (const d of del) {
  const s = S.get(d.cityId);
  if (!s) { err.push(`${d.cityId} 不在底表`); continue; }
  const segs = (s.要补的时段 as { 起: number; 止: number; 原因: string; 附近同期势力: string[] }[]).map((g) => ({ ...g, 窗起: Number(g.原因.match(/^(-?\d+) 年起归/)![1]) + 1 }));
  const near = new Set(segs.flatMap((g) => g.附近同期势力.map((x) => x.match(/（([a-z0-9_]+)）/)?.[1])));
  let prev = -Infinity;
  for (const r of d.补行 ?? []) {
    rows++;
    const tag = `${d.cityId} ${d.名称} ${r.年} ${r.势力}`;
    if (!Number.isInteger(r.年)) { err.push(`${tag} 年份不是整数`); continue; }
    if (!fid.has(r.势力)) { err.push(`${tag} 势力代号不存在`); continue; }
    const sp = FACTION_SPAN[r.势力];
    if (sp && (r.年 < sp.start || r.年 > sp.end)) err.push(`${tag} 不在该势力存续 ${sp.start}–${sp.end} 内`);
    if (r.年 > 1864) err.push(`${tag} 超过 1864`);
    if (r.年 < prev) err.push(`${tag} 年份没有升序`); else if (r.年 === prev) warn.push(`${tag} 与上一行同年，导入时只留后一行`);
    prev = r.年;
    if (!String(r.依据 ?? '').trim()) err.push(`${tag} 没有出处`);
    if (NOVEL.test(r.依据 ?? '')) err.push(`${tag} 出处用词「${r.依据.match(NOVEL)[0]}」`);
    if (!segs.some((g) => r.年 >= g.窗起 && r.年 <= g.止)) { outSeg++; warn.push(`${tag} 不在要补的时段内（${segs.map((g) => g.窗起 + '–' + g.止).join('、')}）`); }
    else if (!near.has(r.势力)) warn.push(`${tag} 不在附近同期势力里`);
  }
  // 每个时段都要有交代
  for (const g of segs) {
    const hit = (d.补行 ?? []).some((r: any) => r.年 >= g.窗起 && r.年 <= g.止) || (d.无对应势力 ?? []).length;
    if (!hit) err.push(`${d.cityId} ${d.名称} 时段 ${g.起}–${g.止} 没有交代`);
  }
}
console.log(`交付 ${del.length} 城，补行 ${rows}；错 ${err.length}，提醒 ${warn.length}（其中不在要补时段内 ${outSeg}）`);
console.log('── 错 ──\n' + err.join('\n'));
console.log('── 提醒 ──\n' + warn.join('\n'));
