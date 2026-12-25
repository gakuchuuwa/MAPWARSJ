// @ts-nocheck
/**
 * 文化战船分配验收（2026-09-01）：
 *   ① 每个 RegionType 都能拿到一艘船（不能有区落回兜底）；
 *   ② 分到的船，素材目录真实存在；
 *   ③ 报告素材利用率 + 每种船被几个区共用；
 *   ④ 标出「没有 death 帧」的船（阵亡演出缺素材）。
 * 跑法：npm run naval:ship-audit
 */
import { readdirSync, existsSync } from 'node:fs';
import { getCultureNavalShip, getNavalShipDrawScale, listCultureNavalShips, SIZE_NORMALIZE_K } from '../src/types/NavalShipTiers';
import { readFileSync } from 'node:fs';
import { REGION_LABELS, REGION_ORDER } from '../src/systems/RegionSystem';

const SUCAI = 'public/SUCAI';
// 英雄旗舰没有同名素材目录，运行时直接借用下列现成船模；审计必须检查真实读取目录。
const SHIP_ASSET_ALIAS: Record<string, string> = {
    HERO_LEIFERIKSON: 'ELITE_LONGBOAT',
    HERO_ADMIRALYISUNSHIN: 'ELITE_TURTLE_SHIP',
};
const assetDirOf = (ship: string) => SHIP_ASSET_ALIAS[ship] ?? ship;
const regions = Object.keys(REGION_LABELS);
let fail = 0;
const bad = (m: string) => { console.log(`  🔴 ${m}`); fail++; };
const ok = (m: string) => console.log(`  ✅ ${m}`);

const assigned = new Map<string, string[]>();
const missingAsset: string[] = [];
for (const r of regions) {
    const ship = getCultureNavalShip(r, null);
    if (!assigned.has(ship)) assigned.set(ship, []);
    assigned.get(ship)!.push(r);
    if (!existsSync(`${SUCAI}/${assetDirOf(ship)}`)) missingAsset.push(`${r} → ${ship}`);
}

console.log(`区 ${regions.length} 个，用到 ${assigned.size} 种船\n`);

/* 🔴 [2026-09-07 主人裁决]「所有都要安排海军，不挨着海要也有，万一打到海边呢」
 *    每个文化区必须在 CULTURE_SHIP 里**显式登记**，不许靠 FALLBACK_SHIP 兜底。
 *    getCultureNavalShip() 永远返回一艘船，所以上面那个循环查不出落空 —— 必须直接比对登记表。
 *    内陆文化登记渡河筏也算登记（那是史实），空着才是问题。 */
const registered = new Set<string>();
for (const row of listCultureNavalShips()) for (const r of row.regions) registered.add(r);
const noShipRegions = REGION_ORDER.filter((r) => !registered.has(r));
if (noShipRegions.length === 0) ok(`${REGION_ORDER.length} 个文化区全部显式登记了船型，无一落回兜底`);
else {
    bad(`${noShipRegions.length} 个文化区没登记船型，会落回 FALLBACK_SHIP：`);
    noShipRegions.forEach((r) => console.log(`      ${r}（${REGION_LABELS[r] ?? r}）`));
}

if (missingAsset.length === 0) ok('每个区分到的船，素材目录都存在');
else { bad(`${missingAsset.length} 个区分到了不存在的素材：`); missingAsset.forEach((m) => console.log(`      ${m}`)); }

// 所有船素材（有 idle_0.png 的目录即视为一套可用船）
const allShips = readdirSync(SUCAI, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(`${SUCAI}/${d.name}/idle_0.png`))
    .map((d) => d.name);
const used = new Set(assigned.keys());
const unused = allShips.filter((s) => !used.has(s));
console.log(`\n素材利用率：${used.size}/${allShips.length} 套在用，闲置 ${unused.length} 套`);
if (unused.length) console.log(`  闲置：${unused.join(', ')}`);

// death 帧：借模船检查实际素材目录，不再把同名目录缺失误报成缺帧
const noDeath = [...used].filter((s) => !existsSync(`${SUCAI}/${assetDirOf(s)}/death_0.png`));
if (noDeath.length === 0) ok('在用的船都带 death 帧');
else console.log(`\n  ⚠️ 在用的船里 ${noDeath.length} 种**没有 death 帧**（阵亡演出无素材）：\n      ${noDeath.join(', ')}`);

// 🔴 分配到的船必须在 UnitAssets 里登记，否则渲染层加载不到 —— 军团到海上直接不显示
//    （2026-09-01 实锤：分配扩到 29 种时漏登记 17 种，主人「很多军团到了海上不显示」）
const unitAssetsSrc = readFileSync('src/config/UnitAssets.ts', 'utf-8');
const unregistered = [...used].filter((ship) => !unitAssetsSrc.includes(`'${ship}':`));
if (unregistered.length === 0) ok('分配到的船全部在 UnitAssets 里登记（能加载出来）');
else bad(`${unregistered.length} 种船没在 UnitAssets 登记，军团到海上不会显示：${unregistered.join(', ')}`);

// death 帧：有素材就必须接上，没素材就留空 —— 不许拿别的动作冒充
let deathWrong = 0;
for (const ship of used) {
    const assetDir = assetDirOf(ship);
    const hasAsset = existsSync(`${SUCAI}/${assetDir}/death_0.png`);
    const block = unitAssetsSrc.split(`'${ship}':`)[1]?.slice(0, 1200) ?? '';
    const wired = block.includes(`/${assetDir}/death_`);
    if (hasAsset && !wired) { bad(`${ship} 有 death 素材却没接上`); deathWrong++; }
    if (!hasAsset && wired) { bad(`${ship} 没有 death 素材却接了 death 路径`); deathWrong++; }
}
if (deathWrong === 0) ok('death 帧「有就接、没有就留空」，没有拿别的动作顶替');


console.log('');
console.log('绘制尺寸（侧向帧宽 × 缩放）：');
const shot: { ship: string; px: number }[] = [];
for (const ship of used) {
    try {
        const meta = JSON.parse(readFileSync(`${SUCAI}/${assetDirOf(ship)}/_meta.json`, 'utf-8'));
        const fw = meta.idle?.dirs?.['2']?.fw ?? meta.idle?.dirs?.['0']?.fw;
        if (fw) shot.push({ ship, px: fw * getNavalShipDrawScale(ship) });
    } catch { /* 缺 meta 由 sprite-audit 报 */ }
}
shot.sort((a, b) => a.px - b.px);
if (shot.length) {
    const lo = shot[0], hi = shot[shot.length - 1];
    const spread = hi.px / lo.px;
    console.log(`  最小 ${lo.ship} ${lo.px.toFixed(0)}px ~ 最大 ${hi.ship} ${hi.px.toFixed(0)}px，差 ${spread.toFixed(2)} 倍`);
    if (SIZE_NORMALIZE_K === 0) ok('SIZE_NORMALIZE_K = 0：按主人规则保留 DE 原始相对尺寸，不做 1.8 倍归一化限制');
    else if (spread <= 1.8) ok(`屏幕尺寸差 ${spread.toFixed(2)} 倍，在归一化合理带内`);
    else bad(`屏幕尺寸差 ${spread.toFixed(2)} 倍偏大 —— 当前已启用尺寸归一化，请检查配置`);
}

const whyOf = new Map<string, string>();
for (const row of listCultureNavalShips()) if (!whyOf.has(row.ship)) whyOf.set(row.ship, row.why);

console.log('\n每种船覆盖的区：');
for (const [ship, rs] of [...assigned.entries()].sort((a, b) => b[1].length - a[1].length)) {
    const flag = existsSync(`${SUCAI}/${assetDirOf(ship)}/death_0.png`) ? '' : ' ⚠️无death';
    console.log(`  ${ship}${flag}: ${rs.length} 区 — ${rs.map((r) => REGION_LABELS[r] ?? r).join('、')}`);
    const why = whyOf.get(ship);
    if (why) console.log(`      ${why}`);
}

console.log(fail === 0 ? '\n✅ 分配可用' : `\n🔴 ${fail} 项不符合`);
process.exit(fail === 0 ? 0 : 1);
