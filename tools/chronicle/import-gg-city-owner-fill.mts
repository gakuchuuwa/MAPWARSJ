/**
 * 导入 GG「据点历年归属补全」一批 → src/data/chronicle/ChronicleCityOwnership.ts（2026-11-18）。
 * 规则：
 *   · 只收落在「要补的时段」窗口里的行（窗口＝那一行已灭亡势力起归之年的次年 → 时段止年）；窗口外的行要在修正表 allowOutside 里点名才收；
 *   · 同一城 GG 自己同年两行，只留后一行；
 *   · 跟表里已有的行同年：已有行的势力那一年还在 → 保留已有行，不收 GG 行；已不存在（例：925 年写成沙陀，沙陀 923 年已改号后唐）→ 用 GG 行替换；
 *   · 修正表 drop 去掉 GG 的行、removeExisting 去掉表里本身写错的行；
 *   · 势力代号必须存在、年份必须在 FACTION_SPAN 存续期内，否则整批拒绝。
 * 跑法：npx tsx --import ./tools/sim-preload.mjs tools/chronicle/import-gg-city-owner-fill.mts <底表> <交付> <修正表> <批名> [--dry]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { CHRONICLE_CITY_OWNERSHIP as T } from '../../src/data/chronicle/ChronicleCityOwnership';
import { FACTION_SPAN } from '../../src/data/FactionLifeYears';
import { FACTIONS } from '../../src/data/factions';

const args = process.argv.slice(2).filter((a) => a !== '--dry');
const DRY = process.argv.includes('--dry');
const [sheetPath, delPath, fixPath, batch] = args;
const FILE = 'src/data/chronicle/ChronicleCityOwnership.ts';
type Fix = { replaceExisting?: Record<string, Record<string, string>>; allowOutside?: Record<string, number[]>; drop?: Record<string, number[]>; removeExisting?: Record<string, number[]> };
const fix: Fix = JSON.parse(readFileSync(fixPath, 'utf8'));
const sheet = new Map((JSON.parse(readFileSync(sheetPath, 'utf8')).cities as any[]).map((c) => [c.cityId, c]));
const del = JSON.parse(readFileSync(delPath, 'utf8')) as any[];
const fid = new Set(FACTIONS.map((f) => f.id));
const alive = (f: string, y: number) => { const s = FACTION_SPAN[f]; return !!s && y >= s.start - 1 && y <= s.end; };

const errs: string[] = [], log: string[] = [];
const result = new Map<string, [number, string][]>();
let add = 0, rep = 0, skipSame = 0, skipOut = 0, removed = 0;
for (const d of del) {
    const s = sheet.get(d.cityId);
    if (!s) { errs.push(`${d.cityId} 不在底表`); continue; }
    const win = (s.要补的时段 as any[]).map((g) => [Number(String(g.原因).match(/^(-?\d+) 年起归/)![1]) + 1, g.止] as const);
    const allow = new Set(fix.allowOutside?.[d.cityId] ?? []), drop = new Set(fix.drop?.[d.cityId] ?? []);
    const byYear = new Map<number, string>();
    for (const r of d.补行 ?? []) {
        if (drop.has(r.年)) continue;
        if (!fid.has(r.势力) || !alive(r.势力, r.年)) { errs.push(`${d.cityId} ${r.年} ${r.势力} 代号不存在或不在存续期`); continue; }
        const deadSameYear = (T[d.cityId] ?? []).some(([y, f]) => y === r.年 && !alive(f, y));   // 原表同年行本身势力已不存在 → 可替换
        if (!allow.has(r.年) && !deadSameYear && !win.some(([a, b]) => r.年 >= a && r.年 <= b)) { skipOut++; log.push(`不收（时段外）${d.cityId} ${d.名称} ${r.年} ${r.势力}`); continue; }
        byYear.set(r.年, r.势力);   // 同年后一行覆盖前一行
    }
    const rmv = new Set(fix.removeExisting?.[d.cityId] ?? []);
    const rows: [number, string][] = [];
    const doubt = String(d.存疑 ?? '');
    for (const [y, f] of T[d.cityId] ?? []) {
        if (rmv.has(y)) { removed++; log.push(`删原表行 ${d.cityId} ${d.名称} ${y} ${f}`); continue; }
        // 修正表点名替换的原表行
        const rf = fix.replaceExisting?.[d.cityId]?.[String(y)];
        if (rf) { if (!fid.has(rf) || !alive(rf, y)) errs.push(`${d.cityId} ${y} 替换代号 ${rf} 不合格`); rep++; log.push(`替换原表行（修正表）${d.cityId} ${d.名称} ${y} ${f} → ${rf}`); rows.push([y, rf]); continue; }
        // 原表这一行的势力当年已不存在、GG 在存疑里点名了这一年 → 原表写错，删。
        // 不删：前 550 年开局占位行；GG 记为「无对应势力」的时段（如秦末复立的燕、齐，留着正好无色）；同年 GG 有替代行的（下面替换）
        const noMatch = (d.无对应势力 ?? []).some((x: any) => { const m = String(x.时段).match(/^(-?\d+) 至 (-?\d+)/); return !!m && y >= Number(m[1]) - 15 && y <= Number(m[2]); });
        if (y !== -550 && !noMatch && !alive(f, y) && doubt.includes(`${y} `) && !byYear.has(y)) { removed++; log.push(`删原表错行（GG存疑点名）${d.cityId} ${d.名称} ${y} ${f}`); continue; }
        rows.push([y, f]);
    }
    for (const [y, f] of byYear) {
        const i = rows.findIndex((r) => r[0] === y);
        if (i < 0) { rows.push([y, f]); add++; continue; }
        if (rows[i][1] === f) { skipSame++; continue; }
        if (alive(rows[i][1], y)) { skipSame++; log.push(`不收（原表同年已有且有效）${d.cityId} ${d.名称} ${y} 原 ${rows[i][1]} / GG ${f}`); continue; }
        log.push(`替换原表行 ${d.cityId} ${d.名称} ${y} ${rows[i][1]} → ${f}`);
        rows[i] = [y, f]; rep++;
    }
    rows.sort((a, b) => a[0] - b[0]);
    result.set(d.cityId, rows);
}
if (errs.length) { console.error('导入失败：\n  ' + errs.join('\n  ')); process.exit(1); }
console.log(log.join('\n'));
console.log(`新增 ${add} 行，替换 ${rep} 行，删原表错行 ${removed} 行；不收：同年重复 ${skipSame}、时段外 ${skipOut}`);
if (DRY) { console.log('（--dry，未写文件）'); process.exit(0); }

const raw = readFileSync(FILE, 'utf8');
const eol = raw.includes('\r\n') ? '\r\n' : '\n';
const lines = raw.split(/\r?\n/);
const fmt = (rows: [number, string][]) => `[${rows.map(([y, f]) => `[${y}, '${f}']`).join(', ')}]`;
const tag = `GG${batch}补`;
const fresh: string[] = [];
for (const [id, rows] of result) {
    const k = lines.findIndex((l) => l.startsWith(`    ${id}: `));
    if (k < 0) { fresh.push(`    ${id}: ${fmt(rows)},`); continue; }
    const m = lines[k].match(/^(    \S+: )(\[\[.*?\]\]),(.*)$/);
    if (!m) { console.error(`${id} 那一行不是单行写法，拒绝改写`); process.exit(1); }
    const tail = m[3].trim();
    lines[k] = `${m[1]}${fmt(rows)},${tail ? ' ' + tail + '｜' + tag : '   // ' + tag}`;
}
if (fresh.length) {
    const end = lines.lastIndexOf('};');
    lines.splice(end, 0, `    // 2026-11-18 ${tag}：原先只有主线战事改写、表里没有的据点（出处见 剧本模式/99_GG任务与交付/GG交付_据点历年归属补全_*）`, ...fresh);
}
writeFileSync(FILE, lines.join(eol), 'utf8');
console.log(`已写 ${FILE}：改 ${result.size - fresh.length} 城、新入表 ${fresh.length} 城`);
