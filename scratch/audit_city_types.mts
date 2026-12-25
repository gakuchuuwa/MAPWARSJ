// @ts-nocheck
/**
 * 据点类型完整性验收（2026-09-03 加城寨时建立）。
 *
 * 加一个城型要动十几处分支，漏一处就是「新城型静默退化成小城/不出兵/图 404」。
 * 这个脚本把**每个 CityType 都必须被显式处理**的地方逐条查一遍：
 *
 *   ① CITY_CONFIG 每个类型都有数值（tsc 已强制，这里再报一遍数值表便于核对）；
 *   ② 可出兵类型必须有出兵阈值，且「上限 × 0.9 ≥ 阈值」—— 否则永远出不了兵；
 *   ③ 图标基准宽 / 尺寸 class 都有条目；
 *   ④ 战损恢复表有条目；
 *   ⑤ cities_v2 里没有 CityType 之外的野类型。
 *
 * 跑法：npm run city:type-audit
 */
import { readFileSync } from 'node:fs';
import { CITY_CONFIG } from '../src/config/CityConfig';
import { GameConfig } from '../src/config/GameConfig';
import { CITY_MARKER_BASE_WIDTH_BY_TYPE, getCityMarkerSizeClass } from '../src/config/city-marker-tokens';

let fail = 0;
const bad = (m: string) => { console.log(`  🔴 ${m}`); fail++; };
const ok = (m: string) => console.log(`  ✅ ${m}`);

const types = Object.keys(CITY_CONFIG);
// 出兵规则在 GameConfig.LEGION，战损恢复在 GameConfig.COMBAT
const spawnTypes: string[] = [...GameConfig.LEGION.SPAWN_CITY_TYPES];
const minSpawn: Record<string, number> = GameConfig.LEGION.CITY_MIN_SPAWN_TROOPS as any;
const recovery: Record<string, number> = GameConfig.COMBAT.POST_BATTLE_RECOVERY as any;

// ── ① 数值表 ──────────────────────────────────────────────
console.log(`据点类型 ${types.length} 种\n`);
console.log('  类型            名称    驻军上限   开局   可出兵  出兵阈值  满员可出兵');
for (const t of types) {
    const c = CITY_CONFIG[t];
    const canSpawn = spawnTypes.includes(t);
    const thr = minSpawn[t];
    const armyAtFull = c.maxTroops * 0.9;
    const reachable = !canSpawn ? '—' : (thr != null && armyAtFull >= thr ? '是' : '🔴 否');
    console.log(
        `  ${t.padEnd(14)} ${c.name.padEnd(5)} ${String(c.maxTroops).padStart(8)} ${String(c.initialTroops).padStart(7)}`
        + `   ${canSpawn ? '是' : '否'}    ${String(thr ?? '缺').padStart(7)}   ${reachable}`,
    );
}
console.log('');

// ── ② 出兵可达性 ──────────────────────────────────────────
for (const t of spawnTypes) {
    if (!types.includes(t)) { bad(`SPAWN_CITY_TYPES 里的 "${t}" 不是合法 CityType`); continue; }
    const thr = minSpawn[t];
    if (thr == null) { bad(`${t} 可出兵但 CITY_MIN_SPAWN_TROOPS 没有阈值`); continue; }
    const armyAtFull = CITY_CONFIG[t].maxTroops * 0.9;
    if (armyAtFull < thr) {
        bad(`${t} 满员也出不了兵：上限 ${CITY_CONFIG[t].maxTroops} × 0.9 = ${armyAtFull} < 阈值 ${thr}`);
    }
}
if (fail === 0) ok('每个可出兵类型满员时都真的能出兵');

// ── ③ 图标 ────────────────────────────────────────────────
const missWidth = types.filter((t) => CITY_MARKER_BASE_WIDTH_BY_TYPE[t] == null);
if (missWidth.length) bad(`图标基准宽缺条目：${missWidth.join(' ')}`);
else ok('每个类型都有图标基准宽');

const missClass = types.filter((t) => !getCityMarkerSizeClass(t));
if (missClass.length) bad(`图标尺寸 class 缺条目：${missClass.join(' ')}`);
else ok('每个类型都有图标尺寸 class');

// ── ④ 战损恢复 ────────────────────────────────────────────
const missRec = types.filter((t) => recovery[t] == null);
if (missRec.length) console.log(`  ℹ️ 战损恢复表未列出（走 POST_BATTLE_RECOVERY_RATE 兜底）：${missRec.join(' ')}`);
else ok('每个类型都有战损恢复条目');

// ── ⑤ 数据里没有野类型 ────────────────────────────────────
const src = readFileSync('src/data/cities_v2.ts', 'utf8');
const used = new Set<string>();
for (const m of src.matchAll(/type:\s*'([a-z_]+)'/g)) used.add(m[1]);
const wild = [...used].filter((t) => !types.includes(t));
if (wild.length) bad(`cities_v2 出现未定义的据点类型：${wild.join(' ')}`);
else ok(`cities_v2 用到的类型都合法（${[...used].sort().join(' ')}）`);

console.log(fail === 0 ? '\n通过' : `\n${fail} 项不通过`);
process.exit(fail === 0 ? 0 : 1);
