/**
 * 导入 GG「开局据点势力归属查证（公元前550年）」交付文件 → src/data/chronicle/ChronicleCityOwnership.ts（2026-11-20）。
 *
 * 规则：
 *   1. cityId 必须存在于底表及 CITIES_V2 中；
 *   2. 势力代号必须在 FACTIONS 库中存在；
 *   3. 除 panshu（中立无主）外，势力在公元前550年必须存续（FACTION_SPAN.start <= -550 且 FACTION_SPAN.end >= -550）；
 *   4. 对已有表项：
 *      - 若尚无 <= -550 年记录：将 [-550, 势力] 作为首项插入；
 *      - 若已有 === -550 年记录：若势力不同则替换，相同则保留；
 *      - 若整城未入表：在文件末尾新加入表。
 *
 * 跑法：
 *   npx tsx tools/chronicle/import-gg-start-city-owner.mts <底表路径> <交付文件路径> [修正表路径] <批名> [--dry]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { CHRONICLE_CITY_OWNERSHIP as T } from '../../src/data/chronicle/ChronicleCityOwnership';
import { FACTION_SPAN } from '../../src/data/FactionLifeYears';
import { FACTIONS } from '../../src/data/factions';
import { CITIES_V2 } from '../../src/data/cities_v2';

const START_YEAR = -550;
const FILE = 'src/data/chronicle/ChronicleCityOwnership.ts';

const args = process.argv.slice(2).filter((a) => a !== '--dry');
const DRY = process.argv.includes('--dry');

if (args.length < 3) {
    console.error('用法: npx tsx tools/chronicle/import-gg-start-city-owner.mts <底表> <交付> [修正表] <批名> [--dry]');
    process.exit(1);
}

let sheetPath: string, delPath: string, fixPath: string | null = null, batchName: string;
if (args.length >= 4) {
    [sheetPath, delPath, fixPath, batchName] = args;
} else {
    [sheetPath, delPath, batchName] = args;
}

interface Fix {
    drop?: Record<string, boolean>;
    replaceFaction?: Record<string, string>;
    allowFactionSpan?: Record<string, boolean>;
}

const fix: Fix = fixPath ? JSON.parse(readFileSync(fixPath, 'utf8')) : {};
const sheet = new Map((JSON.parse(readFileSync(sheetPath, 'utf8')).cities as any[]).map((c) => [c.cityId, c]));
const del = JSON.parse(readFileSync(delPath, 'utf8')) as any[];

const fidSet = new Set(FACTIONS.map((f) => f.id));
const cityNameMap = new Map((CITIES_V2 as any[]).map((c) => [c.id, c.name]));

const isAlive550 = (f: string) => {
    if (f === 'panshu') return true;
    const s = FACTION_SPAN[f];
    return !!s && START_YEAR >= s.start && START_YEAR <= s.end;
};

const errs: string[] = [];
const log: string[] = [];

// cityId -> 新的 rows 数组
const result = new Map<string, [number, string][]>();
let insertedStart = 0;
let replacedStart = 0;
let skippedSame = 0;
let newCities = 0;

for (const d of del) {
    const cid = d.cityId;
    const cName = d.名称 ?? cityNameMap.get(cid) ?? cid;

    if (!sheet.has(cid)) {
        errs.push(`${cid} (${cName}) 不在底表中`);
        continue;
    }
    if (fix.drop?.[cid]) {
        log.push(`跳过（修正表 drop）${cid} ${cName}`);
        continue;
    }

    let startFaction = d.开局势力 ?? d.势力;
    if (fix.replaceFaction?.[cid]) {
        startFaction = fix.replaceFaction[cid];
    }

    if (!startFaction) {
        // 如果是无对应势力或跳过
        if (d.无对应势力 && Array.isArray(d.无对应势力) && d.无对应势力.length > 0) {
            // 史实无对应势力，按规范设为 panshu 中立无字旗
            startFaction = 'panshu';
            log.push(`自动挂中立 ${cid} ${cName}（GG注明无对应势力: ${d.无对应势力[0]?.史实 ?? ''}）`);
        } else {
            errs.push(`${cid} (${cName}) 缺少开局势力`);
            continue;
        }
    }

    if (!fidSet.has(startFaction)) {
        errs.push(`${cid} (${cName}) 势力代号 ${startFaction} 在 FACTIONS 库中不存在`);
        continue;
    }

    if (!fix.allowFactionSpan?.[cid] && !isAlive550(startFaction)) {
        const s = FACTION_SPAN[startFaction];
        errs.push(`${cid} (${cName}) 势力 ${startFaction} 在公元前550年不在世 (存续: ${s ? `${s.start}～${s.end}` : '无存续记录'})`);
        continue;
    }

    // 现表数据
    const existing = (T as Record<string, readonly (readonly [number, string])[]>)[cid];
    if (!existing || existing.length === 0) {
        // 全新据点入表
        result.set(cid, [[START_YEAR, startFaction]]);
        newCities++;
        log.push(`新入表 ${cid} ${cName} -550 ${startFaction}`);
    } else {
        const rows: [number, string][] = existing.map(([y, f]) => [y, f]);
        const idx550 = rows.findIndex((r) => r[0] === START_YEAR);

        if (idx550 >= 0) {
            if (rows[idx550][1] === startFaction) {
                skippedSame++;
            } else {
                log.push(`替换-550归属 ${cid} ${cName} ${rows[idx550][1]} → ${startFaction}`);
                rows[idx550] = [START_YEAR, startFaction];
                replacedStart++;
                result.set(cid, rows);
            }
        } else {
            // 没有刚好 -550 的行
            // 找是否已有更早的行 (< -550)
            const earlierIdx = rows.findIndex((r) => r[0] < START_YEAR);
            if (earlierIdx >= 0) {
                // 如果已有更早的行，在相应位置插入 -550
                const insertPos = rows.findIndex((r) => r[0] > START_YEAR);
                if (insertPos >= 0) {
                    rows.splice(insertPos, 0, [START_YEAR, startFaction]);
                } else {
                    rows.push([START_YEAR, startFaction]);
                }
                insertedStart++;
                log.push(`插入-550节点 ${cid} ${cName} ${startFaction}`);
                result.set(cid, rows);
            } else {
                // 最早的一行比 -550 晚，直接作为首项插入
                rows.unshift([START_YEAR, startFaction]);
                insertedStart++;
                log.push(`首项插入-550 ${cid} ${cName} ${startFaction}`);
                result.set(cid, rows);
            }
        }
    }
}

if (errs.length > 0) {
    console.error(`\n导入校验失败（共 ${errs.length} 处错误）：`);
    for (const e of errs) console.error(`  - ${e}`);
    process.exit(1);
}

console.log(log.join('\n'));
console.log(`\n统计：新入表据点 ${newCities} 座，插入开局首项 ${insertedStart} 座，替换已有开局项 ${replacedStart} 座，已有同势力跳过 ${skippedSame} 座。`);

if (DRY) {
    console.log('\n[DRY RUN] 预演完成，未写入文件。');
    process.exit(0);
}

// 写入 ChronicleCityOwnership.ts
const raw = readFileSync(FILE, 'utf8');
const eol = raw.includes('\r\n') ? '\r\n' : '\n';
const lines = raw.split(/\r?\n/);
const fmt = (rows: [number, string][]) => `[${rows.map(([y, f]) => `[${y}, '${f}']`).join(', ')}]`;
const tag = `GG开局补${batchName}`;
const fresh: string[] = [];

for (const [id, rows] of result) {
    const k = lines.findIndex((l) => l.startsWith(`    ${id}: `));
    if (k < 0) {
        fresh.push(`    ${id}: ${fmt(rows)},   // ${tag}`);
        continue;
    }
    const m = lines[k].match(/^(    \S+: )(\[\[.*?\]\]),(.*)$/);
    if (!m) {
        console.error(`${id} 行非单行定义格式，拒绝写入`);
        process.exit(1);
    }
    const tail = m[3].trim();
    lines[k] = `${m[1]}${fmt(rows)},${tail ? ' ' + tail + '｜' + tag : '   // ' + tag}`;
}

if (fresh.length > 0) {
    const end = lines.lastIndexOf('};');
    lines.splice(end, 0, `    // 2026-11-20 ${tag}：全库补充开局（公元前550年）史实归属`, ...fresh);
}

writeFileSync(FILE, lines.join(eol), 'utf8');
console.log(`\n已成功写回 ${FILE}：更新修改 ${result.size - fresh.length} 城，新入表 ${fresh.length} 城。`);
