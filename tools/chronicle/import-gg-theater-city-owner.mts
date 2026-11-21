/**
 * 导入 GG「战区据点归属」差异交付 → ChronicleCityOwnership.ts
 * 口径：开局年份＝战区抵达年；开局势力＝该年归属；panshu＝文化旗兜底（非势力，允许写入）。
 * 跑法：npx tsx --import ./tools/sim-preload.mjs tools/chronicle/import-gg-theater-city-owner.mts <交付.json> [批名] [--dry]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { CHRONICLE_CITY_OWNERSHIP as T } from '../../src/data/chronicle/ChronicleCityOwnership';
import { FACTION_SPAN } from '../../src/data/FactionLifeYears';
import { FACTIONS } from '../../src/data/factions';
import { CITIES_V2 } from '../../src/data/cities_v2';

const FILE = 'src/data/chronicle/ChronicleCityOwnership.ts';
const args = process.argv.slice(2).filter((a) => a !== '--dry');
const DRY = process.argv.includes('--dry');
const [delPath, batchName = '战区'] = args;
if (!delPath) {
    console.error('用法: npx tsx --import ./tools/sim-preload.mjs tools/chronicle/import-gg-theater-city-owner.mts <交付.json> [批名] [--dry]');
    process.exit(1);
}

const del = JSON.parse(readFileSync(delPath, 'utf8')) as any[];
if (!Array.isArray(del)) {
    console.error('交付文件必须是数组');
    process.exit(1);
}

const fidSet = new Set(FACTIONS.map((f) => f.id));
const cityNameMap = new Map((CITIES_V2 as any[]).map((c) => [c.id, c.name]));
const alive = (f: string, y: number) => {
    if (f === 'panshu') return true;
    const s = FACTION_SPAN[f];
    return !!s && y >= s.start && y <= s.end;
};

const errs: string[] = [];
const log: string[] = [];
const result = new Map<string, [number, string][]>();
let inserted = 0, replaced = 0, skippedSame = 0, newCities = 0;

for (const d of del) {
    const cid = d.cityId as string;
    const cName = d.名称 ?? cityNameMap.get(cid) ?? cid;
    const year = Number(d.开局年份 ?? d.年份);
    let fid = (d.开局势力 ?? d.势力) as string | undefined;
    if (!cid) { errs.push('缺 cityId'); continue; }
    if (!cityNameMap.has(cid)) { errs.push(`${cid} (${cName}) 不在 CITIES_V2`); continue; }
    if (!Number.isFinite(year)) { errs.push(`${cid} (${cName}) 缺合法开局年份`); continue; }
    if (!fid) {
        if (Array.isArray(d.无对应势力) && d.无对应势力.length > 0) {
            fid = 'panshu';
            log.push(`无对应势力→panshu ${cid} ${cName} ${year}`);
        } else {
            errs.push(`${cid} (${cName}) 缺开局势力`);
            continue;
        }
    }
    if (fid !== 'panshu' && !fidSet.has(fid)) {
        errs.push(`${cid} (${cName}) 势力 [${fid}] 不在 FACTIONS`);
        continue;
    }
    if (!alive(fid, year)) {
        const s = FACTION_SPAN[fid];
        errs.push(`${cid} (${cName}) [${fid}] 在 ${year} 不存续 (${s ? `${s.start}～${s.end}` : '无登记'})`);
        continue;
    }

    const existing = (T as Record<string, readonly (readonly [number, string])[]>)[cid];
    if (!existing || existing.length === 0) {
        result.set(cid, [[year, fid]]);
        newCities++;
        log.push(`新入表 ${cid} ${cName} ${year} ${fid}`);
        continue;
    }
    const rows: [number, string][] = existing.map(([y, f]) => [y, f]);
    const idx = rows.findIndex((r) => r[0] === year);
    if (idx >= 0) {
        if (rows[idx][1] === fid) { skippedSame++; continue; }
        log.push(`替换 ${cid} ${cName} ${year}: ${rows[idx][1]} → ${fid}`);
        rows[idx] = [year, fid];
        replaced++;
        result.set(cid, rows);
    } else {
        const pos = rows.findIndex((r) => r[0] > year);
        if (pos >= 0) rows.splice(pos, 0, [year, fid]);
        else rows.push([year, fid]);
        inserted++;
        log.push(`插入 ${cid} ${cName} ${year} ${fid}`);
        result.set(cid, rows);
    }
}

if (errs.length) {
    console.error(`❌ 校验失败 ${errs.length} 处：`);
    for (const e of errs) console.error('  -', e);
    process.exit(1);
}

console.log(log.join('\n'));
console.log(`\n✅ 交付 ${del.length} 城：新入表 ${newCities}，插入年点 ${inserted}，替换 ${replaced}，同值跳过 ${skippedSame}`);
if (DRY) { console.log('[DRY] 未写文件'); process.exit(0); }

const raw = readFileSync(FILE, 'utf8');
const eol = raw.includes('\r\n') ? '\r\n' : '\n';
const lines = raw.split(/\r?\n/);
const fmt = (rows: [number, string][]) => `[${rows.map(([y, f]) => `[${y}, '${f}']`).join(', ')}]`;
const tag = `GG${batchName}`;
const fresh: string[] = [];
for (const [id, rows] of result) {
    const k = lines.findIndex((l) => l.startsWith(`    ${id}: `));
    if (k < 0) {
        fresh.push(`    ${id}: ${fmt(rows)},   // ${tag}`);
        continue;
    }
    const m = lines[k].match(/^(    \S+: )(\[\[.*?\]\]),(.*)$/);
    if (!m) { console.error(`${id} 非单行定义，拒绝写入`); process.exit(1); }
    const tail = m[3].trim();
    lines[k] = `${m[1]}${fmt(rows)},${tail ? ' ' + tail + '｜' + tag : '   // ' + tag}`;
}
if (fresh.length) {
    const end = lines.lastIndexOf('};');
    lines.splice(end, 0, `    // ${tag}`, ...fresh);
}
writeFileSync(FILE, lines.join(eol), 'utf8');
console.log(`已写 ${FILE}：改 ${result.size - fresh.length} 城，新入表 ${fresh.length} 城`);
