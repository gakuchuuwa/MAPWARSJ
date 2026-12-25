/**
 * DE 建筑素材套用率审计 —— 回答「所有风格的建筑，游戏里都用上了吗」。
 *
 * 把游戏**实际会请求**的素材目录全枚举出来，和 public/SUCAI_BUILDING 的 2471 个目录对账，
 * 列出「引用了但素材不存在」（会 404/崩）和「素材存在但从没被引用」（闲置）。
 *
 * 引用来源：
 *   ① TerritorySystem 的三个建筑池（小城 AGE2 / 中城 AGE3 / 大城 IMPERIAL 混合档）× 各风格
 *   ② 城堡：deCastleAssets 的三层映射（势力专属 → 文化区 → 风格默认）
 *   ③ 城墙城门：TerritorySystem 两张锚点表里的 path
 *   ④ 奇观：CityWonders 的 CITY_WONDER
 */
import fs from 'fs';
import { FACTION_CASTLE, REGION_CASTLE } from '../src/config/deCastleAssets';
import { REGION_TO_DE_STYLE } from '../src/systems/cityDeStyle';
import { CITY_WONDER, CITY_WONDER_EXTRA } from '../src/data/CityWonders';

const SRC = fs.readFileSync('src/systems/TerritorySystem.ts', 'utf-8');

/** 从源码里抠出一个字符串数组常量 */
function arrConst(name: string): string[] {
    const m = SRC.match(new RegExp(`const ${name}[^=]*=\\s*\\[([\\s\\S]*?)\\];`));
    if (!m) throw new Error('找不到 ' + name);
    return [...m[1].matchAll(/'([A-Z_0-9]+)'/g)].map((x) => x[1]);
}

/** DE_IMPERIAL_CITY_POOL 是 [建筑, 时代] 对 */
function pairConst(name: string): Array<[string, string]> {
    const m = SRC.match(new RegExp(`const ${name}[^=]*=\\s*\\[([\\s\\S]*?)\\n\\];`));
    if (!m) throw new Error('找不到 ' + name);
    return [...m[1].matchAll(/\['([A-Z_0-9]+)',\s*'([A-Z0-9]+)'\]/g)].map((x) => [x[1], x[2]] as [string, string]);
}

const REGION_TO_STYLE = [...new Set(Object.values(REGION_TO_DE_STYLE))];

const SMALL = arrConst('DE_SMALL_CITY_POOL');
const MEDIUM = arrConst('DE_MEDIUM_CITY_POOL');
const IMPERIAL = pairConst('DE_IMPERIAL_CITY_POOL');

/** 锚点表里所有 path 指向的目录 */
const anchorDirs = [...SRC.matchAll(/'\/SUCAI_BUILDING\/([A-Z_0-9]+)\/preview\.png'/g)].map((m) => m[1]);

const referenced = new Map<string, string[]>();   // 目录 → 引用来源
function ref(dir: string, why: string) {
    if (!referenced.has(dir)) referenced.set(dir, []);
    const list = referenced.get(dir)!;
    if (!list.includes(why)) list.push(why);
}

for (const style of REGION_TO_STYLE) {
    if (style === 'YURT') continue;   // 草原走独立的栅栏营地分支，不套建筑池
    for (const b of SMALL) ref(`${style}_${b}_AGE2`, '小城池');
    for (const b of MEDIUM) ref(`${style}_${b}_AGE3`, '中城池');
    for (const [b, age] of IMPERIAL) ref(`${style}_${b}_${age}`, '大城池');
    ref(`${style}_TOWER_AGE3`, '险要箭塔');
}
for (const d of anchorDirs) ref(d, '城墙城门');
for (const v of Object.values(FACTION_CASTLE)) ref(v, '城堡·势力专属');
for (const v of Object.values(REGION_CASTLE)) ref(v, '城堡·文化区');
// 第三层兜底：resolveCastleAsset 没命中前两层时回落 `${style}_CASTLE_AGE3`。
// YURT 在函数开头就走独立的栅栏营地分支、ANDE 有 DE_CASTLE_FALLBACK 换成城镇中心，
// 两者都到不了这里 —— 不排除的话会假报两条「素材不存在」。
const CASTLE_FALLBACK_STYLES = new Set(['YURT', 'ANDE']);
for (const style of REGION_TO_STYLE) {
    if (CASTLE_FALLBACK_STYLES.has(style)) continue;
    ref(`${style}_CASTLE_AGE3`, '城堡·风格默认');
}
for (const v of Object.values(CITY_WONDER)) ref(v, '奇观·主');
// 城内第二座起的奇观走 CITY_WONDER_EXTRA（带经纬度的独立奇观点），漏了它会把
// ASIA_WONDER_JURCHENS / WEST_WONDER_BRITONS 假报成「没用上」。
for (const list of Object.values(CITY_WONDER_EXTRA)) {
    for (const w of list) ref(w.asset, '奇观·附加');
}

const catalog = JSON.parse(fs.readFileSync('public/data/de_buildings_catalog.json', 'utf-8'));
const onDisk = new Set<string>(catalog.rows.map((r: any) => r.dir));
const byDir = new Map<string, any>(catalog.rows.map((r: any) => [r.dir, r]));

const missing = [...referenced.keys()].filter((d) => !onDisk.has(d));
/** 闲置只统计「完好」状态的正片，受损/摧毁/废墟本来就是备用变体，不算闲置 */
const normals = catalog.rows.filter((r: any) => r.state === 'NORMAL' && !r.dir.startsWith('_'));
const idle = normals.filter((r: any) => !referenced.has(r.dir));

console.log(`游戏引用的素材目录：${referenced.size} 个`);
console.log(`磁盘上的目录：${onDisk.size} 个（完好正片 ${normals.length} 个）\n`);

console.log(`① 引用了但素材不存在（会 404）：${missing.length} 个`);
for (const d of missing.slice(0, 20)) console.log(`   ✗ ${d}  ← ${referenced.get(d)!.join('/')}`);
if (missing.length > 20) console.log(`   …还有 ${missing.length - 20} 个`);

console.log(`\n② 完好正片里从没被引用（闲置）：${idle.length} / ${normals.length}` +
    `　　套用率 ${((1 - idle.length / normals.length) * 100).toFixed(1)}%`);
const idleByUsage: Record<string, number> = {};
for (const r of idle) idleByUsage[r.usageLabel] = (idleByUsage[r.usageLabel] || 0) + 1;
console.log('   闲置构成:', idleByUsage);

const idleByType: Record<string, number> = {};
for (const r of idle) {
    const k = /^WONDER_/.test(r.building) ? 'WONDER_*(奇观)' : /^CASTLE/.test(r.building) ? 'CASTLE*(城堡)' : r.building;
    idleByType[k] = (idleByType[k] || 0) + 1;
}
console.log('\n   闲置类型 Top15:');
for (const [k, v] of Object.entries(idleByType).sort((a, b) => b[1] - a[1]).slice(0, 15)) {
    console.log(`     ${String(v).padStart(4)}  ${k}`);
}

console.log('\n③ 各风格套用情况（完好正片）:');
const styleStat: Record<string, { used: number; idle: number }> = {};
for (const r of normals) {
    const k = r.groupLabel;
    if (!styleStat[k]) styleStat[k] = { used: 0, idle: 0 };
    if (referenced.has(r.dir)) styleStat[k].used++; else styleStat[k].idle++;
}
for (const [k, v] of Object.entries(styleStat).sort((a, b) => b[1].idle - a[1].idle)) {
    const total = v.used + v.idle;
    console.log(`   ${k.padEnd(16)} 用 ${String(v.used).padStart(3)} / 共 ${String(total).padStart(3)}` +
        `　闲置 ${String(v.idle).padStart(3)}　套用率 ${(v.used / total * 100).toFixed(0)}%`);
}


console.log('\n④ 闲置里的「常规建筑」与「特殊建筑」明细（城防的破损档/侧向变体不列，属合理闲置）:');
for (const u of ['常规建筑', '特殊建筑']) {
    const list = idle.filter((r: any) => r.usageLabel === u);
    console.log(`\n   【${u}】${list.length} 个`);
    const byType: Record<string, string[]> = {};
    for (const r of list) {
        const k = /^WONDER_/.test(r.building) ? 'WONDER_*(奇观)' : r.building;
        (byType[k] = byType[k] || []).push(r.prefix);
    }
    for (const [k, v] of Object.entries(byType).sort((a, b) => b[1].length - a[1].length)) {
        console.log(`     ${String(v.length).padStart(3)}  ${k.padEnd(24)} ${v.slice(0, 12).join(' ')}${v.length > 12 ? ' …' : ''}`);
    }
}

console.log('\n⑤ DE 完整建筑风格集的套用情况:');
/* 判据：拥有 10 项核心常规建筑（城镇中心/民居/市场/磨坊/兵营/靶场/马厩/铁匠铺/大学/箭塔）
 * 的前缀才算「完整建筑风格集」。只有城堡或奇观的前缀是文明专属零件，不算一套风格。 */
const CORE_TYPES = ['TOWN_CENTER', 'HOUSE', 'MARKET', 'MILL', 'BARRACKS',
    'ARCHERY_RANGE', 'STABLE', 'BLACKSMITH', 'UNIVERSITY', 'TOWER'];
const ownedByPrefix = new Map<string, Set<string>>();
for (const r of catalog.rows) {
    if (r.state !== 'NORMAL') continue;
    if (!ownedByPrefix.has(r.prefix)) ownedByPrefix.set(r.prefix, new Set());
    ownedByPrefix.get(r.prefix)!.add(r.building);
}
const fullSets = [...ownedByPrefix.entries()]
    .filter(([, set]) => CORE_TYPES.every((c) => set.has(c)))
    .map(([p]) => p).sort();
const usedStyles = new Set(REGION_TO_STYLE);
const unusedSets = fullSets.filter((f) => !usedStyles.has(f));

console.log(`   素材里的完整风格集：${fullSets.length} 套　${fullSets.join(' ')}`);
console.log(`   REGION_TO_DE_STYLE 用到：${usedStyles.size} 个值　${[...usedStyles].sort().join(' ')}`);
console.log(`   ${unusedSets.length === 0
    ? '✅ 完整风格集全部套用，一套没漏'
    : '❌ 未套用的完整风格集：' + unusedSets.join(' ')}`);
const extra = [...usedStyles].filter((u) => !fullSets.includes(u));
if (extra.length) console.log(`   （用到但非完整风格集：${extra.join(' ')} —— 走独立渲染分支）`);
if (unusedSets.length) process.exitCode = 1;

process.exit(missing.length > 0 ? 1 : 0);
