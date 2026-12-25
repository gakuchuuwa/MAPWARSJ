/**
 * 录入后完整性验收 — 据点 / 势力 / 旗号 / 首都 / 武将 / 武将技 / 精锐 / 文化区
 *
 * 用法:
 *   npm run add:check                    → 全图缺口汇总
 *   npm run add:check -- 龙门             → 单点验收（据点名 / 势力名 / 旗号）
 *   npm run add:check -- --faction xiayang_d
 *
 * 录入铁律:
 *   · 势力五文件 → FactionEditor /api/batch-import（勿手改分散）
 *   · EventParser、武将、武将技、精锐 → 批量接口不覆盖，须另补
 *   · 改完必跑本脚本 + npm run faction:sync-audit
 *     （🔴 [2026-11-07 主人令] 远征番号系统已删，原 expedition:triple-check 已不存在）
 */
import { readFileSync } from 'node:fs';
import { CITY_FOUNDED_YEAR as foundedYears } from '../src/data/cityFoundedYears.ts';
import { CITIES_V2 } from '../src/data/cities_v2.ts';
import { FACTIONS } from '../src/data/factions.ts';
import { STARTING_CAPITALS } from '../src/data/StartingCapitals.ts';
import { SANDBOX_DISPLAY_NAMES } from '../src/data/SandboxDisplayNames.ts';
import { CITY_ELITE_LEGIONS } from '../src/data/ExpeditionLegions.ts';
import { wantsCultureSymbol } from '../src/data/FlagOneChar.ts';
import { getFactionCultureAt } from '../src/data/FactionCulture.ts';
// 🔴 [2026-11-07 主人令] 远征番号系统已删，此处同步移除（原 getExpeditionEliteLegionName 势力远征表）
import { getCityRegion, REGION_LABELS } from '../src/systems/RegionSystem.ts';

function loadGenerals() {
  const src = readFileSync(new URL('../src/data/FactionGenerals.ts', import.meta.url), 'utf8');
  const byFaction = {};
  const add = (fid, general) => {
    const cur = byFaction[fid];
    if (!cur) byFaction[fid] = general;
    else if (Array.isArray(cur)) cur.push(general);
    else byFaction[fid] = [cur, general];
  };
  // 🔴 2026-10-22 起一个势力可多武将：同时支持单对象与数组两种写法
  let current = null;
  for (const line of src.split('\n')) {
    const head = line.match(/^\s+([a-z0-9_]+):\s*(\[|\{)/);
    if (head) current = head[1];
    if (!current) continue;
    const gid = line.match(/generalId:\s*'([^']+)'/);
    const gname = line.match(/generalName:\s*'([^']+)'/);
    if (gid && gname) add(current, { generalId: gid[1], generalName: gname[1] });
    if (/^\s*\],?\s*$/.test(line)) current = null;
  }
  return byFaction;
}

function loadGeneralProfiles() {
  const src = readFileSync(new URL('../src/data/general-skills/profiles.ts', import.meta.url), 'utf8'); // [2026-07-13 拆分] 档案已移至 profiles.ts
  const ids = new Set();
  const re = /^\s+([a-z0-9_]+):\s*\{\s*generalId:\s*'([^']+)'/gm;
  let m;
  while ((m = re.exec(src))) {
    ids.add(m[2]);
  }
  return ids;
}

function loadEventParserCities() {
  // 2026-08-05：EventParser.ts 已重构删除——文件缺失时返回 null，跳过该项检查
  let epText;
  try {
    epText = readFileSync('src/events/EventParser.ts', 'utf8');
  } catch {
    return null;
  }
  const map = new Map();
  const blockRe =
    /\{\s*id:\s*'(city_[^']+)'[^}]*?name:\s*'([^']*)'[^}]*?factionId:\s*'([^']+)'[^}]*?lat:\s*([\d.]+),\s*lng:\s*([\d.]+)/gs;
  let m;
  while ((m = blockRe.exec(epText)) !== null) {
    map.set(m[1], {
      name: m[2],
      factionId: m[3],
      lat: +m[4],
      lng: +m[5],
    });
  }
  return map;
}

function loadCamFlags() {
  const text = readFileSync('src/assets/CityAssetManager.ts', 'utf8');
  const declIdx = text.indexOf('factionFlagMap');
  const eqBraceIdx = text.indexOf('= {', declIdx);
  const openBrace = eqBraceIdx + 2;
  let depth = 0;
  let end = -1;
  for (let i = openBrace; i < text.length; i++) {
    if (text[i] === '{') depth++;
    if (text[i] === '}') {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  const block = text.slice(openBrace, end);
  const keys = new Set();
  const re = /['"]([a-z0-9_]+)['"]\s*:\s*['"][^'"]+['"]/g;
  let m;
  while ((m = re.exec(block))) keys.add(m[1]);
  return keys;
}

const factionNameById = new Map(FACTIONS.map((f) => [f.id, f.name]));
const cityById = new Map(CITIES_V2.map((c) => [c.id, c]));
const factionGenerals = loadGenerals();
const generalProfiles = loadGeneralProfiles();
const epCities = loadEventParserCities();
const camFlags = loadCamFlags();

/** A=大城/区中心 B=中城 C=其他 */
function tierOfCity(city) {
  if (city.type === 'big_city') return 'A';
  if (city.type === 'medium_city') return 'B';
  return 'C';
}

function buildFactionRecord(fid, cityIdOverride) {
  const cityId = cityIdOverride ?? STARTING_CAPITALS[fid];
  const city = cityId ? cityById.get(cityId) : null;
  const flag = SANDBOX_DISPLAY_NAMES[fid] ?? null;
  const generalRaw = factionGenerals[fid] ?? null;
  const generalList = generalRaw ? (Array.isArray(generalRaw) ? generalRaw : [generalRaw]) : [];
  const elite = cityId ? CITY_ELITE_LEGIONS[cityId] : null;
  const regionCode = city
    ? getCityRegion({ latitude: city.lat, longitude: city.lng, region: city.region })
    : null;
  const ep = cityId && epCities ? epCities.get(cityId) : null;

  const hard = [];
  const warn = [];
  const todo = [];

  // STARTING_CAPITALS 只是登记表（开局、归属都不读它），缺登记、与原主不同都只算提示
  if (!cityId) todo.push('无 STARTING_CAPITALS 登记（开局不读，可不补）');
  if (cityId && !city) hard.push(`首都 cityId 不存在: ${cityId}`);
  if (city && city.factionId !== fid) {
    todo.push(`登记的首都现归 ${city.factionId}（同城多朝，不算错）`);
  }
  // 非汉字区一律图案旗（12-24），不必登记旗号字
  const factionName = factionNameById.get(fid) ?? fid;
  if (!flag && !wantsCultureSymbol(fid, factionName, [...factionName].slice(0, 2).join(''), getFactionCultureAt(fid, undefined))) {
    hard.push('SandboxDisplayNames 缺旗号');
  }
  // factionFlagMap 只决定哪些旗开局先烘好，没登记的到用时再烘
  if (flag && !camFlags.has(fid)) todo.push('CityAssetManager.factionFlagMap 未登记（旗到用时才烘）');
  if (epCities && cityId && !ep) hard.push('EventParser 缺该城条目（军情/事件解析会漂移）');
  if (cityId && ep && city) {
    if (ep.name !== city.name) hard.push(`EventParser 据点名不一致: ${ep.name} ≠ ${city.name}`);
    if (ep.factionId !== city.factionId) {
      hard.push(`EventParser factionId 不一致`);
    }
    if (Math.abs(ep.lat - city.lat) > 0.0001 || Math.abs(ep.lng - city.lng) > 0.0001) {
      hard.push('EventParser 坐标与 cities_v2 不一致');
    }
  }
  for (const g of generalList) {
    if (!generalProfiles.has(g.generalId)) {
      hard.push(`有武将「${g.generalName}」但 general-skills/profiles.ts 无 ${g.generalId} 档案（技能不触发）`);
    }
  }

  const t = city ? tierOfCity(city) : 'C';
  if ((t === 'A' || t === 'B') && !generalList.length) warn.push(`${t}级据点建议配武将（FactionGenerals.ts）`);
  if ((t === 'A' || t === 'B') && !elite) warn.push(`${t}级据点建议配精锐（*ExpeditionLegions.ts）`);
  if (city && !city.region) todo.push('cities_v2 未写 region 字段（靠坐标推断，建议显式标注）');
  if (city && !city.note) todo.push('cities_v2 无 note 史地备注（建议补）');
  if (generalList.length && !elite && t === 'C') todo.push('C 级可无精锐；若已录武将，按需补番号');

  return {
    factionId: fid,
    factionName: factionNameById.get(fid) ?? fid,
    flag,
    cityId,
    cityName: city?.name ?? null,
    cityType: city?.type ?? null,
    tier: t,
    cultureRegion: regionCode ? REGION_LABELS[regionCode] : null,
    generalName: generalList.map((g) => g.generalName).join('、') || null,
    eliteName: elite?.name ?? null,
    eliteTier: elite?.tier ?? null,
    hard,
    warn,
    todo,
  };
}

// 🔴 2026-10-22 起一个势力可多据点：每个据点单独出一条验收记录
const allRecords = FACTIONS.filter((f) => f.id !== 'panjun').flatMap((f) => {
  const cities = CITIES_V2.filter((c) => c.factionId === f.id);
  return cities.length ? cities.map((c) => buildFactionRecord(f.id, c.id)) : [buildFactionRecord(f.id)];
});

function printChecklist(r) {
  console.log(`\n╔══ ${r.cityName ?? '—'} · ${r.factionName}（旗号 ${r.flag ?? '—'}）══`);
  console.log(`║ 文化区：${r.cultureRegion ?? '—'}　类型：${r.cityType ?? '—'}　级别：${r.tier}`);
  console.log(`║ 武将：${r.generalName ?? '—'}　精锐：${r.eliteName ? `${r.eliteName}(T${r.eliteTier})` : '—'}`);
  const items = [
    ['五文件 batch-import', r.hard.some((x) => x.includes('cityId') || x.includes('旗号')) ? '❌' : '✅'],
    ['EventParser 同步', r.hard.some((x) => x.includes('EventParser')) ? '❌' : '✅'],
    ['FactionGenerals', r.generalName ? '✅' : r.tier === 'C' ? '—' : '⚠️'],
    ['general-skills/profiles 档案', r.generalName && r.hard.some((x) => x.includes('general-skills/profiles')) ? '❌' : r.generalName ? '✅' : '—'],
    ['ExpeditionLegions 精锐', r.eliteName ? '✅' : r.tier === 'C' ? '—' : '⚠️'],
    ['region / note', r.todo.length ? '⚠️' : '✅'],
  ];
  for (const [label, st] of items) console.log(`║ ${st} ${label}`);
  if (r.hard.length) {
    console.log('║ 【必修复】');
    for (const x of r.hard) console.log(`║   · ${x}`);
  }
  if (r.warn.length) {
    console.log('║ 【建议】');
    for (const x of r.warn) console.log(`║   · ${x}`);
  }
  if (r.todo.length) {
    console.log('║ 【可选】');
    for (const x of r.todo) console.log(`║   · ${x}`);
  }
  console.log('╚══');
}

// ── 单点查询 ──
const rawArgs = process.argv.slice(2).filter((a) => a !== '--');
// --city <id> 归「四关检查」（本文件末尾），别被下面的单点查询吃掉
const cityArgIdx = rawArgs.indexOf('--city');
const args = cityArgIdx >= 0 ? rawArgs.filter((_, i) => i !== cityArgIdx && i !== cityArgIdx + 1) : rawArgs;
// ══════════════════════════════════════════════════════════════════
// 新建据点四关检查（2026-09-25 主人令「修吧」；提亚纳那次栽在第二关）
//   ① 建立年代 → 剧本期年代闸门（不填/晚于当前年份 = 开局不上图）
//   ② 首都锚定（城 → 势力：STARTING_CAPITALS 里有没有哪个势力的首都是它）
//   ③ 势力武将登记（FactionGenerals）
//   ④ 精锐番号登记（CITY_ELITE_LEGIONS）
// 用法：node scratch/audit_add_completeness.mjs --city <cityId>
// ══════════════════════════════════════════════════════════════════
const gateArgIdx = process.argv.indexOf('--city');
if (gateArgIdx >= 0 && process.argv[gateArgIdx + 1]) {
  const cid = process.argv[gateArgIdx + 1];
  const c = CITIES_V2.find((x) => x.id === cid || x.name === cid);
  if (!c) { console.log('找不到据点：' + cid); process.exit(1); }
  const anchorFactions = Object.keys(STARTING_CAPITALS).filter((f) => STARTING_CAPITALS[f] === c.id);
  const y = (foundedYears && foundedYears[c.id]) || null;
  const hasGeneral = anchorFactions.some((f) => factionGenerals && factionGenerals[f]);
  const hasElite = !!(CITY_ELITE_LEGIONS && (CITY_ELITE_LEGIONS[c.id] || anchorFactions.some((f) => CITY_ELITE_LEGIONS[f])));
  const rows = [
    ['① 建立年代', y ? String(y) + ' → 开局可上图' : '❌ 没填（开局不上图）', !!y],
    ['② 首都锚定', anchorFactions.length ? anchorFactions.join('、') : '❌ 没有任何势力把它当首都（会回落叛军空壳）', anchorFactions.length > 0],
    ['③ 势力武将', hasGeneral ? '已登记' : '❌ 未登记', hasGeneral],
    ['④ 精锐番号', hasElite ? '已登记' : '❌ 未登记', hasElite],
  ];
  console.log('\n=== 新建据点四关检查：' + c.name + '（' + c.id + '）===');
  for (const [name, val, ok] of rows) console.log('  ' + (ok ? '✅' : '❌') + ' ' + name + '：' + val);
  const bad = rows.filter((r) => !r[2]).length;
  console.log(bad ? '\n❌ 还有 ' + bad + ' 关没过，先补齐再部署' : '\n✅ 四关全过');
  process.exit(bad ? 1 : 0);
}

if (args.length) {
  let hits = [];
  if (args[0] === '--faction') {
    const q = args[1];
    hits = allRecords.filter((r) => r.factionId === q || r.factionName.includes(q));
  } else {
    const q = args.join('');
    // 2026-10-22：一个势力可多据点 —— 先按「据点名/城 id」精确命中该城那条记录；
    // 找不到再按势力名/旗号/势力 id 兜底（多据点势力会列出它名下所有据点）。
    const hitCity = CITIES_V2.find((c) => c.name === q || c.id === q);
    hits = hitCity
      ? allRecords.filter((r) => r.cityId === hitCity.id)
      : allRecords.filter(
          (r) =>
            r.cityName?.includes(q) ||
            r.factionName.includes(q) ||
            r.flag === q ||
            r.factionId.includes(q),
        );
  }
  if (!hits.length) {
    console.log(`未找到势力/据点：${args.join(' ')}`);
    process.exit(1);
  }
  console.log('=== 单点录入验收 ===');
  for (const r of hits) printChecklist(r);
  const anyHard = hits.some((r) => r.hard.length);
  console.log(anyHard ? '\n❌ 存在硬缺口，请补全后再部署' : '\n✅ 硬缺口已清零（建议项可酌情处理）');
  process.exit(anyHard ? 1 : 0);
}

// ── 全图汇总 ──
const hardAll = [];
const warnAll = [];
const epMissing = epCities ? CITIES_V2.filter((c) => !epCities.has(c.id)).map((c) => c.name) : [];

for (const r of allRecords) {
  for (const h of r.hard) {
    hardAll.push({ where: `${r.cityName}/${r.factionName}`, issue: h });
  }
  for (const w of r.warn) {
    warnAll.push({ where: `${r.cityName}/${r.factionName}`, issue: w });
  }
}

// panjun 城 EventParser 缺失也计硬缺口
for (const c of CITIES_V2) {
  if (epCities && !epCities.has(c.id)) {
    hardAll.push({ where: c.name, issue: 'EventParser 缺城条目' });
  }
}

console.log('=== 录入完整性验收（全图） ===\n');
console.log(`势力 ${FACTIONS.length} · 据点 ${CITIES_V2.length} · 有武将 ${Object.keys(factionGenerals).length} · 有精锐 ${Object.keys(CITY_ELITE_LEGIONS).length}\n`);

console.log('── 【必修复】硬缺口 ──');
if (!hardAll.length) console.log('  (无)');
else {
  const grouped = {};
  for (const h of hardAll) {
    const k = h.issue.split('（')[0].split(':')[0];
    grouped[k] = (grouped[k] ?? 0) + 1;
  }
  for (const [k, n] of Object.entries(grouped).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${n} × ${k}`);
  }
  console.log(`  合计 ${hardAll.length} 条 → npm run add:check -- <据点名> 看明细`);
}

console.log('\n── 【建议】A/B 级缺将/缺精锐 ──');
const abWarn = warnAll.filter((w) => w.issue.includes('建议'));
console.log(abWarn.length ? `  ${abWarn.length} 条（C 级可无）` : '  (无)');

console.log('\n── 录入后必跑命令 ──');
console.log('  1. npm run add:check -- <据点名>     # 单点验收');
console.log('  2. npm run faction:sync-audit       # 五文件/首都');
console.log('     （🔴 [2026-11-07 主人令] 远征番号系统已删，原 expedition:triple-check 旗号/据点/番号防重已不存在）');
console.log('  3. npm run city:spacing             # 新坐标间距');
console.log('  4. npm run city:dossier             # 刷新 city_dossier.json');

console.log('\n── 新增势力标准清单（batch-import 不自动写）──');
console.log('  ✅ FactionEditor → 五文件（factions/cities/首都/旗号×2）');
console.log('  ☐ EventParser.ts 同步同 id 城块');
console.log('  ☐ FactionGenerals.ts（若要武将）');
console.log('  ☐ general-skills/profiles.ts GENERAL_PROFILES（否则技能不触发）');
console.log('  ☐ *ExpeditionLegions.ts 对应文化区（若要精锐）');
console.log('  ☐ cities_v2 region + note');
console.log('  ☐ 道路：主人 VectorRoadEditor 手画（AI 禁止代画）');

process.exit(hardAll.length ? 1 : 0);
