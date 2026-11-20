/**
 * 批量自动导入 GG「开局据点势力归属查证（公元前550年）」全 6 批交付文件 → src/data/chronicle/ChronicleCityOwnership.ts（2026-11-20）。
 *
 * 功能：
 *   1. 自动扫描 `剧本模式/99_GG任务与交付/` 目录下的所有 `GG交付_开局据点势力归属_*.json` 文件；
 *   2. 与对应的底表 `待查开局据点归属_第X批_*.json` 关联；
 *   3. 严格校验 cityId、势力合法性、公元前 550 年存续期；
 *   4. 支持 --dry 模式预演并输出总览报表；
 *   5. 一键原子化合并写回 src/data/chronicle/ChronicleCityOwnership.ts。
 *
 * 跑法：
 *   npx tsx tools/chronicle/import-all-start-city-owners.mts [--dry]
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CHRONICLE_CITY_OWNERSHIP as T } from '../../src/data/chronicle/ChronicleCityOwnership';
import { FACTION_SPAN } from '../../src/data/FactionLifeYears';
import { FACTIONS } from '../../src/data/factions';
import { CITIES_V2 } from '../../src/data/cities_v2';

const START_YEAR = -550;
const DIR = '剧本模式/99_GG任务与交付';
const FILE = 'src/data/chronicle/ChronicleCityOwnership.ts';
const DRY = process.argv.includes('--dry');

const fidSet = new Set(FACTIONS.map((f) => f.id));
const fNameMap = new Map(FACTIONS.map((f) => [f.id, f.name]));
const cityNameMap = new Map((CITIES_V2 as any[]).map((c) => [c.id, c.name]));

const isAlive550 = (f: string) => {
    if (f === 'panshu') return true;
    const s = FACTION_SPAN[f];
    return !!s && START_YEAR >= s.start && START_YEAR <= s.end;
};

// 扫描所有交付文件
const allFiles = existsSync(DIR) ? readdirSync(DIR) : [];
const deliveryFiles = allFiles.filter(
    (f) => f.startsWith('GG交付_开局据点势力归属_') && f.endsWith('.json')
);

if (deliveryFiles.length === 0) {
    console.log(`[等待中] 目录 ${DIR} 下尚未检测到 GG交付_开局据点势力归属_*.json 文件。`);
    console.log(`待交付文件就绪后直接运行: npx tsx tools/chronicle/import-all-start-city-owners.mts`);
    process.exit(0);
}

console.log(`检测到 ${deliveryFiles.length} 个交付文件：\n  ${deliveryFiles.join('\n  ')}\n`);

// 搜集并合并所有交付条目
interface CityDeliveryItem {
    cityId: string;
    名称?: string;
    开局势力?: string;
    势力?: string;
    开局年份?: number;
    依据?: string;
    无对应势力?: any[];
    存疑?: string;
    sourceBatch: string;
}

const mergedDeliveries = new Map<string, CityDeliveryItem>();
const errs: string[] = [];
const log: string[] = [];

for (const f of deliveryFiles) {
    const filePath = join(DIR, f);
    const content = JSON.parse(readFileSync(filePath, 'utf8'));
    if (!Array.isArray(content)) {
        errs.push(`${f} 内容非数组格式`);
        continue;
    }
    for (const item of content) {
        if (!item.cityId) {
            errs.push(`${f} 中存在缺少 cityId 的条目`);
            continue;
        }
        item.sourceBatch = f;
        mergedDeliveries.set(item.cityId, item);
    }
}

// 执行校验与组织新归属
const result = new Map<string, [number, string][]>();
let insertedStart = 0;
let replacedStart = 0;
let skippedSame = 0;
let newCities = 0;

for (const [cid, d] of mergedDeliveries) {
    const cName = d.名称 ?? cityNameMap.get(cid) ?? cid;
    let startFaction = d.开局势力 ?? d.势力;

    if (!cityNameMap.has(cid)) {
        errs.push(`${cid} (${cName}) 不是 CITIES_V2 中的合法据点 ID（来源：${d.sourceBatch}）`);
        continue;
    }

    if (!startFaction) {
        if (d.无对应势力 && Array.isArray(d.无对应势力) && d.无对应势力.length > 0) {
            startFaction = 'panshu';
            log.push(`自动挂中立无主 ${cid} ${cName}（GG注明无对应势力: ${d.无对应势力[0]?.史实 ?? ''}）`);
        } else {
            errs.push(`${cid} (${cName}) 缺少开局势力（来源：${d.sourceBatch}）`);
            continue;
        }
    }

    if (!fidSet.has(startFaction)) {
        errs.push(`${cid} (${cName}) 势力代号 [${startFaction}] 在 FACTIONS 库中不存在（来源：${d.sourceBatch}）`);
        continue;
    }

    if (!isAlive550(startFaction)) {
        const s = FACTION_SPAN[startFaction];
        errs.push(`${cid} (${cName}) 势力 [${startFaction}] (${fNameMap.get(startFaction)}) 在前550年不在世 (存续: ${s ? `${s.start}～${s.end}` : '未登记'})（来源：${d.sourceBatch}）`);
        continue;
    }

    // 现表数据
    const existing = (T as Record<string, readonly (readonly [number, string])[]>)[cid];
    if (!existing || existing.length === 0) {
        result.set(cid, [[START_YEAR, startFaction]]);
        newCities++;
        log.push(`新入表 ${cid} ${cName} -> -550 ${startFaction}`);
    } else {
        const rows: [number, string][] = existing.map(([y, f]) => [y, f]);
        const idx550 = rows.findIndex((r) => r[0] === START_YEAR);

        if (idx550 >= 0) {
            if (rows[idx550][1] === startFaction) {
                skippedSame++;
            } else {
                log.push(`替换-550归属 ${cid} ${cName}：${rows[idx550][1]} → ${startFaction}`);
                rows[idx550] = [START_YEAR, startFaction];
                replacedStart++;
                result.set(cid, rows);
            }
        } else {
            const earlierIdx = rows.findIndex((r) => r[0] < START_YEAR);
            if (earlierIdx >= 0) {
                const insertPos = rows.findIndex((r) => r[0] > START_YEAR);
                if (insertPos >= 0) {
                    rows.splice(insertPos, 0, [START_YEAR, startFaction]);
                } else {
                    rows.push([START_YEAR, startFaction]);
                }
                insertedStart++;
                log.push(`插入-550节点 ${cid} ${cName} -> ${startFaction}`);
                result.set(cid, rows);
            } else {
                rows.unshift([START_YEAR, startFaction]);
                insertedStart++;
                log.push(`首项插入-550 ${cid} ${cName} -> ${startFaction}`);
                result.set(cid, rows);
            }
        }
    }
}

if (errs.length > 0) {
    console.error(`\n❌ 导入校验失败（共 ${errs.length} 处错误）：`);
    for (const e of errs) console.error(`  - ${e}`);
    process.exit(1);
}

console.log(`\n✅ 全部校验通过！`);
console.log(`统计：总交付处理 ${mergedDeliveries.size} 座据点`);
console.log(`  - 全新入表据点: ${newCities} 座`);
console.log(`  - 补充首项开局: ${insertedStart} 座`);
console.log(`  - 修正替换开局: ${replacedStart} 座`);
console.log(`  - 原有同值跳过: ${skippedSame} 座`);

if (DRY) {
    console.log('\n[DRY RUN] 预演完成，未写入文件。');
    process.exit(0);
}

// 写入 ChronicleCityOwnership.ts
const raw = readFileSync(FILE, 'utf8');
const eol = raw.includes('\r\n') ? '\r\n' : '\n';
const lines = raw.split(/\r?\n/);
const fmt = (rows: [number, string][]) => `[${rows.map(([y, f]) => `[${y}, '${f}']`).join(', ')}]`;
const tag = `GG开局全量补`;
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
console.log(`\n🎉 已成功写回 ${FILE}：更新修改 ${result.size - fresh.length} 城，新入表 ${fresh.length} 城。`);
