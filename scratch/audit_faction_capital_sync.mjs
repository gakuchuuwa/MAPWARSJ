/**
 * 五文件一致性审计：首都映射 ↔ cities_v2.factionId ↔ factions.ts ↔ 旗号
 *
 * 🔴 [2026-10-24 主人令]「首都城原主 ≠ 势力」从**硬伤降为情报**，跟「势力名＝据点名」一个道理：
 *   `STARTING_CAPITALS` 只是旧「一势力一据点」时期的**登记表**（编辑器提示/参考用），
 *   不作开局依据——乱斗开局分城走 `src/events/meleeRandomOwners.ts`（每城从「原主＋挂在这座城的
 *   武将政权」随机，且保证每家至少一座）；剧本走 `HISTORICAL_EVENT_SCRIPT`。
 *   同一座城做过多个朝代都城是史实（金陵=东晋/南梁/南齐/南唐，长安=后秦/唐，开封=后周/宋，
 *   成都=前蜀/蜀，熊本=龙造寺/南朝，安阳=袁绍/商），一张表只能登记一个原主，必然对不上。
 *   只有「首都指向不存在的城」才算硬伤。
 *
 * 用法: npm run faction:sync-audit
 */
import { writeFileSync } from 'node:fs';
import { CITIES_V2 } from '../src/data/cities_v2.ts';
import { STARTING_CAPITALS } from '../src/data/StartingCapitals.ts';
import { FACTIONS } from '../src/data/factions.ts';
import { SANDBOX_DISPLAY_NAMES } from '../src/data/SandboxDisplayNames.ts';
import { HISTORICAL_EVENT_SCRIPT } from '../src/data/HistoricalEventScript.ts';

// 🔴 [2026-09-25 主人定「现在写剧本，就不能一个势力一位武将一个据点了」]
//    「1 势力 = 1 据点」只管乱斗开局数据；只在剧本里出场的势力（剧本事件的攻/守方、史实归属表）
//    可以没有乱斗首都，不算硬伤，只列作信息。
const scriptFactionIds = new Set();
for (const ev of HISTORICAL_EVENT_SCRIPT) {
  const d = ev.fieldBattleData ?? ev.siegeData;
  for (const f of [d?.attackerFactionId, d?.defenderFactionId, ...(ev.cityUpdates ?? []).map((u) => u.factionId)]) if (f) scriptFactionIds.add(f);
}

const factionIds = new Set(FACTIONS.map((f) => f.id));
const factionNames = new Map(FACTIONS.map((f) => [f.id, f.name]));
const cityById = new Map(CITIES_V2.map((c) => [c.id, c]));

const issues = {
  missingCapitalCity: [],
  cityNotCapital: [],
  noCapitalEntry: [],
  orphanCapitalFaction: [],
  factionWithoutCapital: [],
  scriptOnlyFaction: [],
  multiCityFaction: [],
  flagOrphan: [],
  factionWithoutFlag: [],
};
// 情报（不算硬伤）：首都城原主 ≠ 势力。同城多朝是史实，一张登记表只能有一个原主。
const info = { capitalFactionMismatch: [] };

for (const [fid, cid] of Object.entries(STARTING_CAPITALS)) {
  const city = cityById.get(cid);
  if (!city) {
    issues.missingCapitalCity.push({ factionId: fid, cityId: cid });
    continue;
  }
  if (city.factionId !== fid) {
    info.capitalFactionMismatch.push({
      factionId: fid,
      factionName: factionNames.get(fid) ?? '?',
      cityId: cid,
      cityName: city.name,
      cityFactionId: city.factionId,
      cityFactionName: factionNames.get(city.factionId) ?? '?',
      flagOnCity: SANDBOX_DISPLAY_NAMES[city.factionId] ?? '(无)',
      flagOnCapital: SANDBOX_DISPLAY_NAMES[fid] ?? '(无)',
    });
  }
  if (!factionIds.has(fid)) {
    issues.orphanCapitalFaction.push({ factionId: fid, cityId: cid, cityName: city.name });
  }
}

for (const c of CITIES_V2) {
  if (c.factionId === 'panjun') continue;
  const cap = STARTING_CAPITALS[c.factionId];
  if (!cap) {
    issues.noCapitalEntry.push({
      factionId: c.factionId,
      cityId: c.id,
      cityName: c.name,
    });
  } else if (cap !== c.id) {
    const capCity = cityById.get(cap);
    issues.cityNotCapital.push({
      factionId: c.factionId,
      cityId: c.id,
      cityName: c.name,
      capitalCityId: cap,
      capitalCityName: capCity?.name ?? '?',
    });
  }
}

for (const f of FACTIONS) {
  if (f.id === 'panjun') continue;
  if (!STARTING_CAPITALS[f.id]) {
    if (scriptFactionIds.has(f.id)) issues.scriptOnlyFaction.push({ factionId: f.id, name: f.name });
    else issues.factionWithoutCapital.push({ factionId: f.id, name: f.name });
  }
  if (!SANDBOX_DISPLAY_NAMES[f.id]) {
    issues.factionWithoutFlag.push({ factionId: f.id, name: f.name });
  }
}

const byFaction = new Map();
for (const c of CITIES_V2) {
  if (c.factionId === 'panjun') continue;
  // 🔴 [2026-09-12 主人定] 这里原有一条「战场据点不算势力占地」的豁免 —— 已删。
  //    战场已独立出据点体系（`src/data/Battlefields.ts` 的 `bf_*`），不再有 `factionId`，
  //    也不再出现在 `CITIES_V2` 里，天然不会造成「1 势力多城」。
  if (!byFaction.has(c.factionId)) byFaction.set(c.factionId, []);
  byFaction.get(c.factionId).push(c);
}
// 🔴 [2026-10-22 主人新口径] 一个势力可以拥有多个据点 —— 多据点不再算硬伤（旧「1 势力 = 1 据点」作废），
//    这里只作信息统计，不再 push 进硬伤列表。
for (const [fid, cities] of byFaction) {
  if (cities.length > 1) {
    issues.multiCityFaction.push({
      factionId: fid,
      name: factionNames.get(fid) ?? '?',
      cities: cities.map((c) => `${c.name}(${c.id})`),
      info: true,
    });
  }
}

for (const id of Object.keys(SANDBOX_DISPLAY_NAMES)) {
  if (id !== 'panjun' && !factionIds.has(id)) {
    issues.flagOrphan.push({ factionId: id, flag: SANDBOX_DISPLAY_NAMES[id] });
  }
}

// STARTING_CAPITALS 只是登记表：没登记（C、E）只列出来，登记错了（B、D）才算硬伤
const total = issues.missingCapitalCity.length + issues.orphanCapitalFaction.length;

console.log('=== 五文件 / 首都 / 旗号 一致性审计 ===');
console.log(`cities_v2: ${CITIES_V2.length} 城 | factions: ${FACTIONS.length} | 首都映射: ${Object.keys(STARTING_CAPITALS).length}\n`);

function section(title, arr, limit = 40) {
  console.log(`\n── ${title} [${arr.length}] ──`);
  if (!arr.length) {
    console.log('  (无)');
    return;
  }
  arr.slice(0, limit).forEach((row) => console.log(' ', JSON.stringify(row)));
  if (arr.length > limit) console.log(`  … 另有 ${arr.length - limit} 条，见完整输出`);
}

section('ⓘ A 首都城原主≠势力（情报：同城多朝史实，不算错；开局首府不用这张表）', info.capitalFactionMismatch);
section('B 首都指向不存在的城', issues.missingCapitalCity);
section('ⓘ C 有城没登记首都（不算错）', issues.noCapitalEntry);
section('D 首都势力不在 factions.ts', issues.orphanCapitalFaction);
section('ⓘ E 势力没登记首都（不算错）', issues.factionWithoutCapital);
section('F 多据点势力（信息；2026-10-22 起允许，旧「1 势力 = 1 据点」作废）', issues.multiCityFaction);
section('信息·剧本期势力（无乱斗首都，允许）', issues.scriptOnlyFaction);
section('G 旗号孤儿（无势力定义）', issues.flagOrphan);
section('H 势力无旗号', issues.factionWithoutFlag);

console.log(`\n=== 合计硬伤 ${total} 项（不含「首都原主≠势力」情报/旗号孤儿/无旗号提示）===`);
console.log('说明：A 项是史实（金陵=东晋/南梁/南齐/南唐、长安=后秦/唐、开封=后周/宋、成都=前蜀/蜀、熊本=龙造寺/南朝、安阳=袁绍/商）。');
console.log('      开局分城用乱斗候选（meleeRandomOwners：原主+挂将政权随机，保底每家一城）或剧本归属，不读 STARTING_CAPITALS。');

writeFileSync(
  'scratch/faction_capital_sync_report.json',
  JSON.stringify({ generatedAt: new Date().toISOString(), issues, info }, null, 2),
);
console.log('完整 JSON → scratch/faction_capital_sync_report.json');

if (total) {
  process.exit(1);
}
