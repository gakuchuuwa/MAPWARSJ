/**
 * 文化战略特性审计（2026-10-24 重写；原 2026-07-29 版按 16 母体 × 五张战斗六维表审计，已作废）
 *
 * 🔴 现行口径（2026-10-18 主人定 + 2026-10-24 代码现状）：
 *   · 文化 100% 归属**大战略层**，不进战斗八环 ⇒ `TIER_TABLE` / `SPEED_TABLE` **已废除（空表）**；
 *     再往里写数值不会被读取，等于死数据。
 *   · 现行文化表按 **69 文化**开键（62 二级 + 7 三级；2026-10-26 新增湖广，2026-12-27 新增埃及、巴比伦）：
 *     `RECRUIT_TABLE`（募兵）、
 *     `CITY_TROOP_CAP_TABLE`（据点驻军上限），
 *     其余文化一律 ×1.00（不写键 = 1.00，属正常，不是缺键）。
 *   · 另有特长清单：来去如风、舟楫之利、翻山越岭、平原疾行——里面的文化 ID 必须是 69 之一，写错会静默失效。
 *   · 一个文化恰好一条（2026-12-29）；用不用得上另见 tools/check-culture-traits.mts。
 *
 * 本脚本检查：
 *   ① 69 文化键表：键必须在 69 文化里、不能有多余键、倍率在合理区间；
 *   ② TIER_TABLE / SPEED_TABLE 必须为空（已废除；若非空 = 回潮，报硬伤）；
 *   ③ 特性清单里的文化 ID 全部合法、无重复；
 *   ④ 输出每个文化吃到的战略特性（情报）。
 *
 * 用法：npm run culture:audit
 * 退出码：0 = 全绿；1 = 有硬伤
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfgSrc = fs.readFileSync(path.join(ROOT, 'src/config/GameConfig.ts'), 'utf-8');
const hierSrc = fs.readFileSync(path.join(ROOT, 'src/systems/CultureHierarchy.ts'), 'utf-8');

let failed = 0;
const fail = (msg) => { failed++; console.log('  ✗ ' + msg); };
const info = (msg) => console.log('  · ' + msg);

// ── 69 文化：62 二级 + 7 三级，全部从 CultureHierarchy.ts 读（避免第二份权威）──
function grabBlock(name) {
    const i = hierSrc.indexOf('export const ' + name);
    if (i < 0) throw new Error('CultureHierarchy.ts 里找不到 ' + name);
    const eq = hierSrc.indexOf('=', i);
    let start = eq + 1;
    while (/\s/.test(hierSrc[start])) start++;
    const open = hierSrc[start];
    const close = open === '[' ? ']' : '}';
    let depth = 0;
    for (let k = start; k < hierSrc.length; k++) {
        if (hierSrc[k] === open) depth++;
        else if (hierSrc[k] === close) { depth--; if (depth === 0) return hierSrc.slice(start, k + 1); }
    }
    throw new Error(name + ' 括号不配对');
}
const branchKeys = (block) => [...block.matchAll(/\bkey:\s*'([A-Za-z0-9_]+)'/g)].map((m) => m[1]);
const L2 = branchKeys(grabBlock('CULTURE_62_GROUPS'));
const L3 = branchKeys(grabBlock('LAYER3_CUSTOM_GROUPS'));
const CULTURES = [...L2, ...L3];
const CULTURE_SET = new Set(CULTURES);
console.log('=== 69 文化键（62 二级 + 7 三级）===');
console.log(`  二级 ${L2.length}｜三级 ${L3.length}｜合计 ${CULTURES.length}`);
if (L2.length !== 62 || L3.length !== 7 || CULTURES.length !== 69) {
    fail(`应为 62+7=69，实为 ${L2.length}+${L3.length}=${CULTURES.length}`);
}

// ── 读 GameConfig.CULTURE_COMBAT 里的表 / 清单 ──
const CC_AT = cfgSrc.indexOf('static CULTURE_COMBAT');
const ccBody = cfgSrc.slice(CC_AT);
function grabTable(name) {
    const i = ccBody.indexOf(name + ':');
    if (i < 0) throw new Error('GameConfig 里找不到 ' + name);
    const start = ccBody.indexOf('{', i);
    let depth = 0, end = -1;
    for (let k = start; k < ccBody.length; k++) {
        if (ccBody[k] === '{') depth++;
        else if (ccBody[k] === '}') { depth--; if (depth === 0) { end = k; break; } }
    }
    const body = ccBody.slice(start + 1, end);
    const out = {};
    for (const m of body.matchAll(/([A-Za-z_][A-Za-z0-9_]*)\s*:\s*([\d.]+)/g)) out[m[1]] = parseFloat(m[2]);
    return out;
}
function grabList(name, body = ccBody) {
    const i = body.indexOf(name + ':');
    if (i < 0) throw new Error('GameConfig 里找不到 ' + name);
    const start = body.indexOf('[', i);
    let depth = 0, end = -1;
    for (let k = start; k < body.length; k++) {
        if (body[k] === '[') depth++;
        else if (body[k] === ']') { depth--; if (depth === 0) { end = k; break; } }
    }
    return [...body.slice(start, end + 1).matchAll(/'([A-Za-z0-9_]+)'/g)].map((m) => m[1]);
}

const TABLES = {
    RECRUIT_TABLE: grabTable('RECRUIT_TABLE'),
    CITY_TROOP_CAP_TABLE: grabTable('CITY_TROOP_CAP_TABLE'),
};
const LISTS = {
    MOUNTAIN_MARCH_IMMUNE_CULTURES: grabList('MOUNTAIN_MARCH_IMMUNE_CULTURES'),
    STEPPE_CULTURES: grabList('STEPPE_CULTURES'),
    BOAT_CULTURES: grabList('BOAT_CULTURES'),
    PLAIN_SPEED_BONUS_CULTURES: grabList('PLAIN_SPEED_BONUS_CULTURES'),
};

// ── ① 69 文化键表 ──
console.log('\n=== ① 69 文化键表（69 文化开键；未写键 = ×1.00）===');
let bad = 0;
for (const [tn, t] of Object.entries(TABLES)) {
    const keys = Object.keys(t);
    const unknown = keys.filter((k) => !CULTURE_SET.has(k));
    const outOfRange = keys.filter((k) => !(t[k] >= 1 && t[k] <= 2));
    if (unknown.length) { fail(`${tn} 含非 69 文化键: ${unknown.join(', ')}`); bad++; }
    if (outOfRange.length) { fail(`${tn} 倍率越界(1~2): ${outOfRange.map((k) => `${k}=${t[k]}`).join(', ')}`); bad++; }
    console.log(`  ${tn}: ${keys.length} 个加成键${unknown.length ? '' : ' ✓'}｜${keys.map((k) => `${k}×${t[k]}`).join('、')}`);
}
if (!bad) info('两张策略表键全部落在 69 文化内');

// ── ② 已废除的两张表必须为空 ──
console.log('\n=== ② 已废除表必须为空（文化不进战斗八环 / 行军速度由兵种+地形决定）===');
const TIER = grabTable('TIER_TABLE');
const SPEED = grabTable('SPEED_TABLE');
const tierKeys = Object.keys(TIER), speedKeys = Object.keys(SPEED);
if (tierKeys.length) fail(`TIER_TABLE 非空（${tierKeys.length} 键）—— 该表已废除，写入不会被读取；要恢复文化战斗加成立案前先问主人`);
else info('TIER_TABLE 为空 ✓（已废除）');
if (speedKeys.length) fail(`SPEED_TABLE 非空（${speedKeys.length} 键）—— 该表已废除，写入不会被读取`);
else info('SPEED_TABLE 为空 ✓（已废除）');

// ── ③ 特性清单合法性 ──
console.log('\n=== ③ 特性清单（文化 ID 必须合法、不重复）===');
for (const [ln, list] of Object.entries(LISTS)) {
    const unknown = list.filter((k) => !CULTURE_SET.has(k));
    const dup = list.filter((k, i) => list.indexOf(k) !== i);
    if (unknown.length) fail(`${ln} 含非 69 文化: ${unknown.join(', ')}`);
    if (dup.length) fail(`${ln} 有重复: ${dup.join(', ')}`);
    if (!unknown.length && !dup.length) info(`${ln}: ${list.length} 个（${list.join('、')}）✓`);
}
// ── 乱斗里七个文化各自专属的一条 ──
const mtAt = ccBody.indexOf('MELEE_TRAITS: {');
if (mtAt < 0) throw new Error('GameConfig 里找不到 MELEE_TRAITS');
const MELEE_TRAITS = [...ccBody.slice(mtAt, ccBody.indexOf('PASS_GARRISON_MULT', mtAt)).matchAll(/^\s+([A-Z][A-Z_]*): \{/gm)].map((m) => m[1]).filter((k) => k !== 'MELEE_TRAITS');
const mtBad = MELEE_TRAITS.filter((k) => !CULTURE_SET.has(k));
if (mtBad.length) fail(`MELEE_TRAITS 含非 69 文化: ${mtBad.join(', ')}`);
else info(`MELEE_TRAITS: ${MELEE_TRAITS.length} 个（${MELEE_TRAITS.join('、')}）✓`);

// ── ④ 每个文化吃到的特性（情报）──
console.log('\n=== ④ 文化战略特性一览（情报）===');
const traitOf = (c) => {
    const t = [];
    if (TABLES.RECRUIT_TABLE[c]) t.push(`募兵×${TABLES.RECRUIT_TABLE[c]}`);
    if (TABLES.CITY_TROOP_CAP_TABLE[c]) t.push(`驻军上限×${TABLES.CITY_TROOP_CAP_TABLE[c]}`);
    if (LISTS.MOUNTAIN_MARCH_IMMUNE_CULTURES.includes(c)) t.push('翻山越岭');
    if (LISTS.STEPPE_CULTURES.includes(c)) t.push('来去如风');
    if (LISTS.BOAT_CULTURES.includes(c)) t.push('舟楫之利');
    if (LISTS.PLAIN_SPEED_BONUS_CULTURES.includes(c)) t.push('平原疾行');
    if (MELEE_TRAITS.includes(c)) t.push('乱斗专属一条');
    return t;
};
const odd = CULTURES.filter((c) => traitOf(c).length !== 1);
if (odd.length) fail(`应当一个文化恰好一条，不对的：${odd.map((c) => `${c}（${traitOf(c).join('、') || '没有'}）`).join('、')}`);
else info('69 个文化各恰好一条 ✓');
for (const c of CULTURES) {
    const t = traitOf(c);
    if (t.length) console.log(`  ${c.padEnd(14)} ${t.join('、')}`);
}

console.log(failed ? `\n✗ 审计未通过：${failed} 处硬伤` : '\n✓ 文化战略特性审计全绿');
process.exit(failed ? 1 : 0);
