/**
 * 势力旗号验收：没登记旗号、靠截名字前两字撞到一起的才算错。
 *
 * 同国号可以同旗（12-13 主人定），登记表里写成一样的是有意的；
 * 非汉字区一律图案旗（12-24），旗上没有字，也就无所谓撞字。
 *
 * 🔴 [2026-08-26 主人：「全面检查，旗号没有。」]
 *
 *    实际渲染的旗号口径（`CityAssetManager.getProcessedFlagText`）：
 *      SANDBOX_DISPLAY_NAMES 登记优先 → 未登记则用势力名 → **一律截前两字**。
 *    所以「没登记」不等于「没旗号」，但**截出来撞车**就等于两面旗分不清。
 *
 *    ⚠️ 解析这张表必须同时认 `xxx: '..'` 和 `'xxx': '..'` 两种 key 写法 ——
 *    我第一版正则只认不带引号的，954 条只读出 146 条，凭空误报了 8 组假重复。
 *
 * 跑法：npx tsx --import ./tools/sim-preload.mjs tools/audit-faction-flags.mts
 */
import { readFileSync } from 'node:fs';
import { wantsCultureSymbol } from '../src/data/FlagOneChar';
import { getFactionCultureAt } from '../src/data/FactionCulture';

let fail = 0;
const ok = (m: string) => console.log(`  ✅ ${m}`);
const bad = (m: string) => { console.log(`  🔴 ${m}`); fail++; };

const FA = readFileSync('src/data/factions.ts', 'utf8');
const SD = readFileSync('src/data/SandboxDisplayNames.ts', 'utf8');
const CI = readFileSync('src/data/cities_v2.ts', 'utf8');

const names = new Map([...FA.matchAll(/id:\s*'([^']+)',\s*name:\s*'([^']+)'/g)].map((m) => [m[1], m[2]]));
const bodyM = /export const SANDBOX_DISPLAY_NAMES[^{]*\{([\s\S]*?)\n\};/.exec(SD);
if (!bodyM) throw new Error('找不到 SANDBOX_DISPLAY_NAMES');
// 🔴 两种 key 写法都要认
const flags = new Map([...bodyM[1].matchAll(/^\s*'?([A-Za-z_]\w*)'?\s*:\s*'([^']+)'/gm)].map((m) => [m[1], m[2]]));
const used = [...new Set([...CI.matchAll(/factionId:\s*'([^']+)'/g)].map((m) => m[1]))].sort();

const flagOf = (f: string): string => [...(flags.get(f) ?? names.get(f) ?? f)].slice(0, 2).join('');

console.log(`势力表 ${names.size} 个 / 有城 ${used.length} 个 / 旗号登记 ${flags.size} 条\n`);
console.log('旗号撞字（与渲染同口径：登记优先 → 势力名 → 截前两字）：');

const byFlag = new Map<string, string[]>();
for (const f of used) {
    if (f === 'panshu') continue;   // 叛军（panshu，无字旗）不显示旗号
    const g = flagOf(f);
    if (wantsCultureSymbol(f, names.get(f) ?? f, g, getFactionCultureAt(f, undefined))) continue;   // 图案旗，没有字
    byFlag.set(g, [...(byFlag.get(g) ?? []), f]);
}
const dup = [...byFlag].filter(([, v]) => v.length > 1 && v.some((f) => !flags.has(f)));
const same = [...byFlag].filter(([, v]) => v.length > 1 && v.every((f) => flags.has(f)));
if (dup.length) {
    for (const [g, v] of dup) bad(`「${g}」没登记旗号就撞了字：${v.map((f) => names.get(f) ?? f).join('、')}`);
} else ok(`写字的旗 ${byFlag.size} 种，没有因为漏登记而撞字的`);
if (same.length) console.log(`  ⚪ 同国号同旗 ${same.length} 组（登记如此）：${same.map(([g, v]) => `${g}×${v.length}`).join('、')}`);

// 旗号长度：AGENTS.md §4.4 旗面 1–2 汉字
const tooLong = [...flags].filter(([, g]) => [...g].length > 2);
if (tooLong.length) bad(`这些登记旗号超过 2 字：${tooLong.map(([f, g]) => `${names.get(f) ?? f}=${g}`).join(', ')}`);
else ok('登记旗号均为 1–2 字');

// 登记了却没有城的势力：不是错，但提示一下（可能是删城遗留）
const ghost = [...flags.keys()].filter((f) => !used.includes(f) && f !== 'panshu');
if (ghost.length) console.log(`  ⚪ ${ghost.length} 条登记的势力当前没有城（删城遗留，无害）`);

if (fail) { console.log(`\n🔴 ${fail} 项不符`); process.exit(1); }
console.log('\n✅ 全部符合');
