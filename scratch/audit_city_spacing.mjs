/**
 * 据点间距审计 — 全图任意两城 Haversine ≥ MIN_KM（50）
 *
 * 规则：AGENTS.md §2.1 / §2.1.1
 * 用法：
 *   npm run city:spacing
 *   npx tsx scratch/audit_city_spacing.mjs --probe 24.8 113.59 韶关候选
 *
 * --probe lat lng [label]  新建/改坐标前必跑（不写盘）：
 *   · 与**每一座**已有据点 ≥ MIN_KM（50）
 *   · 不设最近邻距离上限
 */
import { writeFileSync } from 'node:fs';
import { CITIES_V2 } from '../src/data/cities_v2.ts';

const MIN_KM = 50;   // 🔴 2026-11-13 主人定「一律改为50KM，有特殊的特别交代」（2026-09-24 曾为 40 km，作废）
const WARN_KM = 50; // 不设卡线提示区间：≥50 合格，<50 违规；特殊情况由主人登记 CHARTERED_PAIRS

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// 🔴 [2026-09-12 主人特批 / 2026-09-24 清空] 间距特许例外清单——**只有主人能开**，逐条登记在此，
//    与 `AGENTS.md §2.1.1.1` 的特许例外清单**同一份**（改一处必须同步另一处）。
//    特许对在下方照样计算、照样打印，但**不计入违规**（仍受监督，只是不判死）。
//    🔴 现为**空表**：原本唯一一条是「阿卡 ↔ 推罗 39.42 km」（2026-09-12 主人特批）；
//    2026-09-24 主人令「可以稍微移动一点坐标」→ 阿卡锚点改取英文维基百科 Old City of Acre 的旧城坐标
//    32.92139,35.06889（移动 1.41 公里，在 §2.1 的 1–2 公里微调之内），两城现距 **40.63 公里**，
//    已过 ≥40 公里硬闸，**该项特批随之撤销、清单清空**（不再需要任何例外）。
const CHARTERED_PAIRS = [
  // 🔴 [2026-09-30 清空] 索格狄亚那岩坐标已从错误的 40.4,69.4（忽毡旁 27.69 km）修正为 38.21,67.02（吉萨尔山脉/铁门关/拜孙），
  //    离最近据点诺塔卡 128.81 km，不再触发间距违规，特许随之撤销。
  // 🔴 [2026-11-13 主人令「全图 5 对不足 50 km 的旧据点，登记为特例」] 门槛改 50 km 后的既有据点
  { pair: ['city_ake', 'city_tuile'], km: 40.63, approved: '2026-11-13 主人特批（阿卡 ↔ 推罗）' },
  { pair: ['city_asuka', 'city_osaka'], km: 41.76, approved: '2026-11-13 主人特批（千早城 ↔ 大阪）' },
  { pair: ['city_kyoto', 'city_osaka'], km: 42.22, approved: '2026-11-13 主人特批（京都 ↔ 大阪）' },
  { pair: ['city_xinzheng', 'city_xuchang'], km: 43.45, approved: '2026-11-13 主人特批（新郑 ↔ 许昌）' },
  { pair: ['city_miletus', 'city_yifusuo'], km: 45.88, approved: '2026-11-13 主人特批（米利都 ↔ 以弗所）' },
];
const isChartered = (idA, idB) => CHARTERED_PAIRS.some((c) => c.pair.includes(idA) && c.pair.includes(idB));

function auditAll(cities) {
  const violations = [];
  const warnings = [];
  const chartered = [];
  for (let i = 0; i < cities.length; i++) {
    for (let j = i + 1; j < cities.length; j++) {
      const a = cities[i];
      const b = cities[j];
      // 🔴 [2026-09-12 主人定] 这里原有一条「战场据点不受 50km 约束」的豁免 —— 已删。
      //    战场已**独立出据点体系**（`src/data/Battlefields.ts` 的 `bf_*`，不进 `cities_v2`、不进 `getCities()`），
      //    它压根不出现在本脚本的 cities 里，**整类问题消失**，不再需要豁免。
      const km = haversineKm(a.lat, a.lng, b.lat, b.lng);
      const row = {
        km: +km.toFixed(2),
        a: { id: a.id, name: a.name, lat: a.lat, lng: a.lng, factionId: a.factionId },
        b: { id: b.id, name: b.name, lat: b.lat, lng: b.lng, factionId: b.factionId },
      };
      if (km < MIN_KM) {
        if (isChartered(a.id, b.id)) chartered.push(row);
        else violations.push(row);
      } else if (km < WARN_KM) warnings.push(row);
    }
  }
  violations.sort((x, y) => x.km - y.km);
  warnings.sort((x, y) => x.km - y.km);
  return { violations, warnings, chartered };
}

function auditProbe(lat, lng, label) {
  const all = [];
  for (const c of CITIES_V2) {
    const km = haversineKm(lat, lng, c.lat, c.lng);
    all.push({
      km: +km.toFixed(2),
      city: { id: c.id, name: c.name, factionId: c.factionId },
    });
  }
  all.sort((x, y) => x.km - y.km);
  const nearest = all[0] ?? null;
  const tooClose = all.filter((h) => h.km < MIN_KM);
  const warnBand = all.filter((h) => h.km >= MIN_KM && h.km < WARN_KM);
  return { label, lat, lng, nearest, tooClose, warnBand };
}

const args = process.argv.slice(2);
const probeIdx = args.indexOf('--probe');
if (probeIdx !== -1) {
  const lat = Number(args[probeIdx + 1]);
  const lng = Number(args[probeIdx + 2]);
  const label = args[probeIdx + 3] ?? 'probe';
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    console.error('用法: npx tsx scratch/audit_city_spacing.mjs --probe <lat> <lng> [label]');
    process.exit(2);
  }
  const r = auditProbe(lat, lng, label);
  console.log(`=== 拟建点探测：${r.label} @ ${lat}, ${lng} ===`);
  console.log(`规则：与全图 ${CITIES_V2.length} 城 — 任意 ≥${MIN_KM} km；不设最近邻距离上限`);
  if (r.nearest) {
    console.log(`ℹ️ 最近：${r.nearest.km}km → ${r.nearest.city.name} (${r.nearest.city.id})`);
  }
  console.log(`❌ 过近 <${MIN_KM}km：${r.tooClose.length} 座`);
  for (const h of r.tooClose.slice(0, 15)) {
    console.log(`   ❌ ${h.km}km → ${h.city.name} (${h.city.id})`);
  }
  console.log(`⚠️ 卡线 ${MIN_KM}–${WARN_KM}km：${r.warnBand.length} 座（仅提示，不禁止）`);
  for (const h of r.warnBand.slice(0, 10)) {
    console.log(`   ⚠️ ${h.km}km → ${h.city.name} (${h.city.id})`);
  }
  const fail = r.tooClose.length > 0; // 仅 <50km 禁止
  if (!fail) console.log('\n✅ 拟建点最小间距通过（≥50 km）');
  else console.log('\n❌ 未通过 — 禁止写入 cities_v2');
  process.exit(fail ? 1 : 0);
}

const { violations, warnings, chartered } = auditAll(CITIES_V2);
const out = {
  minKm: MIN_KM,
  warnKm: WARN_KM,
  cityCount: CITIES_V2.length,
  violationCount: violations.length,
  charteredPairs: chartered,
  warningCount: warnings.length,
  violations,
  warnings: warnings.slice(0, 50),
};

writeFileSync('scratch/city_spacing_audit.json', JSON.stringify(out, null, 2));

console.log(`=== 据点间距审计（≥${MIN_KM} km 硬顶）===`);
console.log(`全图据点 ${CITIES_V2.length} 座`);
console.log(`违规 <${MIN_KM}km：${violations.length} 对`);
console.log(`卡线 ${MIN_KM}–${WARN_KM}km：${warnings.length} 对（仅提示）`);
console.log(`特许例外（主人特批，不计违规）：${(chartered ?? []).length} 对`);

for (const c of (chartered ?? [])) {
  console.log(`⚠️ ${c.km}km  ${c.a.name}(${c.a.id}) ↔ ${c.b.name}(${c.b.id})  ← 特许：${CHARTERED_PAIRS.find((p) => p.pair.includes(c.a.id))?.approved ?? ''}`);
}

for (const v of violations.slice(0, 30)) {
  console.log(`❌ ${v.km}km  ${v.a.name}(${v.a.id}) ↔ ${v.b.name}(${v.b.id})`);
}
if (violations.length > 30) console.log(`… 另有 ${violations.length - 30} 对`);

if (violations.length === 0) {
  console.log('\n✅ 间距硬顶通过');
} else {
  console.log('\n❌ 存在间距硬伤，禁止写入 cities_v2');
}

process.exit(violations.length > 0 ? 1 : 0);
