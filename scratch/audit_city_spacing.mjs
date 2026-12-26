/**
 * 据点间距审计 — 全图任意两城 Haversine > MIN_KM（45）
 *
 * 规则：AGENTS.md §2.1 / §2.1.1
 * 用法：
 *   npm run city:spacing
 *   npx tsx scratch/audit_city_spacing.mjs --probe 24.8 113.59 韶关候选
 *
 * --probe lat lng [label]  新建/改坐标前必跑（不写盘）：
 *   · 与**每一座**已有据点 > MIN_KM（45）
 *   · 不设最近邻距离上限
 */
import { writeFileSync } from 'node:fs';
import { CITIES_V2 } from '../src/data/cities_v2.ts';

// 🔴 [2026-12-25 主人令]「把间距50的标准，改为45。全部据点的间距要大于45KM」——没有特批例外；坐标先以史书真址为准；真址之间不够才把两边各错开几公里，不许偏离太多
const MIN_KM = 45;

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

function auditAll(cities) {
  const violations = [];
  for (let i = 0; i < cities.length; i++) {
    for (let j = i + 1; j < cities.length; j++) {
      const a = cities[i];
      const b = cities[j];
      // 🔴 [2026-09-12 主人定] 这里原有一条「战场据点不受城间距约束」的豁免 —— 已删。
      //    战场已**独立出据点体系**（`src/data/Battlefields.ts` 的 `bf_*`，不进 `cities_v2`、不进 `getCities()`），
      //    它压根不出现在本脚本的 cities 里，**整类问题消失**，不再需要豁免。
      const km = haversineKm(a.lat, a.lng, b.lat, b.lng);
      const row = {
        km: +km.toFixed(2),
        a: { id: a.id, name: a.name, lat: a.lat, lng: a.lng, factionId: a.factionId },
        b: { id: b.id, name: b.name, lat: b.lat, lng: b.lng, factionId: b.factionId },
      };
      if (km <= MIN_KM) violations.push(row);
    }
  }
  violations.sort((x, y) => x.km - y.km);
  return { violations };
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
  const tooClose = all.filter((h) => h.km <= MIN_KM);
  return { label, lat, lng, nearest, tooClose };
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
  console.log(`规则：与全图 ${CITIES_V2.length} 城 — 任意 >${MIN_KM} km；不设最近邻距离上限`);
  if (r.nearest) {
    console.log(`ℹ️ 最近：${r.nearest.km}km → ${r.nearest.city.name} (${r.nearest.city.id})`);
  }
  console.log(`❌ 过近 ≤${MIN_KM}km：${r.tooClose.length} 座`);
  for (const h of r.tooClose.slice(0, 15)) {
    console.log(`   ❌ ${h.km}km → ${h.city.name} (${h.city.id})`);
  }
  const fail = r.tooClose.length > 0;
  if (!fail) console.log('\n✅ 拟建点最小间距通过（>45 km）');
  else console.log('\n❌ 未通过 — 禁止写入 cities_v2');
  process.exit(fail ? 1 : 0);
}

const { violations } = auditAll(CITIES_V2);
const out = {
  minKm: MIN_KM,
  cityCount: CITIES_V2.length,
  violationCount: violations.length,
  violations,
};

writeFileSync('scratch/city_spacing_audit.json', JSON.stringify(out, null, 2));

console.log(`=== 据点间距审计（>${MIN_KM} km 硬顶）===`);
console.log(`全图据点 ${CITIES_V2.length} 座`);
console.log(`违规 ≤${MIN_KM}km：${violations.length} 对`);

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
