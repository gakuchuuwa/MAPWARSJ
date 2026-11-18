/**
 * 机检 GG「据点历年归属补全」交付（2026-11-18；同日口径修订）。
 * 跑法：npx tsx --import ./tools/sim-preload.mjs tools/chronicle/check-gg-city-owner-fill.mts <底表> <交付>
 *
 * 🔴 2026-11-18 口径修订（主人核出 4 个假错后定）：
 *   · 「每个时段都要有交代」由「段内有补行」改为**按结果判**：把交付补行并进现表，
 *     看该段起点生效的势力是否还是那个已亡势力。补行落在段起点前一年（接手年）是常态，
 *     按行所在的年份卡窗口只会误报——第 4 批 3 个、第 5 批 1 个假错都是这么来的。
 *   · 新增「该段不会无色」：对记了「无对应势力」的段，同样并表后取段起点生效的势力；
 *     若该势力在起点仍在存续期，这段不会因「势力已亡」而无色，而是错挂势力色。
 *     上一版机检完全看不见这一类。
 *   · 交付行的窗口校验保留导入工具的「原因年 + 1」口径（行落在接手年或更早的整段起笔都合法），
 *     只作提醒、不判错。
 */
import { readFileSync } from 'node:fs';
import { FACTION_SPAN } from '../../src/data/FactionLifeYears';
import { FACTIONS } from '../../src/data/factions';
import { CHRONICLE_CITY_OWNERSHIP as T } from '../../src/data/chronicle/ChronicleCityOwnership';
import { getFactionGenerals } from '../../src/data/FactionGenerals';
import { GENERAL_LIFE_YEARS, getGeneralDebutYear } from '../../src/data/GeneralLifeYears';

const [sheetPath, delPath] = process.argv.slice(2);
const sheet = JSON.parse(readFileSync(sheetPath, 'utf8')).cities as any[];
const del = JSON.parse(readFileSync(delPath, 'utf8')) as any[];
const S = new Map(sheet.map((c) => [c.cityId, c]));
const fid = new Set(FACTIONS.map((f) => f.id));
const NOVEL = /演义|小说|传说|相传|据记载|一般认为|杨家将|说岳|隋唐|英烈传|评书|戏曲/;
const err: string[] = [], warn: string[] = [], noColor: string[] = [];
let rows = 0, outSeg = 0;

const parseSeg = (s: unknown): [number, number] | null => {
  const m = String(s ?? '').match(/^(-?\d+) 至 (-?\d+)/);
  return m ? [Number(m[1]), Number(m[2])] : null;
};
const alive = (f: string, y: number) => { const sp = FACTION_SPAN[f]; return !!sp && y >= sp.start && y <= sp.end; };
/** 该势力某年在场武将集合（与游戏 isFactionIdle 同口径：任一武将在场即会挂色） */
const stageCache = new Map<string, Set<number>>();
function onStageYears(f: string): Set<number> {
  const hit = stageCache.get(f);
  if (hit) return hit;
  const set = new Set<number>();
  for (const g of getFactionGenerals(f)) {
    const id = (g as any).generalId ?? (g as any).id;
    const life = (GENERAL_LIFE_YEARS as any)[id];
    // 游戏口径：生卒年表里没有的武将一律算在场（generalOnStage 同判）
    if (!life) { for (let y = -550; y <= 1900; y++) set.add(y); break; }
    const from = getGeneralDebutYear(id) ?? life.birth;
    for (let y = from; y <= life.death; y++) set.add(y);
  }
  stageCache.set(f, set);
  return set;
}
/** 把交付补行并进现表（同年：现表那行势力当年已亡 → 用交付行替换，与导入工具一致） */
function proposedRows(cityId: string, d: any): [number, string][] {
  const out = [...(T[cityId] ?? [])];
  for (const r of d.补行 ?? []) {
    const i = out.findIndex((x) => x[0] === r.年);
    if (i < 0) out.push([r.年, r.势力]);
    else if (!alive(out[i][1], r.年)) out[i] = [r.年, r.势力];
  }
  out.sort((a, b) => a[0] - b[0]);
  return out;
}
const ownerAt = (rowsArr: [number, string][], y: number): [number, string] | undefined => {
  let hit: [number, string] | undefined;
  for (const row of rowsArr) if (row[0] <= y) hit = row;
  return hit;
};

for (const c of sheet) if (!del.some((d) => d.cityId === c.cityId)) err.push(`${c.cityId} ${c.名称} 交付里没有`);
for (const d of del) {
  const s = S.get(d.cityId);
  if (!s) { err.push(`${d.cityId} 不在底表`); continue; }
  // 窗口从「上一个已知归属行所在年」（原因里的年起）算起：补行常落在接手年（＝无色段起年的前一年），
  // 用「原因年 + 1」会把这类行误报成时段外；导入工具另有 deadSameYear 放行同年替换，两边口径一致。
  const segs = (s.要补的时段 as { 起: number; 止: number; 原因: string; 附近同期势力: string[] }[]).map((g) => ({ ...g, 窗起: Number(g.原因.match(/^(-?\d+) 年起归/)![1]) }));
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
    if (NOVEL.test(r.依据 ?? '')) err.push(`${tag} 出处用词「${r.依据.match(NOVEL)![0]}」`);
    if (!segs.some((g) => r.年 >= g.窗起 && r.年 <= g.止)) { outSeg++; warn.push(`${tag} 不在要补的时段内（${segs.map((g) => g.窗起 + '–' + g.止).join('、')}）`); }
    else if (!near.has(r.势力)) warn.push(`${tag} 不在附近同期势力里`);
  }

  const noMatch = ((d.无对应势力 ?? []) as any[]).map((x) => parseSeg(x.时段)).filter((x): x is [number, number] => !!x);
  const merged = proposedRows(d.cityId, d);
  // ① 每个时段都要交代：并表后段起点还挂在已亡势力上 → 真缺
  for (const g of segs) {
    if (noMatch.some(([a, b]) => a <= g.止 && b >= g.起)) continue;
    const hit = ownerAt(merged, g.起);
    if (!hit) { err.push(`${d.cityId} ${d.名称} 时段 ${g.起}–${g.止} 没有交代（段起点无归属行）`); continue; }
    if (!alive(hit[1], g.起)) err.push(`${d.cityId} ${d.名称} 时段 ${g.起}–${g.止} 没有交代（起 ${g.起} 仍挂已亡 ${hit[1]}）`);
  }
  // ② 记了「无对应势力」的段：并表后段起点势力还活着 → 不会无色，而是错挂
  //    「奥地利帝国」是主人 2026-11-18 定案并入哈布斯堡的，挂 habusibao 属预期，不算。
  for (const x of (d.无对应势力 ?? []) as any[]) {
    const a = parseSeg(x.时段);
    if (!a) continue;
    const [from, to] = a;
    const hit = ownerAt(merged, from);
    if (!hit) continue;
    const sp = FACTION_SPAN[hit[1]];
    if (!sp || !alive(hit[1], from)) continue;
    if (hit[1] === 'habusibao' && String(x.史实 ?? '').includes('奥地利帝国')) continue;
    // 只有「势力还在 + 当年有在场武将」才会真挂色；两样缺一就是无色
    const stage = onStageYears(hit[1]);
    const nextRow = merged.find((r) => r[0] > from);
    const segEnd = Math.min(to, nextRow ? nextRow[0] - 1 : to);
    const painted: number[] = [];
    for (let y = from; y <= segEnd; y++) if (alive(hit[1], y) && stage.has(y)) painted.push(y);
    if (!painted.length) continue;
    noColor.push(`${d.cityId} ${d.名称} ${from}–${to}（${x.史实}）现挂 ${hit[1]}（存续 ${sp.start}–${sp.end}），会真上色 ${painted[0]}${painted[painted.length - 1] > painted[0] ? '–' + painted[painted.length - 1] : ''}`);
  }
}
console.log(`交付 ${del.length} 城，补行 ${rows}；错 ${err.length}，提醒 ${warn.length}（其中不在要补时段内 ${outSeg}），不会无色 ${noColor.length}`);
console.log('── 错 ──\n' + err.join('\n'));
console.log('── 提醒 ──\n' + warn.join('\n'));
console.log('── 无对应段但不会无色 ──\n' + noColor.join('\n'));
