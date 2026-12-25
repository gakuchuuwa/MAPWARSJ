// @ts-nocheck
/**
 * 一级建筑风格全覆盖审计（2026-09-18 主人定「全部据点必须分为 16 种建筑风格」）
 *
 * 跑法：npm run city:style-audit
 *
 * 查两件事：
 *   ① 每座据点的**一级**建筑风格必须落在 16 套里（resolveCityBase16Style），一座都不许为空/越界
 *   ② 渲染用的三级皮肤（resolveCityDeBuildingStyle 返回的非 16 值，如 YURT 草原毡帐）
 *      必须在 TIER3_STYLE_TO_BASE16 里登记它挂在哪一种一级风格底下，不许出现"野生第 17 种"
 */
import { CITIES_V2 } from '../src/data/cities_v2';
import {
    resolveCityDeBuildingStyle,
    resolveCityBase16Style,
    BASE_16_BUILDING_STYLES,
    BASE_16_STYLE_LABELS,
    TIER3_STYLE_TO_BASE16,
} from '../src/systems/cityDeStyle';

const base16 = new Set(BASE_16_BUILDING_STYLES);
const cnt = new Map();
const tier3 = new Map();
const bad = [];
const unregistered = new Map();

for (const c of CITIES_V2) {
    const raw = resolveCityDeBuildingStyle(c.id, c.type, c.region, c.lat, c.lng, c.buildingStyle);
    const lv1 = resolveCityBase16Style(c.id, c.type, c.region, c.lat, c.lng, c.buildingStyle);
    if (!lv1 || !base16.has(lv1)) { bad.push(`${c.name}(${c.id}) region=${c.region} buildingStyle=${c.buildingStyle ?? '-'} → 一级=${lv1 ?? 'null'}`); continue; }
    cnt.set(lv1, (cnt.get(lv1) ?? 0) + 1);
    if (raw && !base16.has(raw)) {
        tier3.set(raw, (tier3.get(raw) ?? 0) + 1);
        if (!TIER3_STYLE_TO_BASE16[raw]) unregistered.set(raw, (unregistered.get(raw) ?? 0) + 1);
    }
}

console.log(`据点总数 ${CITIES_V2.length}，一级建筑风格 ${BASE_16_BUILDING_STYLES.length} 套\n`);
for (const s of BASE_16_BUILDING_STYLES) {
    console.log(`  ${String(cnt.get(s) ?? 0).padStart(4)} 座  ${BASE_16_STYLE_LABELS[s]} ${s}`);
}
console.log(`\n三级皮肤（挂在一级底下，不算第 17 种）：`);
for (const [k, v] of tier3) console.log(`  ${String(v).padStart(4)} 座  ${k} → 一级 ${TIER3_STYLE_TO_BASE16[k] ?? '未登记'}`);
if (tier3.size === 0) console.log('  （无）');

console.log(`\n① 一级风格落空/越界的据点：${bad.length} 座`);
for (const b of bad.slice(0, 30)) console.log('   ' + b);
console.log(`② 未登记的三级皮肤：${unregistered.size} 种`);
for (const [k, v] of unregistered) console.log(`   ${k}（${v} 座）`);

const fail = bad.length + unregistered.size;
console.log(fail === 0 ? '\n✅ 1088 座全部落在 16 种一级建筑风格里' : `\n🔴 ${fail} 处不合格`);
process.exit(fail === 0 ? 0 : 1);
