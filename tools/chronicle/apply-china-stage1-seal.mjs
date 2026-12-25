// 第一段中国块（前550—公元280）封箱合入工具：
// 1. 合并 Claude 的《无主与缺项补全方案_第一段中国_2026-12-13.json》（50城patch + 成都[-550,gushu]）
// 2. 合并 ChatGPT 的《建城年回调方案_第一段中国_2026-12-13.json》（79城建城年回调 + 12城新露出无主补齐）
// 仅按行精准修改涉及的 city_xxx 行，其余行与注释一字不动。
// 用法：node tools/chronicle/apply-china-stage1-seal.mjs [--dry-run | --apply]
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import 'tsx/cjs';
import '../sim-preload.mjs';

const require = createRequire(import.meta.url);
const { CHRONICLE_CITY_OWNERSHIP: origTable } = require('../../src/data/chronicle/ChronicleCityOwnership.ts');
const { FACTION_SPAN: spans } = require('../../src/data/FactionLifeYears.ts');
const { FACTIONS } = require('../../src/data/factions.ts');
const { CITY_FOUNDED_YEAR: origFounded } = require('../../src/data/cityFoundedYears.ts');

const applyMode = process.argv.includes('--apply');
const validFactions = new Set(FACTIONS.map(f => f.id));

const claudeSpec = JSON.parse(fs.readFileSync(
    fileURLToPath(new URL('../../docs/AGENTS/无主与缺项补全方案_第一段中国_2026-12-13.json', import.meta.url)), 'utf8'
));
const codexSpec = JSON.parse(fs.readFileSync(
    fileURLToPath(new URL('../../docs/AGENTS/建城年回调方案_第一段中国_2026-12-13.json', import.meta.url)), 'utf8'
));

// 1. 构建年表补丁映射：cityId -> { removeYears: Set, addOrReplace: Map<year, factionId> }
const ownershipPatches = new Map();
function ensurePatch(cityId) {
    if (!ownershipPatches.has(cityId)) {
        ownershipPatches.set(cityId, { removeYears: new Set(), addOrReplace: new Map() });
    }
    return ownershipPatches.get(cityId);
}

for (const item of claudeSpec) {
    if (item.action !== 'patch') continue;
    const p = ensurePatch(item.cityId);
    for (const y of item.removeYears ?? []) p.removeYears.add(y);
    for (const [y, f] of item.addOrReplaceEntries ?? []) {
        if (f !== 'panshu' && !validFactions.has(f)) throw new Error(`无效势力id: ${f} (${item.cityId})`);
        p.addOrReplace.set(y, f);
    }
}

// 成都：gushu.start 已对齐开局年 -550，替换 [-550, 'panshu'] 为 [-550, 'gushu']
{
    const p = ensurePatch('city_chengdu');
    p.addOrReplace.set(-550, 'gushu');
    p.removeYears.add(-401);
}

// 合并 ChatGPT 的 12 座新露出无主城补丁
for (const item of codexSpec) {
    if (!item.newGapExposed || !item.suggestedOwnerEntries?.length) continue;
    const p = ensurePatch(item.cityId);
    for (const ent of item.suggestedOwnerEntries) {
        const y = ent.chronicleYear;
        const f = ent.factionId;
        if (f !== 'panshu' && !validFactions.has(f)) throw new Error(`无效势力id: ${f} (${item.cityId})`);
        // 若 Claude 已针对同一年给出补丁则不覆盖，否则写入
        if (!p.addOrReplace.has(y)) p.addOrReplace.set(y, f);
    }
}

// 2. 构建建城年回调映射：cityId -> { newFoundedYear, note }
const foundedPatches = new Map();
for (const item of codexSpec) {
    if (!Number.isInteger(item.newFoundedYear) || item.newFoundedYear === 0) {
        throw new Error(`无效建城年: ${item.cityId} -> ${item.newFoundedYear}`);
    }
    foundedPatches.set(item.cityId, item);
}

// 3. 应用年表补丁（行级修改）
const ownPath = fileURLToPath(new URL('../../src/data/chronicle/ChronicleCityOwnership.ts', import.meta.url));
const ownLines = fs.readFileSync(ownPath, 'utf8').split('\n');
let ownModified = 0;
const ownErrors = [];

const newOwnLines = ownLines.map(line => {
    const stripped = line.replace(/\r$/, '');
    const m = /^(\s*)(city_[a-z0-9_]+)(:\s*\[)(.*)(\],?)(\s*(?:\/\/.*)?)$/.exec(stripped);
    if (!m) return line;
    const hasCR = line.endsWith('\r');
    const [, indent, cityId, prefix, body, closeBracket, comment] = m;
    const patch = ownershipPatches.get(cityId);
    if (!patch) return line;
    const origRows = origTable[cityId];
    if (!origRows) return line;

    const byYear = new Map();
    for (const [y, f] of origRows) {
        if (patch.removeYears.has(y)) continue;
        byYear.set(y, f);
    }
    for (const [y, f] of patch.addOrReplace.entries()) {
        byYear.set(y, f);
    }
    const merged = [...byYear.entries()].sort((a, b) => a[0] - b[0]);

    // 校验 [-550, 280] 内在 [max(-550, newFounded), 280] 无新增未建立/已灭亡异常
    const fYear = foundedPatches.get(cityId)?.newFoundedYear ?? origFounded[cityId] ?? -550;
    const startY = Math.max(-550, fYear);
    for (let y = startY; y <= 280; y++) {
        if (y === 0) continue;
        let owner;
        for (let i = merged.length - 1; i >= 0; i--) {
            if (merged[i][0] < y || (i === 0 && merged[i][0] === y && y === -550)) {
                owner = merged[i][1];
                break;
            }
        }
        const sp = spans[owner];
        if (sp && owner !== 'panshu' && (y < sp.start || y > sp.end)) {
            ownErrors.push({ cityId, year: y, owner, span: sp });
            break;
        }
    }

    const serialized = merged.map(([y, f]) => `[${y}, '${f}']`).join(', ');
    if (serialized === body) return line;
    ownModified++;
    return `${indent}${cityId}${prefix}${serialized}${closeBracket}${comment}${hasCR ? '\r' : ''}`;
});

// 4. 应用建城年补丁（行级修改）
const fyPath = fileURLToPath(new URL('../../src/data/cityFoundedYears.ts', import.meta.url));
const fyLines = fs.readFileSync(fyPath, 'utf8').split('\n');
let fyModified = 0;
const fyMatched = new Set();

const newFyLines = fyLines.map(line => {
    const stripped = line.replace(/\r$/, '');
    const m = /^(\s*)(city_[a-z0-9_]+)(:\s*)(-?\d+)(,?)(\s*(?:\/\/.*)?)$/.exec(stripped);
    if (!m) return line;
    const hasCR = line.endsWith('\r');
    const [, indent, cityId, sep, oldValStr, comma, comment] = m;
    const item = foundedPatches.get(cityId);
    if (!item) return line;
    fyMatched.add(cityId);
    const oldVal = Number(oldValStr);
    if (oldVal === item.newFoundedYear) return line;
    fyModified++;
    const tag = ` // 2026-12-13 回调(${oldVal}→${item.newFoundedYear}, ${item.earliestEventId} ${item.historicalPlace || item.earliestEventName})`;
    const cleanComment = comment ? `${comment.trimEnd()}｜回调(${oldVal}→${item.newFoundedYear},${item.earliestEventId})` : tag;
    return `${indent}${cityId}${sep}${item.newFoundedYear}${comma}${cleanComment}${hasCR ? '\r' : ''}`;
});

const fyMissing = [...foundedPatches.keys()].filter(id => !fyMatched.has(id));
console.log(`年表拟修改: ${ownModified} 城 (目标 ${ownershipPatches.size} 城), 存续冲突: ${ownErrors.length}`);
if (ownErrors.length) console.log('存续冲突明细:', ownErrors);
console.log(`建城年拟修改: ${fyModified} 城 (匹配 ${fyMatched.size}/${foundedPatches.size}), 未匹配: ${fyMissing.join(',') || '无'}`);

if (applyMode && ownErrors.length === 0 && fyMissing.length === 0) {
    fs.writeFileSync(ownPath, newOwnLines.join('\n'), 'utf8');
    fs.writeFileSync(fyPath, newFyLines.join('\n'), 'utf8');
    console.log('已写入 ChronicleCityOwnership.ts 与 cityFoundedYears.ts。');
} else if (!applyMode) {
    console.log('dry-run 完成，未写入文件。');
}
