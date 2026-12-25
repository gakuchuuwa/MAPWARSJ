/**
 * 据点全档导出 / 单点查询（AI 与维护者用）
 *
 * 一行看清：文化区 · 据点名 · 录入势力 · 旗号 · 武将 · 精锐(T级)
 * 区分「录入锚定」（将/精随城）与「地图占城」（旗号，开局态 city.factionId）
 *
 * 用法:
 *   npm run city:dossier              → 写出 scratch/city_dossier.json
 *   npm run city:lookup -- 龙门       → 按据点名（可部分匹配）
 *   npm run city:lookup -- --id city_xiayangdu
 *   npm run city:lookup -- --region 中原
 *   npm run city:lookup -- --anchor 上党   → 按录入锚定势力查
 *   npm run city:lookup -- --one 长子      → 仅输出一行摘要（适合 AI 粘贴）
 */
import { writeFileSync, readFileSync } from 'node:fs';
import { CITIES_V2 } from '../src/data/cities_v2.ts';
import { FACTIONS } from '../src/data/factions.ts';
import { STARTING_CAPITALS } from '../src/data/StartingCapitals.ts';
import { SANDBOX_DISPLAY_NAMES } from '../src/data/SandboxDisplayNames.ts';
import { getCityRegion, REGION_LABELS } from '../src/systems/RegionSystem.ts';
// 🔴 [2026-11-07 主人令] 远征番号系统已删，此处同步移除
//   原「33 个区域 ExpeditionLegions 表 + ALL_FACTION_ELITE 合并」整段删除；
//   精锐番号改从 FactionGenerals 各武将条目的 eliteName/eliteTier 取（按名单块键＝势力 id 收一条）。
const ALL_FACTION_ELITE = (() => {
  const src = readFileSync(new URL('../src/data/FactionGenerals.ts', import.meta.url), 'utf8');
  const out = {};
  let blockKey = null;
  for (const line of src.split('\n')) {
    const head = line.match(/^ {4}([a-z0-9_]+):/);
    if (head) blockKey = head[1];
    const mName = line.match(/eliteName:\s*'([^']+)'/);
    if (!mName) continue;
    const fid = line.match(/factionId:\s*'([^']+)'/)?.[1] ?? blockKey;
    if (!fid || out[fid]) continue;
    const mTier = line.match(/eliteTier:\s*(\d+)/);
    out[fid] = { name: mName[1], tier: mTier ? Number(mTier[1]) : 0 };
  }
  return out;
})();

/** 避免 import FactionGenerals.ts（会拉 portrait_defaults 的 import.meta.glob） */
function loadFactionGenerals() {
  const src = readFileSync(new URL('../src/data/FactionGenerals.ts', import.meta.url), 'utf8');
  const map = {};
  const re = /^\s+([a-z0-9_]+):\s*\{\s*generalId:\s*'([^']+)',\s*generalName:\s*'([^']+)'/gm;
  let m;
  while ((m = re.exec(src))) {
    map[m[1]] = { generalId: m[2], generalName: m[3] };
  }
  return map;
}

const FACTION_GENERALS = loadFactionGenerals();

const TYPE_LABELS = {
  big_city: '大城',
  medium_city: '中城',
  small_city: '小城',
  pass: '关隘',
};

const factionNameById = new Map(FACTIONS.map((f) => [f.id, f.name]));
const capitalByFaction = new Map(Object.entries(STARTING_CAPITALS));
/** cityId → 录入锚定势力 id（将/精随此城，与占城旗号可不同） */
const anchorFactionByCityId = new Map(
  Object.entries(STARTING_CAPITALS).map(([fid, cid]) => [cid, fid]),
);

function fmtElite(elite) {
  if (!elite) return '—';
  return `${elite.name} (T${elite.tier})`;
}

function buildOneLine(r) {
  const parts = [
    r.cultureRegion,
    r.cityName,
    r.typeLabel,
    `录入:${r.anchorFactionName ?? '—'}/${r.anchorFlag ?? '—'}`,
    `将:${r.anchorGeneralName ?? '—'}`,
    `精:${r.anchorEliteName ? `${r.anchorEliteName} T${r.anchorEliteTier}` : '—'}`,
  ];
  if (r.mapFactionId !== r.anchorFactionId && r.anchorFactionId) {
    parts.push(`占城:${r.mapFactionName}/${r.mapFlag ?? '—'}`);
  }
  return parts.join(' | ');
}

function buildRow(city) {
  const regionCode = getCityRegion({
    latitude: city.lat,
    longitude: city.lng,
    region: city.region,
  });
  const regionLabel = REGION_LABELS[regionCode] ?? regionCode;
  const mapFactionId = city.factionId;
  const isPanjun = mapFactionId === 'panjun';
  const anchorFactionId = anchorFactionByCityId.get(city.id) ?? null;
  const isAnchorCapital = anchorFactionId != null;
  const anchorGeneral = anchorFactionId ? FACTION_GENERALS[anchorFactionId] : null;
  const anchorElite = anchorFactionId ? ALL_FACTION_ELITE[anchorFactionId] : null;

  const row = {
    cityId: city.id,
    cityName: city.name,
    lat: city.lat,
    lng: city.lng,
    type: city.type,
    typeLabel: TYPE_LABELS[city.type] ?? city.type,
    cultureRegion: regionLabel,
    cultureRegionCode: regionCode,
    /** 开局地图占城（旗号来源） */
    mapFactionId,
    mapFactionName: isPanjun ? '叛军' : (factionNameById.get(mapFactionId) ?? mapFactionId),
    mapFlag: isPanjun ? null : (SANDBOX_DISPLAY_NAMES[mapFactionId] ?? null),
    /** 录入锚定（将/精查表，§2.2.0 / §12.2.1） */
    isAnchorCapital,
    anchorFactionId,
    anchorFactionName: anchorFactionId
      ? (factionNameById.get(anchorFactionId) ?? anchorFactionId)
      : null,
    anchorFlag: anchorFactionId ? (SANDBOX_DISPLAY_NAMES[anchorFactionId] ?? null) : null,
    anchorGeneralName: anchorGeneral?.generalName ?? null,
    anchorGeneralId: anchorGeneral?.generalId ?? null,
    anchorEliteName: anchorElite?.name ?? null,
    anchorEliteTier: anchorElite?.tier ?? null,
    note: city.note ?? null,
    /** AI 友好：单行摘要 */
    oneLine: '',
  };
  row.oneLine = buildOneLine(row);
  return row;
}

const rows = CITIES_V2.map(buildRow).sort(
  (a, b) =>
    a.cultureRegion.localeCompare(b.cultureRegion, 'zh') ||
    a.cityName.localeCompare(b.cityName, 'zh'),
);

const byCityName = {};
const byCityId = {};
const byAnchorFaction = {};
for (const r of rows) {
  byCityId[r.cityId] = r;
  if (!byCityName[r.cityName]) byCityName[r.cityName] = [];
  byCityName[r.cityName].push(r);
  if (r.anchorFactionId) {
    if (!byAnchorFaction[r.anchorFactionId]) byAnchorFaction[r.anchorFactionId] = [];
    byAnchorFaction[r.anchorFactionId].push(r);
  }
}

const dossier = {
  generatedAt: new Date().toISOString(),
  total: rows.length,
  usage: {
    cli: 'npm run city:lookup -- <据点名>',
    oneLine: 'npm run city:lookup -- --one <据点名>',
    fullJson: 'scratch/city_dossier.json',
  },
  fields: {
    cultureRegion: '文化区（14区中文名）',
    mapFactionName: '开局占城势力全名',
    mapFlag: '开局占城旗号',
    anchorFactionName: '录入锚定势力全名（将/精归属）',
    anchorFlag: '录入锚定旗号',
    anchorGeneralName: '录入武将',
    anchorEliteName: '录入精锐番号',
    anchorEliteTier: '精锐等级 T0–T3',
    oneLine: '单行摘要（推荐 AI 先读此字段）',
  },
  byCityId,
  byCityName,
  byAnchorFaction,
  rows,
};

const outPath = new URL('./city_dossier.json', import.meta.url);
writeFileSync(outPath, `${JSON.stringify(dossier, null, 2)}\n`, 'utf8');

function printRow(r, { oneOnly = false } = {}) {
  if (oneOnly) {
    console.log(r.oneLine);
    return;
  }
  const elite = fmtElite(
    r.anchorEliteName ? { name: r.anchorEliteName, tier: r.anchorEliteTier } : null,
  );
  const general = r.anchorGeneralName ?? '—';
  const anchorFlag = r.anchorFlag ?? '—';
  const mapNote =
    r.mapFactionId !== r.anchorFactionId && r.anchorFactionId
      ? `\n  占城：${r.mapFactionName}　旗号：${r.mapFlag ?? '—'}（与录入锚定不同）`
      : '';
  console.log(
    [
      `【${r.cityName}】${r.typeLabel} · ${r.cultureRegion}${r.isAnchorCapital ? ' · ★录入首都' : ''}`,
      `  录入势力：${r.anchorFactionName ?? '—'}　旗号：${anchorFlag}`,
      `  武将：${general}`,
      `  精锐：${elite}`,
      mapNote || null,
      `  坐标：${r.lat}, ${r.lng}　cityId：${r.cityId}`,
      r.note ? `  备注：${r.note}` : null,
      `  ── ${r.oneLine}`,
    ].filter(Boolean).join('\n'),
  );
}

const args = process.argv.slice(2).filter((a) => a !== '--');
const oneOnly = args[0] === '--one';
const queryArgs = oneOnly ? args.slice(1) : args;

if (queryArgs.length === 0) {
  const anchorCapitals = rows.filter((r) => r.isAnchorCapital).length;
  const withElite = rows.filter((r) => r.anchorEliteName).length;
  const withGeneral = rows.filter((r) => r.anchorGeneralName).length;
  const flagged = rows.filter((r) => r.mapFactionId !== 'panjun').length;
  console.log(`=== 据点全档已写出 ===`);
  console.log(`文件：scratch/city_dossier.json（${rows.length} 座）`);
  console.log(`挂旗 ${flagged} · 录入首都 ${anchorCapitals} · 有武将 ${withGeneral} · 有精锐 ${withElite}`);
  console.log(`\n单点：npm run city:lookup -- 龙门`);
  console.log(`一行：npm run city:lookup -- --one 龙门`);
  process.exit(0);
}

function findByFlag(q) {
  return rows.filter((r) => r.mapFlag === q || r.anchorFlag === q);
}

function findByFaction(q) {
  return rows.filter(
    (r) =>
      r.mapFactionName.includes(q) ||
      r.mapFactionId.includes(q) ||
      (r.anchorFactionName && r.anchorFactionName.includes(q)) ||
      (r.anchorFactionId && r.anchorFactionId.includes(q)),
  );
}

function findByAnchor(q) {
  return rows.filter(
    (r) =>
      (r.anchorFactionName && r.anchorFactionName.includes(q)) ||
      (r.anchorFactionId && r.anchorFactionId.includes(q)),
  );
}

function findByRegion(q) {
  const code = Object.entries(REGION_LABELS).find(
    ([, label]) => label === q || label.includes(q),
  )?.[0];
  return rows.filter(
    (r) =>
      r.cultureRegion.includes(q) ||
      r.cultureRegionCode === q ||
      r.cultureRegionCode === code,
  );
}

let hits = [];

if (queryArgs[0] === '--id') {
  const id = queryArgs[1];
  if (!id) {
    console.error('用法：npm run city:lookup -- --id city_xxx');
    process.exit(1);
  }
  hits = byCityId[id] ? [byCityId[id]] : [];
} else if (queryArgs[0] === '--region') {
  hits = findByRegion(queryArgs.slice(1).join('') || '');
} else if (queryArgs[0] === '--anchor') {
  hits = findByAnchor(queryArgs.slice(1).join('') || '');
} else if (queryArgs[0] === '--faction') {
  hits = findByFaction(queryArgs.slice(1).join('') || '');
} else if (queryArgs[0] === '--flag') {
  hits = findByFlag(queryArgs.slice(1).join('') || '');
} else {
  const q = queryArgs.join('');
  if (byCityName[q]) {
    hits = byCityName[q];
  } else {
    hits = rows.filter((r) => r.cityName.includes(q));
  }
}

if (!hits.length) {
  console.log(`未找到：${queryArgs.join(' ')}`);
  console.log(
    '提示：npm run city:lookup -- 龙门 | --one 龙门 | --id city_xxx | --region 中原 | --anchor 上党 | --faction 夏阳 | --flag 秦',
  );
  process.exit(1);
}

if (!oneOnly) console.log(`=== 命中 ${hits.length} 条 ===\n`);
for (const r of hits) {
  printRow(r, { oneOnly });
  if (!oneOnly) console.log('');
}
