/**
 * 文化区中心审计：15 文化区中心
 * 用法：npx tsx scratch/audit_skeleton_anchors.mjs
 * 输出：控制台表格 + scratch/skeleton_anchor_audit.json
 */
import { readFileSync, writeFileSync } from 'fs';
import { CITIES_V2 } from '../src/data/cities_v2.ts';
import { STARTING_CAPITALS } from '../src/data/StartingCapitals.ts';
import { FACTIONS } from '../src/data/factions.ts';
import { SANDBOX_DISPLAY_NAMES } from '../src/data/SandboxDisplayNames.ts';
import { CITY_ELITE_LEGIONS } from '../src/data/ExpeditionLegions.ts';
// 🔴 [2026-11-07 主人令] 远征番号系统已删，此处同步移除（原 getExpeditionEliteConfig 势力远征表）
import { REGION_CENTERS, getCityRegion } from '../src/systems/RegionSystem.ts';

import { FACTION_GENERALS as RAW_FACTION_GENERALS } from '../src/data/FactionGenerals.ts';

function loadGeneralsByFaction() {
  const byFaction = {};
  for (const [fid, entry] of Object.entries(RAW_FACTION_GENERALS)) {
    const first = Array.isArray(entry) ? entry[0] : entry;
    if (first?.generalId) {
      byFaction[fid] = { generalId: first.generalId, generalName: first.generalName };
    }
  }
  return byFaction;
}

const FACTION_GENERALS = loadGeneralsByFaction();

const REGION_LABELS = {
  CENTRAL: '中原', NORTH: '北方', JIANGNAN: '江南', LINGNAN: '岭南',
  BASHU: '川蜀', DIANQIAN: '滇缅', HEXI: '河西', WESTERN: '西域',
  TIBET: '青藏', STEPPE: '草原', NORTHEAST: '东北', KOREA: '朝鲜',
  JAPAN: '日本', CENTRAL_ASIA: '中亚', WEST_ASIA: '西亚',
};

const cityById = Object.fromEntries(CITIES_V2.map((c) => [c.id, c]));
const factionNameById = Object.fromEntries(FACTIONS.map((f) => [f.id, f.name]));
const capitalByFaction = { ...STARTING_CAPITALS };
const factionByCapital = {};
for (const [fid, cid] of Object.entries(capitalByFaction)) {
  if (!factionByCapital[cid]) factionByCapital[cid] = [];
  factionByCapital[cid].push(fid);
}

function auditAnchor(entry) {
  const { label, cityId, region: expectedRegion } = entry;
  const city = cityById[cityId];
  const issues = [];
  const notes = [];
  const row = { label, cityId, expectedRegion, expectedRegionLabel: REGION_LABELS[expectedRegion] ?? expectedRegion };

  // 主人锁定的是最早那 15 区；后来加的分区中心没了对应据点，只影响旧沙盒的招募/叛乱加成，列出来不判错
  if (!city) { (REGION_LABELS[expectedRegion] ? issues : notes).push({ code: 'missing_city', msg: 'cityId 在 cities_v2 中不存在' }); return { ...row, issues, notes, ok: issues.length === 0 }; }

  row.cityName = city.name;
  row.type = city.type;
  row.lat = city.lat;
  row.lng = city.lng;
  row.factionId = city.factionId;
  row.factionName = factionNameById[city.factionId] ?? '?';
  row.flag = SANDBOX_DISPLAY_NAMES[city.factionId] ?? '—';
  row.regionField = city.region ?? '—';
  row.regionComputed = getCityRegion({ latitude: city.lat, longitude: city.lng, region: city.region });
  row.capitalFactions = factionByCapital[cityId] ?? [];
  row.ownerFaction = row.capitalFactions[0] ?? null;
  const gen = row.ownerFaction ? FACTION_GENERALS[row.ownerFaction] : null;
  row.general = gen?.generalName ?? '—';
  const eliteOnCity = CITY_ELITE_LEGIONS[cityId];
  row.eliteOnCity = eliteOnCity?.name ?? '—';

  if (row.regionComputed !== expectedRegion) {
    notes.push({ code: 'region_mismatch', msg: `文化区应为 ${expectedRegion}，坐标判定为 ${row.regionComputed}` });
  }
  if (city.region && city.region !== expectedRegion) {
    notes.push({ code: 'region_field_mismatch', msg: `region 字段 ${city.region} ≠ 期望 ${expectedRegion}` });
  }
  if (row.capitalFactions.length === 0) {
    notes.push({ code: 'no_starting_capital', msg: '无势力以此城为 STARTING_CAPITALS' });
  }
  if (row.ownerFaction && city.factionId !== row.ownerFaction) {
    notes.push({ code: 'capital_faction_mismatch', msg: `city.factionId=${city.factionId} ≠ 首都势力 ${row.ownerFaction}` });
  }
  if (city.factionId === 'panjun') {
    issues.push({ code: 'panjun_on_center', msg: '文化中心不应为 panjun' });
  }
  if (!gen) {
    notes.push({ code: 'no_general', msg: '首都势力无将领' });
  }

  // STARTING_CAPITALS 只是登记表，同城多朝必然对不上；挂没挂将也不影响中心本身
  row.issues = issues;
  row.notes = notes;
  row.ok = issues.length === 0;
  return row;
}

const anchors = [];
for (const [regionKey, cityIds] of Object.entries(REGION_CENTERS)) {
  for (const cityId of cityIds) {
    const city = cityById[cityId];
    anchors.push(auditAnchor({ label: city?.name ?? cityId, cityId, region: regionKey }));
  }
}

const issueCount = anchors.reduce((n, a) => n + (a.issues?.length ?? 0), 0);
const okCount = anchors.filter((a) => a.ok).length;

console.log('=== 文化区中心审计（15 区） ===');
console.log(`中心 OK: ${okCount}/${anchors.length}  问题项: ${issueCount}`);
console.log('');

const cols = ['文化区', '中心城', 'type', '旗号', '势力', '将领', '问题'];
console.log(cols.join('\t'));
for (const a of anchors) {
  const flag = a.flag ?? '—';
  const issues = [...(a.issues ?? []).map((i) => i.code), ...(a.notes ?? []).map((i) => `提示:${i.code}`)].join(',') || 'OK';
  console.log([a.expectedRegionLabel, a.cityName ?? '?', a.type ?? '?', flag, a.factionName ?? '?', a.general ?? '—', issues].join('\t'));
}

const detailIssues = [];
for (const a of anchors) {
  for (const i of a.issues ?? []) {
    detailIssues.push({ anchor: a.label, cityId: a.cityId, ...i });
  }
}

const report = {
  generatedAt: new Date().toISOString(),
  summary: { centersTotal: anchors.length, centersOk: okCount, issueItems: issueCount },
  anchors,
  detailIssues,
};

writeFileSync('scratch/skeleton_anchor_audit.json', JSON.stringify(report, null, 2), 'utf8');
console.log('\n已写入 scratch/skeleton_anchor_audit.json');

process.exit(issueCount > 0 ? 1 : 0);
